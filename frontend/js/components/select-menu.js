/* ========================================
   SELECT MENU
   Replaces the browser's native dropdown list with a styled,
   keyboard-accessible one. The real <select> stays in the page and
   stays the source of truth: value, change events, labels, forms and
   validation keep working, and so does code that builds options later.
   Opt out for one select with data-native.
======================================== */

const SEARCH_THRESHOLD = 9;
const SHEET_QUERY = "(max-width: 560px)";

let current = null;
let uid = 0;

function eligible(select) {
    return select instanceof HTMLSelectElement
        && !select.multiple
        && !(select.size > 1)
        && !select.disabled
        && !select.hasAttribute("data-native");
}

function readItems(select) {
    const items = [];
    const walk = (parent, group) => {
        for (const child of parent.children) {
            if (child instanceof HTMLOptGroupElement) {
                items.push({ type: "group", label: child.label });
                walk(child, child);
            } else if (child instanceof HTMLOptionElement && !child.hidden) {
                items.push({
                    type: "option",
                    option: child,
                    label: child.textContent.trim() || child.label || "",
                    disabled: child.disabled || Boolean(group && group.disabled),
                    placeholder: child.value === "" && child.index === 0
                });
            }
        }
    };
    walk(select, null);
    return items;
}

function closeMenu(restoreFocus = true) {
    if (!current) {
        return;
    }
    const { select, root, cleanup } = current;
    current = null;
    cleanup();
    root.remove();
    select.removeAttribute("aria-expanded");
    if (restoreFocus) {
        select.focus({ preventScroll: true });
    }
}

function position(menu, select, sheet) {
    const panel = menu.panel;
    if (sheet) {
        return;
    }
    const rect = select.getBoundingClientRect();
    const margin = 8;
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const width = Math.min(Math.max(rect.width, 200), vw - margin * 2);

    panel.style.width = `${width}px`;
    panel.style.left = `${Math.min(Math.max(margin, rect.left), vw - width - margin)}px`;

    const wanted = Math.min(panel.scrollHeight, 340);
    const below = vh - rect.bottom - margin;
    const above = rect.top - margin;
    const openUp = below < Math.min(wanted, 220) && above > below;
    const room = Math.max(140, openUp ? above - 4 : below - 4);

    panel.style.maxHeight = `${Math.min(340, room)}px`;
    panel.classList.toggle("is-up", openUp);

    if (openUp) {
        panel.style.top = "auto";
        panel.style.bottom = `${vh - rect.top + 4}px`;
    } else {
        panel.style.bottom = "auto";
        panel.style.top = `${rect.bottom + 4}px`;
    }
}

function openMenu(select) {
    closeMenu(false);

    const items = readItems(select);
    const optionItems = items.filter((item) => item.type === "option");
    const sheet = window.matchMedia(SHEET_QUERY).matches;
    const id = `tf-sm-${++uid}`;
    const searchable = optionItems.length > SEARCH_THRESHOLD;

    const root = document.createElement("div");
    root.className = "tf-sm-root";
    if (sheet) {
        root.classList.add("is-sheet");
    }

    const panel = document.createElement("div");
    panel.className = "tf-sm";
    panel.setAttribute("data-theme-scope", "");

    let search = null;
    if (searchable) {
        const wrap = document.createElement("div");
        wrap.className = "tf-sm__search";
        wrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>';
        search = document.createElement("input");
        search.type = "text";
        search.placeholder = "Search…";
        search.autocomplete = "off";
        search.spellcheck = false;
        search.setAttribute("aria-label", "Search options");
        search.setAttribute("role", "combobox");
        search.setAttribute("aria-controls", id);
        search.setAttribute("aria-expanded", "true");
        wrap.append(search);
        panel.append(wrap);
    }

    const list = document.createElement("div");
    list.className = "tf-sm__list";
    list.id = id;
    list.setAttribute("role", "listbox");
    const labelEl = select.labels && select.labels[0];
    if (select.getAttribute("aria-label")) {
        list.setAttribute("aria-label", select.getAttribute("aria-label"));
    } else if (labelEl) {
        list.setAttribute("aria-label", labelEl.textContent.trim().slice(0, 60));
    }
    panel.append(list);

    const empty = document.createElement("div");
    empty.className = "tf-sm__empty";
    empty.textContent = "No matches found";
    empty.hidden = true;
    panel.append(empty);

    const rows = [];
    items.forEach((item) => {
        const el = document.createElement("div");
        if (item.type === "group") {
            el.className = "tf-sm__group";
            el.setAttribute("role", "presentation");
            el.textContent = item.label;
            list.append(el);
            rows.push({ el, group: true });
            return;
        }
        el.className = "tf-sm__option";
        el.setAttribute("role", "option");
        el.id = `${id}-${rows.length}`;
        const selected = item.option.selected;
        el.setAttribute("aria-selected", String(selected));
        if (selected) { el.classList.add("is-selected"); }
        if (item.disabled) { el.classList.add("is-disabled"); el.setAttribute("aria-disabled", "true"); }
        if (item.placeholder) { el.classList.add("is-placeholder"); }
        const text = document.createElement("span");
        text.className = "tf-sm__text";
        text.textContent = item.label || "\u00a0";
        const check = document.createElement("span");
        check.className = "tf-sm__check";
        check.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
        el.append(text, check);
        list.append(el);
        rows.push({ el, item, text: item.label.toLowerCase() });
    });

    const backdrop = sheet ? Object.assign(document.createElement("div"), { className: "tf-sm-backdrop" }) : null;
    if (backdrop) { root.append(backdrop); }
    root.append(panel);
    document.body.append(root);

    const selectable = () => rows.filter((row) => !row.group && !row.item.disabled && !row.el.hidden);
    let active = null;

    const setActive = (row, scroll = true) => {
        if (active) { active.el.classList.remove("is-active"); }
        active = row || null;
        if (!active) { return; }
        active.el.classList.add("is-active");
        (search || list).setAttribute("aria-activedescendant", active.el.id);
        if (scroll) { active.el.scrollIntoView({ block: "nearest" }); }
    };

    const choose = (row) => {
        if (!row || row.group || row.item.disabled) { return; }
        const changed = select.selectedIndex !== row.item.option.index;
        select.selectedIndex = row.item.option.index;
        closeMenu(true);
        if (changed) {
            select.dispatchEvent(new Event("input", { bubbles: true }));
            select.dispatchEvent(new Event("change", { bubbles: true }));
        }
    };

    const move = (delta, edge) => {
        const open = selectable();
        if (!open.length) { return; }
        let index = open.indexOf(active);
        if (edge === "start") { index = 0; }
        else if (edge === "end") { index = open.length - 1; }
        else { index = index < 0 ? (delta > 0 ? 0 : open.length - 1) : Math.min(open.length - 1, Math.max(0, index + delta)); }
        setActive(open[index]);
    };

    let buffer = "";
    let bufferTimer = 0;
    const typeahead = (char) => {
        window.clearTimeout(bufferTimer);
        buffer += char.toLowerCase();
        bufferTimer = window.setTimeout(() => { buffer = ""; }, 700);
        const hit = selectable().find((row) => row.text.startsWith(buffer));
        if (hit) { setActive(hit); }
    };

    const filter = () => {
        const q = search.value.trim().toLowerCase();
        let lastGroup = null;
        let groupHas = false;
        rows.forEach((row) => {
            if (row.group) {
                if (lastGroup) { lastGroup.el.hidden = !groupHas; }
                lastGroup = row; groupHas = false; row.el.hidden = false;
                return;
            }
            const show = !q || row.text.includes(q);
            row.el.hidden = !show;
            if (show) { groupHas = true; }
        });
        if (lastGroup) { lastGroup.el.hidden = !groupHas; }
        const visible = selectable();
        empty.hidden = rows.some((row) => !row.group && !row.el.hidden);
        setActive(visible[0] || null, false);
    };

    list.addEventListener("pointermove", (event) => {
        const el = event.target.closest(".tf-sm__option");
        const row = rows.find((r) => r.el === el);
        if (row && !row.item.disabled && row !== active) { setActive(row, false); }
    });
    list.addEventListener("click", (event) => {
        const el = event.target.closest(".tf-sm__option");
        choose(rows.find((r) => r.el === el));
    });
    panel.addEventListener("mousedown", (event) => {
        if (event.target !== search) { event.preventDefault(); }
    });

    const onKey = (event) => {
        switch (event.key) {
            case "Escape": event.preventDefault(); event.stopPropagation(); closeMenu(true); break;
            case "ArrowDown": event.preventDefault(); move(1); break;
            case "ArrowUp": event.preventDefault(); move(-1); break;
            case "Home": if (!search) { event.preventDefault(); move(0, "start"); } break;
            case "End": if (!search) { event.preventDefault(); move(0, "end"); } break;
            case "Enter": event.preventDefault(); choose(active); break;
            case "Tab": closeMenu(false); break;
            case " ":
                if (!search) { event.preventDefault(); choose(active); }
                break;
            default:
                if (!search && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
                    event.preventDefault(); typeahead(event.key);
                }
        }
    };

    const onOutside = (event) => {
        if (!root.contains(event.target) && event.target !== select) { closeMenu(false); }
        else if (event.target === backdrop) { closeMenu(true); }
    };
    const onScroll = (event) => { if (!panel.contains(event.target)) { closeMenu(false); } };
    const onResize = () => closeMenu(false);

    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onOutside, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    if (search) { search.addEventListener("input", filter); }

    current = {
        select, root,
        cleanup() {
            document.removeEventListener("keydown", onKey, true);
            document.removeEventListener("pointerdown", onOutside, true);
            window.removeEventListener("scroll", onScroll, true);
            window.removeEventListener("resize", onResize);
            window.clearTimeout(bufferTimer);
        }
    };

    select.setAttribute("aria-expanded", "true");
    position({ panel }, select, sheet);
    const start = rows.find((row) => !row.group && row.item.option.selected && !row.item.disabled) || selectable()[0];
    setActive(start, false);
    if (start) { start.el.scrollIntoView({ block: "center" }); }
    // After scrolling, size the panel against its real content.
    position({ panel }, select, sheet);
    if (search && !sheet) { search.focus({ preventScroll: true }); }
}

function isSelectTarget(event) {
    const select = event.target instanceof Element ? event.target.closest("select") : null;
    return select && eligible(select) ? select : null;
}

document.addEventListener("mousedown", (event) => {
    if (event.button !== 0) { return; }
    const select = isSelectTarget(event);
    if (!select) { return; }
    event.preventDefault();
    select.focus({ preventScroll: true });
    if (current && current.select === select) { closeMenu(true); } else { openMenu(select); }
}, true);

document.addEventListener("click", (event) => {
    // Stops the native list from opening on touch devices and from a label click.
    const select = isSelectTarget(event);
    if (select && event.detail !== 0) { event.preventDefault(); }
}, true);

document.addEventListener("keydown", (event) => {
    if (current) { return; }
    const select = isSelectTarget(event);
    if (!select || event.altKey && event.key !== "ArrowDown") { return; }
    if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) {
        event.preventDefault();
        openMenu(select);
    }
}, true);


/* ---------- Selects that sit inside a box that already draws the field ----------
   (filter pills with their own chevron, bordered wrappers). They keep their own
   look; only the list that opens from them is replaced. */

const CHEVRON = /chev|caret|arrow|dropdown-icon|select-icon/i;

function markEmbedded(select) {
    if (select.hasAttribute("data-sm-checked")) { return; }
    select.setAttribute("data-sm-checked", "");

    const near = [select.nextElementSibling, select.previousElementSibling].filter(Boolean);
    const hasOwnChevron = near.some((el) => el.tagName.toLowerCase() === "svg" || CHEVRON.test(String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className)));
    const parent = select.parentElement;
    let boxed = false;
    if (parent && parent.tagName !== "LABEL" && parent.tagName !== "TD" && parent.tagName !== "TH") {
        const cs = getComputedStyle(parent);
        boxed = parseFloat(cs.borderTopWidth) > 0 && parent.querySelectorAll("select").length === 1 && parent.children.length <= 4;
    }
    if (hasOwnChevron || boxed) { select.setAttribute("data-embedded", ""); }

    let lead = select.previousElementSibling;
    while (lead && (lead.tagName === "LABEL" || /sr-only|visually-hidden/.test(String(lead.getAttribute("class") || "")))) {
        lead = lead.previousElementSibling;
    }
    if (lead && (lead.tagName.toLowerCase() === "svg" || /icon/i.test(String(lead.getAttribute("class") || "")))) {
        select.setAttribute("data-icon", "");
    }
}

function markWithin(root) {
    if (root instanceof HTMLSelectElement) { markEmbedded(root); }
    if (root.querySelectorAll) { root.querySelectorAll("select").forEach(markEmbedded); }
}

function startMarking() {
    markWithin(document);
    new MutationObserver((records) => {
        records.forEach((record) => record.addedNodes.forEach((node) => {
            if (node.nodeType === 1) { markWithin(node); }
        }));
    }).observe(document.body, { childList: true, subtree: true });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startMarking);
} else {
    startMarking();
}
