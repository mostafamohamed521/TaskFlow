/* ========================================
   MOCK WORKSPACE SERVICE (sample data)
   Projects, tasks, time entries and team members
   shared by the Overview and the module pages.
   Kept in localStorage for this browser only.
   Replace load/save with API calls later.
======================================== */

import { store } from "../../core/storage.js";
import { DEMO_TODAY, getDashboardData } from "./mock-dashboard-service.js";


const STORE_KEY = "workspace-demo-v2";
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// The Overview numbers were designed around these seven sample tasks.
export const BASELINE_TASKS = { total: 7, done: 1, progress: 2, todo: 4 };


export function addDays(days) {
    const date = new Date(DEMO_TODAY);

    date.setDate(date.getDate() + days);

    return date;
}


export function toKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}


export function dueText(key) {
    const [year, month, day] = key.split("-").map(Number);
    const today = new Date(DEMO_TODAY.getFullYear(), DEMO_TODAY.getMonth(), DEMO_TODAY.getDate());
    const diff = Math.round((new Date(year, month - 1, day) - today) / 86400000);

    if (diff === 0) {
        return "Today";
    }

    if (diff === 1) {
        return "Tomorrow";
    }

    return `${MONTHS_SHORT[month - 1]} ${day}`;
}


export async function loadWorkspace(account) {
    const saved = store.get(`${STORE_KEY}:${account.email}`);

    if (saved) {
        return saved;
    }

    const data = await getDashboardData();

    return {
        projects: data.projects.map((project, index) => ({ id: `p${index}`, ...project })),
        tasks: data.tasks.map((task, index) => ({ id: `t${index}`, title: task.title, status: task.status, due: toKey(addDays(task.due)) })),
        entries: [],
        members: [
            { name: account.name, email: account.email, role: account.role },
            { name: "Hana Fouad", email: "hana.fouad@company.com", role: "Member" },
            { name: "Omar Said", email: "omar.said@company.com", role: "Member" },
            { name: "Mona Adel", email: "mona.adel@company.com", role: "Member" }
        ]
    };
}


export function saveWorkspace(account, workspace) {
    store.set(`${STORE_KEY}:${account.email}`, workspace);
}
