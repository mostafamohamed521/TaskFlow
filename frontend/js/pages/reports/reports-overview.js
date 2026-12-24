/*
 * Reports Overview page controller.
 * Demo only: all numbers come from the mock services; nothing is sent anywhere.
 */

import { workspace, projects as mockProjects } from '../../services/mock/workspace-projects.js';
import { tasks as mockTasks } from '../../services/mock/tasks.js';
import { timeEntries as mockTimeEntries } from '../../services/mock/time-entries.js';
import { addDays, formatHours, formatRange, formatShortDate, DEMO_TODAY as UTILS_TODAY } from '../../modules/dates/date-utils.js';
import { isApiMode } from '../../api/client.js';
import { summarize } from '../../modules/reports/metrics.js';
import { showToast } from '../../modules/ui/toast.js';
import { initAppShell } from '../../core/app-shell.js';
import { escapeHtml as esc } from '../../core/html.js';

const DEMO_TODAY = isApiMode() ? UTILS_TODAY : '2026-11-30';
const WORKSPACE_ID = workspace.id;
const WORKSPACE_PROJECTS = mockProjects.filter((project) => project.workspaceId === WORKSPACE_ID);
const WORKSPACE_PROJECT_IDS = new Set(WORKSPACE_PROJECTS.map((project) => project.id));
const RANGE_OPTIONS = [
    { key: 'thisMonth', label: 'Nov 1 – Nov 30, 2026' },
    { key: 'last7', label: 'Nov 24 – Nov 30, 2026' },
    { key: 'last30', label: 'Last 30 days' }
];
const LOADING_DELAY_MS = 600;
const RING_CIRCUMFERENCE = 2 * Math.PI * 34;

function getRangeBounds(rangeKey, today) {
    const from = rangeKey === 'last7' ? addDays(today, -6) : `${today.slice(0, 7)}-01`;
    const option = RANGE_OPTIONS.find((item) => item.key === rangeKey);

    return {
        from,
        to: today,
        days: Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1,
        label: rangeKey === 'last30' ? 'Nov 1 – Nov 30, 2026' : option.label
    };
}

function formatRangeLabel(from, to) {
    return formatRange(from, to);
}

function computeSummary({ tasks, projects, entries, filters, todayIso }) {
    const result = summarize({
        tasks,
        entries,
        range: { start: filters.from, end: filters.to },
        projectId: filters.projectId
    });
    const activeProjectIds = new Set([
        ...tasks.map((task) => task.projectId),
        ...entries.map((entry) => entry.projectId)
    ]);
    const overdueTasks = tasks.filter((task) => {
        const matchesProject = filters.projectId === 'all' || task.projectId === filters.projectId;

        return matchesProject && !task.completedAt && task.dueDate < todayIso;
    });

    return {
        hasData: result.plannedCount > 0 || result.completedCount > 0 || result.periodEntries.length > 0,
        /* Tasks finished in the range that were due earlier can push completed above due; the ring and bar stop at 100%. */
        completionRate: result.completionRate === null ? null : Math.min(100, result.completionRate),
        completedCount: result.completedCount,
        dueCount: result.plannedCount,
        loggedSeconds: result.seconds,
        entryCount: result.periodEntries.length,
        taskChange: result.taskChange,
        hoursChange: result.hoursChange,
        activeProjectCount: projects.filter((project) => activeProjectIds.has(project.id)
            && (filters.projectId === 'all' || project.id === filters.projectId)).length,
        overdueTasks
    };
}

function canShowTrend(days) {
    return days >= 7;
}

function buildTrend({ tasks, entries, filters }) {
    const summary = summarize({
        tasks,
        entries,
        range: { start: filters.from, end: filters.to },
        projectId: filters.projectId
    });

    return summary.series.map((bucket) => ({
        start: bucket.key,
        end: bucket.key,
        completedTasks: bucket.completed,
        loggedHours: bucket.seconds / 3600
    }));
}

function buildInsights({ summary, filters, projects }) {
    const rate = summary.completionRate === null ? 'No task completion data' : `Task completion is ${summary.completionRate}%`;
    const hoursTrend = summary.hoursChange === null
        ? 'with no previous-period comparison'
        : `with ${Math.abs(summary.hoursChange)}% ${summary.hoursChange >= 0 ? 'more' : 'fewer'} logged hours than the previous period`;
    const insights = [{
        title: 'Performance Summary',
        detail: `${rate}, and ${formatHours(summary.loggedSeconds)} were logged ${hoursTrend}.`
    }];

    if (summary.overdueTasks.length > 0) {
        insights.push({
            title: 'Overdue tasks',
            detail: `${summary.overdueTasks.length} open tasks have a due date before ${formatShortDate(DEMO_TODAY)}.`
        });
    }

    if (filters.projectId !== 'all') {
        const project = projects.find((item) => item.id === filters.projectId);

        if (project) {
            insights.push({ title: 'Selected project', detail: project.name });
        }
    }

    return insights;
}

function buildSummaryCsv({ summary, filters, rangeLabel, projectName }) {
    const rows = [
        ['Metric', 'Value'],
        ['Date range', rangeLabel],
        ['Project', projectName],
        ['Tasks completed', summary.completedCount],
        ['Tasks due', summary.dueCount],
        ['Completion rate', summary.completionRate === null ? 'N/A' : `${summary.completionRate}%`],
        ['Logged hours', formatHours(summary.loggedSeconds)],
        ['Time entries', summary.entryCount],
        ['Overdue open tasks', summary.overdueTasks.length],
        ['Range start', filters.from],
        ['Range end', filters.to]
    ];

    return rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
}

const params = new URLSearchParams(window.location.search);
const forcedState = params.get('state');

initAppShell();

const state = {
    rangeKey: RANGE_OPTIONS.some((option) => option.key === params.get('range')) ? params.get('range') : 'thisMonth',
    projectId: 'all'
};

const workspaceData = loadWorkspaceData();
const root = document.querySelector('[data-tf="page"]');


function loadWorkspaceData() {
    if (forcedState === 'nodata') {
        return { projects: [], tasks: [], entries: [] };
    }

    return {
        projects: WORKSPACE_PROJECTS,
        tasks: mockTasks.filter((task) => WORKSPACE_PROJECT_IDS.has(task.projectId)),
        entries: mockTimeEntries.filter((entry) => WORKSPACE_PROJECT_IDS.has(entry.projectId))
    };
}


function el(name) {
    return document.querySelector(`[data-tf="${name}"]`);
}


function getFilters() {
    const bounds = getRangeBounds(state.rangeKey, DEMO_TODAY);

    return {
        from: bounds.from,
        to: bounds.to,
        workspaceId: WORKSPACE_ID,
        projectId: state.projectId,
        days: bounds.days,
        label: bounds.label
    };
}


function getProjectName(projectId) {
    const project = workspaceData.projects.find((item) => item.id === projectId);

    return project ? project.name : 'All Projects';
}


function resolveScreen(summary) {
    if (workspaceData.tasks.length === 0 && workspaceData.entries.length === 0) {
        return 'nodata';
    }

    return summary.hasData ? 'populated' : 'filtered-empty';
}


function renderKpis(summary, filters) {
    const rate = summary.completionRate;
    const ringLength = ((rate || 0) / 100) * RING_CIRCUMFERENCE;
    const rangeText = formatRangeLabel(filters.from, filters.to);

    el('ring').setAttribute('stroke-dasharray', `${ringLength} ${RING_CIRCUMFERENCE}`);
    el('ring-label').textContent = rate === null ? '--' : `${rate}%`;
    el('completion-note').textContent = rate === null
        ? 'No tasks due in this period'
        : `${summary.completedCount} of ${summary.dueCount} tasks`;
    el('hours-value').textContent = formatHours(summary.loggedSeconds);
    el('hours-note').textContent = filters.label;
    el('projects-value').textContent = String(summary.activeProjectCount);
    el('overdue-value').textContent = String(summary.overdueTasks.length);

    el('def-completion').textContent = `Tasks marked done divided by tasks due ${rangeText} (${summary.completedCount} of ${summary.dueCount}). Shows -- when no tasks are due.`;
    el('def-hours').textContent = `Sum of time entries started ${rangeText} (${summary.entryCount} entries). Dates use UTC.`;
    el('def-projects').textContent = 'Projects with tasks or recorded time in this workspace. Not limited by the date range.';
    el('def-overdue').textContent = `Open tasks with a due date before ${formatShortDate(DEMO_TODAY)} (the fixed demo date). Not limited by the date range.`;
}


function niceStep(value) {
    const magnitude = 10 ** Math.floor(Math.log10(value));
    const residual = value / magnitude;
    const nice = [1, 2, 5, 10].find((candidate) => residual <= candidate);

    return nice * magnitude;
}


function buildChartSvg(buckets) {
    const width = 900;
    const height = 190;
    const margin = { left: 40, right: 40, top: 8, bottom: 28 };
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    const taskMax = Math.max(1, ...buckets.map((bucket) => bucket.completedTasks));
    const hourMax = Math.max(1, ...buckets.map((bucket) => bucket.loggedHours));
    const taskStep = niceStep(taskMax / 4);
    const taskYMax = taskStep * 4;
    const hourYMax = niceStep(hourMax / 4) * 4;

    const xAt = (index) => margin.left + (index / (buckets.length - 1)) * plotWidth;
    const yAt = (value, max) => margin.top + plotHeight - (value / max) * plotHeight;

    const grid = [0, 1, 2, 3, 4].map((tick) => {
        const y = yAt(tick * taskStep, taskYMax);
        const hourLabel = Math.round((tick / 4) * hourYMax);

        return `<line class="tf-report-chart__grid" x1="${margin.left}" x2="${width - margin.right}" y1="${y}" y2="${y}" />`
            + `<text class="tf-report-chart__tick" x="${margin.left - 8}" y="${y + 4}" text-anchor="end">${tick * taskStep}</text>`
            + `<text class="tf-report-chart__tick" x="${width - margin.right - 4}" y="${y + 4}" text-anchor="end">${hourLabel}</text>`;
    }).join('');

    const labelEvery = Math.ceil(buckets.length / 11);
    const labels = buckets.map((bucket, index) => {
        if (index % labelEvery !== 0) {
            return '';
        }

        return `<text class="tf-report-chart__tick" x="${xAt(index)}" y="${height - 8}" text-anchor="middle">${formatShortDate(bucket.start)}</text>`;
    }).join('');

    const series = (key, className, unit, max) => {
        const points = buckets.map((bucket, index) => `${xAt(index)},${yAt(bucket[key], max)}`).join(' ');
        const dots = buckets.map((bucket, index) => {
            return `<circle class="${className}-dot" cx="${xAt(index)}" cy="${yAt(bucket[key], max)}" r="4"><title>${formatShortDate(bucket.start)}: ${bucket[key]} ${unit}</title></circle>`;
        }).join('');

        return `<polyline class="${className}" points="${points}" fill="none" />${dots}`;
    };

    return `<svg preserveAspectRatio="none" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="tf-chart-title tf-chart-summary">`
        + grid + labels
        + series('loggedHours', 'tf-report-chart__line-hours', 'hours', hourYMax)
        + series('completedTasks', 'tf-report-chart__line-tasks', 'tasks completed', taskYMax)
        + '</svg>';
}


function renderChartTable(buckets) {
    const body = buckets.map((bucket) => {
        return `<tr><th scope="row">${formatRangeLabel(bucket.start, bucket.end)}</th>`
            + `<td>${bucket.completedTasks}</td><td>${bucket.loggedHours}</td></tr>`;
    }).join('');

    el('chart-table-body').innerHTML = body;
}


function showChartMessage(title, text) {
    el('chart-canvas').innerHTML = '';
    el('chart-message-title').textContent = title;
    el('chart-message-text').textContent = text;
    el('chart-message').hidden = false;
    el('chart-details').hidden = true;
    el('chart-summary').textContent = title;
}


function renderChart(screen, summary, filters) {
    if (screen !== 'populated') {
        showChartMessage('No trend to show', 'There is no task or time data for the selected filters.');
        return;
    }

    if (!canShowTrend(filters.days)) {
        showChartMessage('Insufficient comparison period', 'Choose at least 7 days to see a trend. A single day has nothing to compare.');
        return;
    }

    const buckets = buildTrend({
        tasks: workspaceData.tasks,
        entries: workspaceData.entries,
        filters,
        days: filters.days
    });

    el('chart-message').hidden = true;
    el('chart-details').hidden = false;
    el('chart-canvas').innerHTML = buildChartSvg(buckets);
    el('chart-summary').textContent = `Line chart of tasks completed and hours logged per period, ${formatRangeLabel(filters.from, filters.to)}. ${summary.completedCount} of ${summary.dueCount} tasks due were completed and ${formatHours(summary.loggedSeconds)} were logged. Full values are in the data table below.`;
    renderChartTable(buckets);
}


function renderInsights(screen, summary, filters) {
    const list = el('insights');

    list.innerHTML = '';

    if (screen !== 'populated') {
        el('insights-empty').hidden = false;
        return;
    }

    el('insights-empty').hidden = true;

    buildInsights({ summary, filters, projects: workspaceData.projects }).forEach((insight) => {
        const item = document.createElement('li');
        const title = document.createElement('strong');
        const detail = document.createElement('span');

        item.className = 'tf-report-insight';
        title.textContent = insight.title;
        detail.textContent = insight.detail;
        item.append(title, detail);
        list.append(item);
    });
}


function renderEmptyPanel(screen) {
    const panel = el('empty-panel');
    const isNoData = screen === 'nodata';

    panel.hidden = screen === 'populated';
    el('categories-grid').classList.toggle('tf-report-categories__grid--with-panel', screen !== 'populated');
    el('empty-text').textContent = isNoData
        ? 'This workspace has no tasks or time entries yet. Create a task to start building reports.'
        : 'Try selecting a different date range or project.';
    el('empty-action').textContent = isNoData ? 'Open Tasks' : 'Clear Filters';
    el('empty-action').dataset.mode = isNoData ? 'tasks' : 'clear';
}


function updateCategoryLinks(filters) {
    document.querySelectorAll('[data-tf-category]').forEach((link) => {
        const url = new URL(link.getAttribute('href'), window.location.href);

        url.searchParams.set('range', state.rangeKey);
        url.searchParams.set('project', filters.projectId);
        link.href = url.href;
    });
}


function renderStatus(screen, filters) {
    const rangeText = formatRangeLabel(filters.from, filters.to);
    const messages = {
        nodata: 'This workspace has no data yet.',
        'filtered-empty': `No data for ${filters.label} (${rangeText}) in ${getProjectName(filters.projectId)}.`,
        populated: `Showing ${filters.label} (${rangeText}) for ${getProjectName(filters.projectId)}. ${isApiMode() ? 'UTC dates.' : 'Demo data, UTC dates.'}`
    };

    el('status').textContent = messages[screen];
}


function render() {
    const filters = getFilters();
    const summary = computeSummary({
        tasks: workspaceData.tasks,
        projects: workspaceData.projects,
        entries: workspaceData.entries,
        filters,
        todayIso: DEMO_TODAY
    });
    const screen = resolveScreen(summary);

    root.dataset.state = screen;
    root.setAttribute('aria-busy', 'false');
    renderKpis(summary, filters);
    renderChart(screen, summary, filters);
    renderInsights(screen, summary, filters);
    renderEmptyPanel(screen);
    updateCategoryLinks(filters);
    renderStatus(screen, filters);
    updateExportButton(screen);
}


function updateExportButton(screen) {
    const button = el('export');
    const disabled = screen !== 'populated';

    button.disabled = disabled;
    button.title = disabled ? 'Export is available when the report has data.' : 'Download the visible summary as demo CSV';
}


function exportSummary() {
    const filters = getFilters();
    const summary = computeSummary({
        tasks: workspaceData.tasks,
        projects: workspaceData.projects,
        entries: workspaceData.entries,
        filters,
        todayIso: DEMO_TODAY
    });

    const csv = buildSummaryCsv({
        summary,
        filters,
        rangeLabel: filters.label,
        projectName: getProjectName(filters.projectId)
    });

    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');

    link.href = url;
    link.download = `taskflow-demo-report-summary-${filters.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(isApiMode() ? 'CSV downloaded.' : 'Demo CSV downloaded. It contains mock data only.');
}


function resetFilters() {
    state.rangeKey = 'thisMonth';
    state.projectId = 'all';
    el('range-select').value = state.rangeKey;
    el('project-select').value = state.projectId;
    render();
    showToast('Filters cleared.');
}


async function handleRouteClick(event) {
    const link = event.target.closest('[data-tf-route]');

    if (!link) {
        return;
    }

    event.preventDefault();

    try {
        const response = await fetch(link.href, { method: 'HEAD' });

        if (response.ok) {
            window.location.href = link.href;
            return;
        }
    } catch (error) {
        // Page is not reachable in this build; fall through to the message.
    }

    showToast(`${link.dataset.tfRouteLabel || 'That page'} is owned by another team and is not part of this build yet.`);
}


function handleEmptyAction(event) {
    if (event.currentTarget.dataset.mode === 'clear') {
        resetFilters();
        return;
    }

    showToast('Tasks page is owned by Alaa and is not part of this build yet.');
}


function handleInfoClick(event) {
    const button = event.target.closest('[data-tf-info]');

    if (!button) {
        return;
    }

    const definition = document.getElementById(button.getAttribute('aria-controls'));
    const willOpen = definition.hidden;

    definition.hidden = !willOpen;
    button.setAttribute('aria-expanded', String(willOpen));
}


function handleDemoMessage(event) {
    const trigger = event.target.closest('[data-tf-demo-message]');

    if (!trigger) {
        return;
    }

    event.preventDefault();
    showToast(trigger.dataset.tfDemoMessage);
}


function fillSelects() {
    const rangeSelect = el('range-select');
    const projectSelect = el('project-select');

    rangeSelect.innerHTML = RANGE_OPTIONS
        .map((option) => `<option value="${esc(option.key)}">${esc(option.label)}</option>`)
        .join('');
    rangeSelect.value = state.rangeKey;

    const projectOptions = workspaceData.projects
        .map((project) => `<option value="${esc(project.id)}">${esc(project.name)}</option>`)
        .join('');

    projectSelect.innerHTML = `<option value="all">All Projects</option>${projectOptions}`;
}


function bindEvents() {
    el('range-select').addEventListener('change', (event) => {
        state.rangeKey = event.target.value;
        render();
    });

    el('project-select').addEventListener('change', (event) => {
        state.projectId = event.target.value;
        render();
    });

    el('export').addEventListener('click', exportSummary);
    el('empty-action').addEventListener('click', handleEmptyAction);
    document.addEventListener('click', handleRouteClick);
    document.addEventListener('click', handleInfoClick);
    document.addEventListener('click', handleDemoMessage);
    document.addEventListener('submit', handleDemoMessage);
}


function init() {
    fillSelects();
    bindEvents();

    if (forcedState === 'loading') {
        root.dataset.state = 'loading';
        return;
    }

    root.dataset.state = 'loading';
    root.setAttribute('aria-busy', 'true');
    window.setTimeout(render, LOADING_DELAY_MS);
}


init();
