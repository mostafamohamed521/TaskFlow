/* ========================================
   LIVE TASK SYNC
   Several task pages keep their tasks in one array and call persistStore()
   after every change. Instead of touching each change site, a page gives this
   module a `normalize(task)` view of its tasks; after each change push(tasks)
   compares them with the last synced copy and sends only the differences to
   the API (create / update / status / archive / delete / assignees / checklist).
   Changes are applied one batch at a time, in order. A failed batch is reported
   through onError so the page can reload the truth from the server.

   normalize(task) -> { id, projectId, title, description, priority, status,
                        dueDate, assigneeIds, isArchived, checklist | null }
   checklist is [{ id, title, done }] or null when the page has not loaded it.
======================================== */

import * as data from "./api-task-data.js";

const sameList = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);

export function createTaskSync({ normalize, onSynced = () => {}, onError = () => {}, applyServerId = () => {}, applyChecklistId = () => {} }) {
    let snapshot = new Map();
    let chain = Promise.resolve();

    const copy = (task) => structuredClone(normalize(task));

    function reset(tasks) {
        snapshot = new Map(tasks.map((task) => [task.id, copy(task)]));
    }

    async function syncChecklist(taskRef, before, after) {
        if (!after.checklist || !before.checklist) {
            return;
        }

        const known = new Map(before.checklist.map((item) => [item.id, item]));
        const present = new Set(after.checklist.map((item) => item.id));

        for (const item of before.checklist) {
            if (!present.has(item.id)) {
                await data.deleteChecklistItem(after.id, item.id);
            }
        }

        for (const [index, item] of after.checklist.entries()) {
            const old = known.get(item.id);

            if (!old) {
                const created = await data.addChecklistItem(after.id, item.title, index);

                if (item.done) {
                    await data.setChecklistItem(after.id, created.id, { isCompleted: true });
                }

                applyChecklistId(taskRef, item.id, created.id);
                item.id = created.id;
            } else if (old.title !== item.title || old.done !== item.done) {
                await data.setChecklistItem(after.id, item.id, { title: item.title, isCompleted: item.done });
            }
        }
    }

    async function run(batch, removed) {
        for (const id of removed) {
            await data.deleteTask(id);
            snapshot.delete(id);
        }

        for (const { ref, now } of batch) {
            const before = snapshot.get(now.id);

            if (!before) {
                const created = await data.createTask(now.projectId, {
                    title: now.title,
                    description: now.description,
                    priority: now.priority,
                    status: now.status,
                    dueDate: now.dueDate,
                    assigneeIds: now.assigneeIds,
                    checklist: (now.checklist ?? []).map((item) => item.title)
                });
                const localId = now.id;

                if (now.isArchived) {
                    await data.archiveTask(created.id);
                }

                applyServerId(ref, localId, created.id, created);
                (now.checklist ?? []).forEach((item, index) => {
                    const serverItem = created.checklist?.[index];

                    if (serverItem) {
                        applyChecklistId(ref, item.id, serverItem.id);
                    }
                });
                snapshot.set(created.id, copy(ref));
                continue;
            }

            const fieldsChanged = ["title", "description", "priority", "dueDate"].some((key) => (before[key] ?? "") !== (now[key] ?? ""));

            if (fieldsChanged) {
                await data.updateTask(now.id, { title: now.title, description: now.description, priority: now.priority, dueDate: now.dueDate });
            }

            if (before.status !== now.status) {
                await data.setTaskStatus(now.id, now.status);
            }

            if (before.isArchived !== now.isArchived) {
                await (now.isArchived ? data.archiveTask(now.id) : data.restoreTask(now.id));
            }

            if (!sameList([...before.assigneeIds].sort(), [...now.assigneeIds].sort())) {
                await data.setAssignees(now.id, now.assigneeIds);
            }

            await syncChecklist(ref, before, now);
            snapshot.set(now.id, structuredClone(now));
        }

        onSynced();
    }

    /** Call after any change to the tasks array. Returns a promise that settles when the batch is done. */
    function push(tasks) {
        const batch = [];
        const currentIds = new Set(tasks.map((task) => task.id));

        for (const task of tasks) {
            const now = copy(task);
            const before = snapshot.get(now.id);

            if (!before || JSON.stringify(before) !== JSON.stringify(now)) {
                batch.push({ ref: task, now });
            }
        }

        const removed = [...snapshot.keys()].filter((id) => !currentIds.has(id));

        if (!batch.length && !removed.length) {
            return chain;
        }

        chain = chain.then(() => run(batch, removed)).catch((error) => onError(error));

        return chain;
    }

    /** Marks one task as already in sync with the server (after the page loaded its details). */
    function adopt(task) {
        snapshot.set(task.id, copy(task));
    }

    return { reset, push, adopt, flush: () => chain };
}
