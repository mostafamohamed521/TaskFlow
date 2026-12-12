/* Minimal browser shims so the service layer can run under Node (no DOM needed). */

class MemoryStorage {
    #map = new Map();
    getItem(key) { return this.#map.has(key) ? this.#map.get(key) : null; }
    setItem(key, value) { this.#map.set(key, String(value)); }
    removeItem(key) { this.#map.delete(key); }
    clear() { this.#map.clear(); }
}

export const calls = { replace: [], assign: [] };

globalThis.sessionStorage = new MemoryStorage();
globalThis.localStorage = new MemoryStorage();
globalThis.window = globalThis;
globalThis.location = {
    href: "http://localhost:8000/pages/app/dashboard/index.html",
    search: "",
    replace: (url) => calls.replace.push(url),
    assign: (url) => calls.assign.push(url)
};
globalThis.document = { hidden: false };

export function setSearch(search) {
    globalThis.location.search = search;
}
