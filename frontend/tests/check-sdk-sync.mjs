/* The frontend keeps a copy of the API SDK (js/api/sdk). It must be byte-identical to
   backend/frontend-api-sdk/js. Fix with: backend/scripts/sync-frontend-sdk.sh */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const source = path.resolve(here, "../../backend/frontend-api-sdk/js");
const copy = path.resolve(here, "../js/api/sdk");
const names = new Set([...fs.readdirSync(source), ...fs.readdirSync(copy)].filter((name) => name.endsWith(".js")));
const different = [...names].filter((name) => !fs.existsSync(path.join(source, name)) || !fs.existsSync(path.join(copy, name)) || fs.readFileSync(path.join(source, name), "utf8") !== fs.readFileSync(path.join(copy, name), "utf8"));

if (different.length) { console.log(`SDK copy is out of date: ${different.join(", ")}\nRun backend/scripts/sync-frontend-sdk.sh`); process.exit(1); }
console.log(`SDK copy in sync (${names.size} files)`);
