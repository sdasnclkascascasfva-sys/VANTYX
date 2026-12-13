#!/usr/bin/env node
// Usage: npm run sync:pointercrate [-- --out ./data]
const path = require("node:path");
const { syncPointercrate } = require("../electron/pointercrate.cjs");
const i = process.argv.indexOf("--out");
const dir = path.resolve(i > -1 ? process.argv[i + 1] : path.join(__dirname, "..", "data"));
let lastLine = "";
syncPointercrate({ dir, onProgress: (p) => { if (p.message !== lastLine) { lastLine = p.message; process.stdout.write(`\r${p.message.padEnd(70)}`); } } })
  .then(({ report }) => { console.log(`\n\nSnapshot written to ${dir}`); console.log(JSON.stringify({ counts: report.counts, added: report.demonsAdded, removed: report.demonsRemoved, moved: report.demonsMoved }, null, 2)); })
  .catch((e) => { console.error("\nSync failed (existing snapshot left untouched):", e.message); process.exit(1); });
