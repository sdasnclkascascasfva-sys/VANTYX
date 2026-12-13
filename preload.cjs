const { contextBridge, ipcRenderer } = require("electron");
const call = (channel, ...args) => ipcRenderer.invoke(channel, ...args);
contextBridge.exposeInMainWorld("vantyx", {
  platform: process.platform,
  updater: {
    check: () => call("app:update-check"),
    install: () => call("app:update-install"),
    onStatus: (cb) => { const h = (_e, payload) => cb(payload); ipcRenderer.on("app:update-status", h); return () => ipcRenderer.removeListener("app:update-status", h); },
  },
  version: "0.4.1",
  snapshot: () => call("pc:snapshot"),
  sync: () => call("pc:sync"),
  playerDetail: (id) => call("pc:player", id),
  onProgress: (cb) => { const h = (_e, p) => cb(p); ipcRenderer.on("pc:progress", h); return () => ipcRenderer.removeListener("pc:progress", h); },
  state: () => call("vx:state"),
  dispatch: (action, payload) => call("vx:dispatch", action, payload),
  pickDocument: () => call("vx:pickDocument"),
  openDocument: (applicationId) => call("vx:openDocument", applicationId),
  admin: { status: () => call("admin:status"), setup: (p) => call("admin:setup", p), login: (p) => call("admin:login", p), logout: () => call("admin:logout") },
});
