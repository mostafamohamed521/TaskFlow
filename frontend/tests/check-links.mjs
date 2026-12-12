/* Every local href/src in every HTML page must point to an existing file.
   Run: node frontend/tests/check-links.mjs  [--public-only] */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicOnly = process.argv.includes("--public-only");
const pages = [];

(function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (["node_modules", "tests"].includes(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith(".html")) pages.push(full);
    }
})(root);

const problems = [];
let checked = 0;

for (const page of pages) {
    const rel = path.relative(root, page).replaceAll("\\", "/");
    if (publicOnly && rel !== "index.html" && !rel.startsWith("pages/public/")) continue;
    const text = fs.readFileSync(page, "utf8");
    for (const m of text.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
        const ref = m[1].split("#")[0].split("?")[0];
        if (!ref || /^(https?:|mailto:|tel:|data:|javascript:)/.test(ref) || ref.includes("${")) continue;
        checked += 1;
        if (!fs.existsSync(path.resolve(path.dirname(page), ref))) problems.push(`${rel}: ${m[1]}`);
    }
}

console.log(`${checked} local links checked in ${publicOnly ? "public pages" : pages.length + " pages"}`);
if (problems.length) { console.log(problems.map((p) => `  BROKEN ${p}`).join("\n")); process.exit(1); }
console.log("no broken local links");
