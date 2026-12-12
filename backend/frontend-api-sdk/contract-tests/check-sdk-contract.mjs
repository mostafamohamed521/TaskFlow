#!/usr/bin/env node
// Static contract test: every SDK call must target a route+method that exists in the ASP.NET Core controllers.
// Also lists server routes the SDK does not wrap. Usage: node contract-tests/check-sdk-contract.mjs [--strict]
// (Optional) If an exported OpenAPI document exists at ../docs/api/openapi.v1.json it is cross-checked too.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const sdkDir = resolve(here, '../js');
const repoRoot = resolve(here, '../..');
const apiDir = join(repoRoot, 'src/TaskFlow.Api');
const strict = process.argv.includes('--strict');

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  if (statSync(p).isDirectory()) return ['bin', 'obj'].includes(f) ? [] : walk(p);
  return [p];
});
const norm = (path) => '/' + path.replace(/^\/?api\/v1\/?/, '').replace(/\?.*$/, '').replace(/\$\{[^}]+\}/g, '{}').replace(/\{[^}]+\}/g, '{}').replace(/^\/+/, '').replace(/\/+$/, '');

// ---- server routes from controllers
const server = new Set();
for (const file of walk(apiDir).filter((f) => f.endsWith('.cs'))) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/Http(Get|Post|Put|Patch|Delete)\("([^"]+)"\)/g)) server.add(`${m[1].toUpperCase()} ${norm(m[2])}`);
}

// ---- SDK calls
const calls = [];
for (const file of readdirSync(sdkDir).filter((f) => f.endsWith('.js'))) {
  const lines = readFileSync(join(sdkDir, file), 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/c\.(get|post|put|patch|del|upload|download)\(\s*([`'])([^`']+)\2/g)) {
      let method = { get: 'GET', post: 'POST', put: 'PUT', patch: 'PATCH', del: 'DELETE', upload: 'POST', download: 'GET' }[m[1]];
      if (m[1] === 'upload' && /method:\s*'PUT'/.test(line)) method = 'PUT';
      calls.push({ key: `${method} ${norm(m[3])}`, where: `${file}:${i + 1}` });
    }
    for (const m of line.matchAll(/c\.request\('(\w+)',\s*([`'])([^`']+)\2/g)) calls.push({ key: `${m[1].toUpperCase()} ${norm(m[3])}`, where: `${file}:${i + 1}` });
  });
}

const missing = calls.filter((c) => !server.has(c.key));
const used = new Set(calls.map((c) => c.key));
const unwrapped = [...server].filter((r) => !used.has(r)).sort();

console.log(`Server routes: ${server.size}`);
console.log(`SDK calls:     ${calls.length} (${used.size} distinct routes)`);
if (unwrapped.length) console.log(`Server routes without an SDK wrapper (${unwrapped.length}):\n  ${unwrapped.join('\n  ')}`);

let failed = false;
if (missing.length) {
  failed = true;
  console.error(`\nFAIL: ${missing.length} SDK call(s) target routes that do not exist:`);
  for (const m of missing) console.error(`  ${m.key}   (${m.where})`);
}

const openapiPath = join(repoRoot, '../docs/api/openapi.v1.json');
if (existsSync(openapiPath)) {
  const doc = JSON.parse(readFileSync(openapiPath, 'utf8'));
  const documented = new Set(Object.entries(doc.paths ?? {}).flatMap(([p, ops]) => Object.keys(ops).map((verb) => `${verb.toUpperCase()} ${norm(p)}`)));
  const undocumented = [...server].filter((r) => !documented.has(r));
  console.log(`OpenAPI operations: ${documented.size}; controller routes missing from OpenAPI: ${undocumented.length}`);
  if (undocumented.length) { failed = true; undocumented.forEach((r) => console.error(`  ${r}`)); }
} else {
  console.log('OpenAPI cross-check skipped: docs/api/openapi.v1.json not present (export it from /openapi/v1.json of a running API).');
}

if (strict && unwrapped.length) failed = true;
console.log(failed ? '\nCONTRACT CHECK FAILED' : '\nCONTRACT CHECK PASSED');
process.exit(failed ? 1 : 0);
