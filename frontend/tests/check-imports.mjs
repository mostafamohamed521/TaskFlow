/* Static check: every relative import in js/ and every module <script> in pages resolves
   to a file, and every named import exists as an export of the target.
   Run: node frontend/tests/check-imports.mjs */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [];

(function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === "node_modules" || entry.name === "tests") continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(js|mjs|html)$/.test(entry.name)) files.push(full);
    }
})(root);

const exportsCache = new Map();

function exportsOf(file) {
    if (exportsCache.has(file)) return exportsCache.get(file);
    const text = fs.readFileSync(file, "utf8");
    const names = new Set();
    for (const m of text.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
    for (const m of text.matchAll(/export\s*\{([^}]*)\}/g)) {
        for (const part of m[1].split(",")) {
            const name = part.trim().split(/\s+as\s+/).pop();
            if (name) names.add(name);
        }
    }
    const stars = [...text.matchAll(/export\s*\*\s*from\s*["']([^"']+)["']/g)].map((m) => m[1]);
    const result = { names, stars: stars.map((s) => path.resolve(path.dirname(file), s)), hasDefault: /export\s+default/.test(text) };
    exportsCache.set(file, result);
    return result;
}

function has(file, name, seen = new Set()) {
    if (seen.has(file)) return false;
    seen.add(file);
    const info = exportsOf(file);
    return info.names.has(name) || info.stars.some((star) => fs.existsSync(star) && has(star, name, seen));
}

const problems = [];
let checked = 0;

for (const file of files) {
    const rawText = fs.readFileSync(file, "utf8");
    /* Ignore code inside comments (docs often show example imports). */
    const text = file.endsWith(".html") ? rawText : rawText.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const rel = path.relative(root, file);

    if (file.endsWith(".html")) {
        for (const m of text.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)) {
            checked += 1;
            if (!/^https?:/.test(m[1]) && !fs.existsSync(path.resolve(path.dirname(file), m[1]))) problems.push(`${rel}: script ${m[1]} not found`);
        }
        continue;
    }

    for (const m of text.matchAll(/import\s+(?:([\w$]+)\s*,?\s*)?(?:\*\s+as\s+[\w$]+|\{([^}]*)\})?\s*from\s*["']([^"']+)["']/g)) {
        const spec = m[3];
        if (!spec.startsWith(".")) continue;
        checked += 1;
        const target = path.resolve(path.dirname(file), spec);
        if (!fs.existsSync(target)) { problems.push(`${rel}: ${spec} not found`); continue; }
        if (m[2]) {
            for (const part of m[2].split(",")) {
                const name = part.trim().split(/\s+as\s+/)[0].trim();
                if (name && !has(target, name)) problems.push(`${rel}: '${name}' is not exported by ${spec}`);
            }
        }
    }

    for (const m of text.matchAll(/import\s*["']([^"']+)["']/g)) {
        if (m[1].startsWith(".") && !fs.existsSync(path.resolve(path.dirname(file), m[1]))) problems.push(`${rel}: ${m[1]} not found`);
    }
}

console.log(`${checked} import/script references checked in ${files.length} files`);
if (problems.length) { console.log(problems.map((p) => `  PROBLEM ${p}`).join("\n")); process.exit(1); }
console.log("all imports resolve");
