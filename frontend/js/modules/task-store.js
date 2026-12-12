/**
 * TaskFlow — Task store and selectors (shared mock store, schema-versioned localStorage).
 * Limitations: demo data only, non-sensitive, per-browser. Not a real persistence layer.
 */

import { createSeedTasks } from "../services/mock/mock-task-service.js";

const STORAGE_KEY = "taskflow_archived_demo_v1";
const DEFAULT_SELECTED_TASK_ID = "TSK-0487";

/** API mode: the page loads the archive from the server and calls the API itself; this store only holds the result. */
let liveLoader = null;

export function useLiveArchive(loader) {
    liveLoader = loader;
}

export async function loadLiveStore() {
    const loaded = await liveLoader();

    state.tasks = loaded.tasks;
    state.restoredHistory = [];
    state.checkedIds.clear();
    state.selectedTaskId = state.tasks[0]?.id ?? null;
    state.role = loaded.role;

    return loaded;
}

export const state = {
    tasks: [],
    restoredHistory: [],
    selectedTaskId: DEFAULT_SELECTED_TASK_ID,
    checkedIds: new Set(),
    searchQuery: "",
    projectFilter: "all",
    archivedByFilter: "all",
    dateFilter: "all",
    sortKey: "archivedTimestamp",
    sortDirection: "desc",
    currentPage: 1,
    role: "owner", // "owner" | "member" | "viewer"
    pendingActionIds: [],
    isSubmitting: false
};

/* ======================================================================
   STORAGE & STATE PERSISTENCE
   ====================================================================== */
export function loadStoreFromStorage() {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            state.tasks = createSeedTasks();
            saveStoreToStorage();
            return;
        }

        const parsed = JSON.parse(raw);
        if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.tasks)) {
            throw new Error("Invalid archive storage schema");
        }

        state.tasks = parsed.tasks;
        state.restoredHistory = Array.isArray(parsed.restoredHistory) ? parsed.restoredHistory : [];
    } catch (_error) {
        state.tasks = createSeedTasks();
        state.restoredHistory = [];
        saveStoreToStorage();
    }
}

export function saveStoreToStorage() {
    if (liveLoader) {
        return;
    }
    try {
        const payload = {
            version: 1,
            updatedAt: new Date().toISOString(),
            tasks: state.tasks,
            restoredHistory: state.restoredHistory
        };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_error) {
        // Graceful fallback if storage quota or privacy mode blocks localStorage
    }
}

export function resetStoreData() {
    state.tasks = createSeedTasks();
    state.restoredHistory = [];
    state.checkedIds.clear();
    state.selectedTaskId = DEFAULT_SELECTED_TASK_ID;
    state.currentPage = 1;
    saveStoreToStorage();
}

export function resetFilterState() {
    state.searchQuery = "";
    state.projectFilter = "all";
    state.archivedByFilter = "all";
    state.dateFilter = "all";
    state.currentPage = 1;
}

/* ======================================================================
   SELECTORS
   ====================================================================== */
export function getTaskById(taskId) {
    return state.tasks.find((task) => task.id === taskId) || null;
}

export function getFilteredAndSortedTasks() {
    const query = state.searchQuery.trim().toLowerCase();

    const filtered = state.tasks.filter((task) => {
        if (query) {
            const haystack = `${task.title} ${task.id} ${task.project} ${task.archivedBy} ${task.description}`.toLowerCase();
            if (!haystack.includes(query)) {
                return false;
            }
        }

        if (state.projectFilter !== "all" && task.project !== state.projectFilter) {
            return false;
        }

        if (state.archivedByFilter !== "all" && task.archivedBy !== state.archivedByFilter) {
            return false;
        }

        if (state.dateFilter !== "all") {
            if (state.dateFilter.startsWith("status-")) {
                const targetStatus = state.dateFilter.replace("status-", "");
                if (task.previousStatus !== targetStatus) {
                    return false;
                }
            } else if (task.dateBucket !== state.dateFilter) {
                return false;
            }
        }

        return true;
    });

    const directionMultiplier = state.sortDirection === "asc" ? 1 : -1;

    filtered.sort((a, b) => {
        const valA = a[state.sortKey];
        const valB = b[state.sortKey];

        if (typeof valA === "number" && typeof valB === "number") {
            return (valA - valB) * directionMultiplier;
        }

        return String(valA).localeCompare(String(valB)) * directionMultiplier;
    });

    return filtered;
}

/* ======================================================================
   MUTATIONS
   ====================================================================== */
function selectFallbackTaskIfNeeded(removedIds) {
    if (!removedIds.has(state.selectedTaskId)) {
        return;
    }

    state.selectedTaskId = state.tasks[0]?.id || null;
}

export function restoreTasksByIds(taskIds) {
    const idsToRestore = new Set(taskIds);
    const restoredItems = state.tasks.filter((task) => idsToRestore.has(task.id));

    state.tasks = state.tasks.filter((task) => !idsToRestore.has(task.id));

    restoredItems.forEach((task) => {
        state.checkedIds.delete(task.id);
        state.restoredHistory.unshift({
            id: task.id,
            title: task.title,
            project: task.project,
            restoredAt: new Date().toISOString()
        });
    });

    selectFallbackTaskIfNeeded(idsToRestore);
    saveStoreToStorage();

    return restoredItems;
}

export function deleteTasksByIds(taskIds) {
    const idsToDelete = new Set(taskIds);

    state.tasks = state.tasks.filter((task) => !idsToDelete.has(task.id));
    idsToDelete.forEach((id) => state.checkedIds.delete(id));

    selectFallbackTaskIfNeeded(idsToDelete);
    saveStoreToStorage();

    return idsToDelete.size;
}
