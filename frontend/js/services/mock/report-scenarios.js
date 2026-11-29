/*
 * Demo scenarios used to inspect every required report state.
 * They only transform copies of the canonical mock data.
 */
export const scenarios = [
    { id: 'balanced', label: 'Balanced distribution' },
    { id: 'overloaded', label: 'Overloaded by assigned count' },
    { id: 'solo', label: 'Solo workspace' },
    { id: 'noTasks', label: 'Team with no tasks' },
    { id: 'noEstimates', label: 'No estimates' },
    { id: 'viewer', label: 'Limited permissions (viewer)' }
];


function buildExtraTasks(count) {
    const extraTasks = [];

    for (let index = 0; index < count; index += 1) {
        extraTasks.push({
            id: `task-extra-${index + 1}`,
            title: `Backlog item ${index + 1}`,
            projectId: index % 2 === 0 ? 'p-frontend' : 'p-marketing',
            assigneeIds: ['member-alaa'],
            estimatedMinutes: 300,
            dueDate: '2026-11-13',
            status: 'not_started'
        });
    }

    return extraTasks;
}


export function applyScenario(scenarioId, data) {
    const result = {
        members: data.members,
        tasks: data.tasks,
        entries: data.entries,
        viewerOnly: false
    };

    if (scenarioId === 'overloaded') {
        result.tasks = [...data.tasks, ...buildExtraTasks(20)];
    }

    if (scenarioId === 'solo') {
        result.members = data.members.filter((member) => member.id === data.currentUserId);
        result.tasks = data.tasks.filter((task) => task.assigneeIds.includes(data.currentUserId));
        result.entries = data.entries.filter((entry) => entry.memberId === data.currentUserId);
    }

    if (scenarioId === 'noTasks') {
        result.tasks = [];
    }

    if (scenarioId === 'noEstimates') {
        result.tasks = data.tasks.map((task) => ({ ...task, estimatedMinutes: undefined }));
    }

    if (scenarioId === 'viewer') {
        result.viewerOnly = true;
        result.members = data.members.filter((member) => member.id === data.currentUserId);
        result.tasks = data.tasks.filter((task) => task.assigneeIds.includes(data.currentUserId));
        result.entries = data.entries.filter((entry) => entry.memberId === data.currentUserId);
    }

    return result;
}
