// Runs every E2E flow independently (a failure does not stop later flows) and prints a summary.
// Usage: node e2e/run-each.mjs [flowNumber ...]   e.g. node e2e/run-each.mjs 1 3 7
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const only = process.argv.slice(2).map((n) => Number(n));
const files = fs
  .readdirSync(dir)
  .filter((f) => /^flow-\d+-.*\.mjs$/.test(f))
  .sort()
  .filter((f) => only.length === 0 || only.includes(Number(f.match(/^flow-(\d+)/)[1])));

const results = [];
for (const file of files) {
  const mod = await import(pathToFileURL(path.join(dir, file)).href);
  const fn = Object.values(mod).find((v) => typeof v === 'function' && /^runFlow/.test(v.name));
  const t0 = Date.now();
  console.log(`\n=== RUNNING ${file}`);
  try {
    await fn();
    results.push({ file, status: 'PASS', dur: ((Date.now() - t0) / 1000).toFixed(1) });
  } catch (err) {
    results.push({ file, status: 'FAIL', dur: ((Date.now() - t0) / 1000).toFixed(1), err: String(err?.message || err).slice(0, 600) });
    console.error(`!!! ${file} FAILED:`, err?.message || err);
  }
}

const passed = results.filter((r) => r.status === 'PASS').length;
console.log(`\n=== SUMMARY: ${passed}/${results.length} passed`);
for (const r of results) {
  console.log(`  [${r.status}] ${r.file} (${r.dur}s)${r.err ? `\n      ${r.err.replace(/\n/g, '\n      ')}` : ''}`);
}
process.exit(passed === results.length ? 0 : 1);
