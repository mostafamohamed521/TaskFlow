/* Pages built around one demo task carry its text in the static HTML. This swaps it for the real task's. */

import { shortKey } from "./tasks-details-live.js";

const UI_STATUS = { Todo: "To Do", InProgress: "In Progress", InReview: "In Review", Done: "Done", Cancelled: "Cancelled" };

export const dueText = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "No due date");

/** Replaces the demo values inside `roots` (CSS selectors) with the task's. Whole text nodes are matched by value. */
export function repaintStaticTask(dto, roots) {
    const replacements = new Map([
        ["TASK-128", shortKey(dto.id)],
        ["Restaurant Website", dto.projectName],
        ["Finalize homepage design", dto.title],
        ["In Review", UI_STATUS[dto.status] ?? "To Do"],
        ["High", dto.priority],
        ["Nov 23, 2026", dueText(dto.dueDate)],
        ["Due Nov 23, 2026", `Due ${dueText(dto.dueDate)}`]
    ]);

    document.title = document.title.replaceAll("TASK-128", shortKey(dto.id));

    for (const root of document.querySelectorAll(roots.join(","))) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const nodes = [];

        while (walker.nextNode()) {
            nodes.push(walker.currentNode);
        }

        for (const node of nodes) {
            const value = node.nodeValue.trim();

            if (replacements.has(value)) {
                node.nodeValue = node.nodeValue.replace(value, replacements.get(value));
            } else if (value.includes("TASK-128") || value.includes("Finalize homepage design")) {
                node.nodeValue = node.nodeValue.replaceAll("TASK-128", shortKey(dto.id)).replaceAll("Finalize homepage design", dto.title);
            }
        }
    }
}
