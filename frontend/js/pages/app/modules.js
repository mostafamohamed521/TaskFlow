import { projects } from '../../services/mock/workspace-projects.js';
import { tasks } from '../../services/mock/tasks.js';
import { timeEntries } from '../../services/mock/time-entries.js';
import { formatHours, todayKey, toDateKey } from '../../modules/dates/date-utils.js';
import { summarize } from '../../modules/reports/metrics.js';
import { initAppShell } from '../../core/app-shell.js';


const today = todayKey();
const page = document.body.dataset.module;

initAppShell();


function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}


function getReportRange() {
    const keys = [
        ...tasks.map((task) => task.dueDate),
        ...timeEntries.map((entry) => toDateKey(entry.startedAt))
    ].filter(Boolean);

    return {
        start: keys.length ? keys.reduce((earliest, key) => key < earliest ? key : earliest) : today,
        end: keys.length ? keys.reduce((latest, key) => key > latest ? key : latest) : today
    };
}


function addReportStat(list, label, value) {
    const item = createElement('li', 'tf-module-stat');

    item.append(createElement('strong', 'tf-module-stat__value', String(value)));
    item.append(createElement('span', 'tf-module-stat__label', label));
    list.append(item);
}


function renderReports() {
    const range = getReportRange();
    const summary = summarize({ tasks, entries: timeEntries, range, projectId: 'all' });
    const overdueCount = tasks.filter((task) => {
        return !task.completedAt && task.dueDate < today;
    }).length;
    const stats = document.getElementById('module-stats');

    stats.replaceChildren();
    addReportStat(stats, 'Task completion', summary.completionRate === null ? 'N/A' : `${summary.completionRate}%`);
    addReportStat(stats, 'Logged hours', formatHours(summary.seconds));
    addReportStat(stats, 'Projects with activity', projects.length);
    addReportStat(stats, 'Overdue open tasks', overdueCount);

    const listItems = projects.map((project) => {
        const projectSummary = summarize({
            tasks,
            entries: timeEntries,
            range,
            projectId: project.id
        });

        if (projectSummary.plannedCount === 0 && projectSummary.seconds === 0) {
            return null;
        }

        const item = createElement('li', 'tf-module-project');
        const label = createElement('strong', '', project.name);
        const details = createElement(
            'span',
            '',
            `${projectSummary.completedCount}/${projectSummary.plannedCount} tasks complete · ${formatHours(projectSummary.seconds)} logged`
        );

        item.append(label, details);

        return item;
    }).filter(Boolean);

    document.getElementById('module-list').replaceChildren(...listItems);
    document.getElementById('report-export').addEventListener('click', () => exportReport(range));
}


function escapeCsv(value) {
    return `"${String(value).replace(/"/g, '""')}"`;
}


function exportReport(range) {
    const rows = [
        ['Project', 'Completed tasks', 'Tasks due', 'Logged hours'],
        ...projects.map((project) => {
            const summary = summarize({
                tasks,
                entries: timeEntries,
                range,
                projectId: project.id
            });

            return [
                project.name,
                summary.completedCount,
                summary.plannedCount,
                (summary.seconds / 3600).toFixed(2)
            ];
        })
    ];
    const csv = rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');

    link.href = url;
    link.download = `taskflow-demo-reports-${range.end}.csv`;
    link.click();
    URL.revokeObjectURL(url);
}


if (page === 'reports') {
    renderReports();
}
