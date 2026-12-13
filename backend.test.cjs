// Run: node test/backend.test.cjs   (uses a LOCAL MOCK of the Pointercrate API — test data only, never shipped as app data)
const http = require("node:http"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), assert = require("node:assert/strict");
const PORT = 18765;
process.env.POINTERCRATE_ORIGIN = `http://127.0.0.1:${PORT}`;
process.env.POINTERCRATE_GAP_MS = "0";
const { syncPointercrate } = require("../electron/pointercrate.cjs");
const { createStore } = require("../electron/state.cjs");

const demons = Array.from({ length: 230 }, (_, i) => ({ id: 1000 + i, position: i + 1, name: `Demon ${i + 1}`, requirement: 50, video: "https://youtu.be/x", publisher: { id: 1, name: "Pub" }, verifier: { id: 2, name: "Ver" }, level_id: 1 }));
const players = Array.from({ length: 250 }, (_, i) => ({ id: 5000 + i, name: `P${i + 1}`, rank: i + 1, index: i + 1, score: 1000 - i, nationality: { country_code: i % 2 ? "MX" : "US", nation: i % 2 ? "Mexico" : "United States", subdivision: null } }));
let hits429 = 0;
const page = (arr, q, key, useLink, pathname) => {
  const limit = Number(q.get("limit") || 50), after = q.get("after") ? Number(q.get("after")) : -Infinity;
  const items = arr.filter((x) => x[key] > after).slice(0, limit);
  const headers = { "content-type": "application/json" };
  if (useLink && items.length === limit) headers.link = `<${pathname}?limit=${limit}&after=${items[items.length - 1][key]}>; rel="next"`;
  return [items, headers];
};
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), q = u.searchParams, p = u.pathname.replace(/\/$/, "");
  const send = (code, body, headers = { "content-type": "application/json" }) => { res.writeHead(code, headers); res.end(JSON.stringify(body)); };
  if (p === "/api/v1/list_information") return send(200, { list_size: 75, extended_list_size: 150 });
  if (p === "/api/v2/demons/listed") { if (!hits429++) return send(429, {}, { "retry-after": "0" }); const [i, h] = page(demons, q, "position", false, p); return send(200, i, h); }
  const m = p.match(/^\/api\/v2\/demons\/(\d+)$/);
  if (m) { const d = demons.find((x) => x.id === +m[1]); return d ? send(200, { ...d, creators: [{ id: 3, name: "Cr" }], records: [{ id: 1, progress: 100, status: "APPROVED", video: null, player: { id: 5000, name: "P1" } }, { id: 2, progress: 60, status: "SUBMITTED", player: { id: 5001, name: "P2" } }] }) : send(404, {}); }
  if (p === "/api/v1/players/ranking") { const [i, h] = page(players, q, "rank", true, p); return send(200, i, h); }
  if (p === "/api/v1/nationalities/ranking") return send(200, [{ nation: { country_code: "US", nation: "United States" }, rank: 1, score: 99.5 }]);
  send(404, {});
});

(async () => {
  await new Promise((r) => server.listen(PORT, r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vx-"));
  const { snapshot, report } = await syncPointercrate({ dir });
  assert.equal(snapshot.demons.length, 230, "all demons paginated (3 pages, incl. a 429 retry)");
  assert.equal(snapshot.players.length, 250, "all players via Link header");
  assert.deepEqual(snapshot.demons.slice(0, 3).map((d) => d.position), [1, 2, 3], "original order kept");
  assert.equal(snapshot.demons[0].records.length, 1, "only approved records imported");
  assert.equal(snapshot.demons[0].section, "main"); assert.equal(snapshot.demons[100].section, "extended"); assert.equal(snapshot.demons[200].section, "legacy");
  assert.equal(snapshot.meta.source, "pointercrate"); assert.equal(report.first, true);

  // second sync: upstream change must be detected and VANTYX state untouched
  const store = createStore(dir);
  assert.equal(store.dispatch("list.move", { key: "pc:1000", position: 5 }).ok, false, "admin action blocked while locked");
  assert.equal(store.adminSetup("short").ok, false);
  assert.equal(store.adminSetup("a-long-passphrase").ok, true);
  assert.equal(store.dispatch("list.move", { key: "pc:1000", position: 5 }).ok, true);
  const before = fs.readFileSync(path.join(dir, "vantyx-state.json"), "utf8");
  demons.splice(0, 1); demons.forEach((d, i) => (d.position = i + 1)); // upstream removes #1
  hits429 = 1;
  const second = await syncPointercrate({ dir });
  assert.equal(second.report.demonsRemoved, 1); assert.ok(second.report.demonsMoved > 100);
  assert.equal(fs.readFileSync(path.join(dir, "vantyx-state.json"), "utf8"), before, "sync never touches the VANTYX layer");

  // failed sync keeps the previous snapshot
  server.close(); await new Promise((r) => setTimeout(r, 50));
  const snapBefore = fs.readFileSync(path.join(dir, "pointercrate-snapshot.json"), "utf8");
  process.env.POINTERCRATE_GAP_MS = "0";
  await assert.rejects(() => syncPointercrate({ dir }));
  assert.equal(fs.readFileSync(path.join(dir, "pointercrate-snapshot.json"), "utf8"), snapBefore);

  // governance rules
  assert.equal(store.dispatch("submission.create", { levelName: "X", progress: 50, evidenceUrl: "https://a.b/v" }).ok, false, "needs profile");
  store.dispatch("profile.update", { username: "Tester" });
  assert.equal(store.dispatch("submission.create", { levelName: "X", progress: 50, evidenceUrl: "http://a.b/v" }).ok, false, "https only");
  const sub = store.dispatch("submission.create", { levelName: "Demon 2", progress: 77, evidenceUrl: "https://a.b/v" });
  assert.equal(sub.ok, true);
  assert.equal(store.dispatch("vote.cast", { submissionId: sub.result.id, vote: true }).ok, false, "no self-vote");
  store.adminLogout();
  assert.equal(store.dispatch("submission.resolve", { id: sub.result.id, decision: "approved" }).ok, false);
  assert.equal(store.adminLogin("wrong").ok, false); assert.equal(store.adminLogin("a-long-passphrase").ok, true);
  assert.equal(store.dispatch("submission.resolve", { id: sub.result.id, decision: "approved" }).ok, true);
  assert.equal(store.getPublic().admin, undefined, "hash never leaves main process");
  const add = store.dispatch("demon.add", { name: "My Unrated", position: 1 });
  assert.equal(add.ok, true); assert.equal(store.getPublic().moves.at(-1).position, 1);
  console.log("backend tests passed");
})().catch((e) => { console.error(e); process.exit(1); });
