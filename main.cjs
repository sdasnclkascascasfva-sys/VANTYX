const { app, BrowserWindow, shell, ipcMain, dialog } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
const { syncPointercrate, readSnapshot, fetchPlayerDetail, SNAPSHOT } = require("./pointercrate.cjs");
const { createStore } = require("./state.cjs");
const { autoUpdater } = require("electron-updater");

let store, dataDir, win, snapshotCache = null, syncing = false;
let updateCheckStarted = false;
const pendingDocs = new Map();
const playerCache = new Map();

function resolveDataDir() {
  // Dev: ./data (shared with `npm run sync:pointercrate`). Packaged: per-user app data.
  return app.isPackaged ? app.getPath("userData") : path.join(__dirname, "..", "data");
}
function seedBundledSnapshot() {
  const target = path.join(dataDir, SNAPSHOT);
  const bundled = path.join(process.resourcesPath || "", "data", SNAPSHOT);
  if (!fs.existsSync(target) && fs.existsSync(bundled)) { fs.mkdirSync(dataDir, { recursive: true }); fs.copyFileSync(bundled, target); }
}
const loadSnapshot = () => (snapshotCache ??= readSnapshot(dataDir));

function sendUpdateStatus(status, extra = {}) {
  if (win && !win.isDestroyed()) win.webContents.send("app:update-status", { status, ...extra });
}

function configureAutoUpdates() {
  // Auto-updates only run in packaged builds. GitHub owner/repo are configured in package.json.
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.on("checking-for-update", () => sendUpdateStatus("checking"));
  autoUpdater.on("update-available", (info) => sendUpdateStatus("available", { version: info.version }));
  autoUpdater.on("update-not-available", (info) => sendUpdateStatus("not-available", { version: info.version }));
  autoUpdater.on("download-progress", (progress) => sendUpdateStatus("downloading", {
    percent: Math.round(progress.percent || 0),
    transferred: progress.transferred,
    total: progress.total,
  }));
  autoUpdater.on("update-downloaded", (info) => sendUpdateStatus("downloaded", { version: info.version }));
  autoUpdater.on("error", (error) => sendUpdateStatus("error", { message: error?.message || "Update failed." }));
}

function registerIpc() {
  ipcMain.handle("app:update-check", async () => {
    if (!app.isPackaged) return { ok: false, error: "Las actualizaciones solo están disponibles en la versión instalada." };
    try {
      const result = await autoUpdater.checkForUpdates();
      return { ok: true, version: result?.updateInfo?.version || app.getVersion() };
    } catch (e) { return { ok: false, error: e.message }; }
  });
  ipcMain.handle("app:update-install", () => {
    if (!app.isPackaged) return { ok: false, error: "No disponible en modo desarrollo." };
    autoUpdater.quitAndInstall(false, true);
    return { ok: true };
  });
  ipcMain.handle("pc:snapshot", () => loadSnapshot());
  ipcMain.handle("pc:sync", async () => {
    if (syncing) return { ok: false, error: "A sync is already running." };
    syncing = true;
    try {
      const { report } = await syncPointercrate({ dir: dataDir, onProgress: (p) => win?.webContents.send("pc:progress", p) });
      snapshotCache = null;
      store.recordSync(report);
      const snap = loadSnapshot();
      const present = new Set([...snap.demons.map((d) => d.key), ...store.getPublic().customDemons.map((d) => d.key)]);
      const orphanedMoves = store.getPublic().moves.filter((m) => !present.has(m.key)).length;
      return { ok: true, report: { ...report, orphanedMoves } };
    } catch (e) {
      return { ok: false, error: `${e.message}. Your previous data was kept.` };
    } finally { syncing = false; }
  });
  ipcMain.handle("pc:player", async (_e, id) => {
    const n = Number(id);
    if (!Number.isInteger(n)) return { ok: false, error: "Invalid id" };
    if (playerCache.has(n)) return { ok: true, data: playerCache.get(n) };
    try { const data = await fetchPlayerDetail(n); playerCache.set(n, data); return { ok: true, data }; }
    catch (e) { return { ok: false, error: e.message }; }
  });

  ipcMain.handle("vx:state", () => store.getPublic());
  ipcMain.handle("vx:dispatch", (_e, action, payload) => store.dispatch(action, payload, {
    takeDoc: (token) => { const d = pendingDocs.get(token); pendingDocs.delete(token); return d; },
  }));
  ipcMain.handle("vx:pickDocument", async () => {
    const r = await dialog.showOpenDialog(win, { title: "Attach accreditation document", properties: ["openFile"], filters: [{ name: "Documents", extensions: ["pdf", "png", "jpg", "jpeg", "docx", "txt"] }] });
    if (r.canceled || !r.filePaths[0]) return { ok: false };
    const p = r.filePaths[0];
    const size = fs.statSync(p).size;
    if (size > 10 * 1024 * 1024) return { ok: false, error: "Maximum file size is 10 MB." };
    const token = crypto.randomUUID();
    pendingDocs.set(token, { path: p, name: path.basename(p), size });
    return { ok: true, token, name: path.basename(p), size };
  });
  ipcMain.handle("vx:openDocument", async (_e, id) => {
    if (!store.isUnlocked()) return { ok: false, error: "Administrator session required." };
    const folder = store.applicationFolder(id);
    const file = fs.existsSync(folder) ? fs.readdirSync(folder)[0] : null;
    if (!file) return { ok: false, error: "Document not found." };
    shell.showItemInFolder(path.join(folder, file));
    return { ok: true };
  });

  ipcMain.handle("admin:status", () => store.adminStatus());
  ipcMain.handle("admin:setup", (_e, p) => store.adminSetup(p));
  ipcMain.handle("admin:login", (_e, p) => store.adminLogin(p));
  ipcMain.handle("admin:logout", () => store.adminLogout());
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 940, minWidth: 1050, minHeight: 700, backgroundColor: "#0d1118", title: "VANTYX",
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (!app.isPackaged) win.loadURL("http://localhost:5173");
  else win.loadFile(path.join(__dirname, "../dist/index.html"));
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith("https://")) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("http://localhost:5173")) e.preventDefault(); });
}

app.whenReady().then(() => {
  dataDir = resolveDataDir();
  seedBundledSnapshot();
  store = createStore(dataDir);
  registerIpc();
  configureAutoUpdates();
  createWindow();
  if (app.isPackaged && !updateCheckStarted) {
    updateCheckStarted = true;
    // Check shortly after the window is ready, then periodically while the app stays open.
    setTimeout(() => autoUpdater.checkForUpdates().catch((e) => sendUpdateStatus("error", { message: e.message })), 12000);
    setInterval(() => autoUpdater.checkForUpdates().catch((e) => sendUpdateStatus("error", { message: e.message })), 6 * 60 * 60 * 1000);
  }
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
