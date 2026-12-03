/**
 * TaskFlow — Task validation & permission helpers.
 * Mock roles are a UI demonstration only, NOT authorization.
 * Real restrictions must be enforced server-side by the ASP.NET Core API.
 */

export function canRestoreTasks(role) {
    return role === "owner" || role === "member";
}

export function canDeleteTasks(role) {
    return role === "owner";
}

export function findTasksByIds(tasks, taskIds) {
    return tasks.filter((task) => taskIds.includes(task.id));
}
