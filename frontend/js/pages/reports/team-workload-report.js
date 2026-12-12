/*
 * Team Workload Report page controller.
 * Wires mock data -> metrics -> DOM. Demo only: no backend, no real permissions.
 */
import { dateRanges, DEMO_TODAY } from '../../services/mock/workspace-projects.js';
import { getTimeContext } from '../../modules/time-tracking/time-context.js';
import { listTimeEntries } from '../../services/mock/mock-time-entries-service.js';
import { getMembers, getProjects, getTasks } from '../../services/mock/mock-planning-seed.js';
import { scenarios, applyScenario } from '../../services/mock/report-scenarios.js';
import {
    CLASS_ORDER,
    CLASS_LABELS,
    classifyTask,
    buildMemberRows,
    summarizeRows,
    findOverloadedMembers,
    getMaxBarTotal,
    buildBarSegments
} from '../../modules/reports/entry-workload-metrics.js';
import { formatRange, formatDate, formatHours, formatMinutesAsHours } from '../../modules/dates/date-utils.js';


const context = getTimeContext();
const currentUserId = context?.memberId;
const projects = context ? getProjects(context.workspaceId) : [];
const members = context ? getMembers(context.workspaceId).filter(member=>context.canViewTeam||member.id===currentUserId) : [];
const state = {
    scenarioId: 'balanced',
    memberId: 'all',
    projectId: 'all',
    rangeId: dateRanges[0].id,
    mode: 'count',
    selectedMemberId: null
};

let toastTimer = null;


function byId(id) {
    return document.getElementById(id);
}


function createElement(tag, options = {}, children = []) {
    const element = document.createElement(tag);

    if (options.className) {
        element.className = options.className;
    }

    if (options.text !== undefined) {
        element.textContent = options.text;
    }

    Object.entries(options.attrs || {}).forEach(([name, value]) => {
        element.setAttribute(name, value);
    });

    children.forEach((child) => element.append(child));

    return element;
}


/* ---------- Data ---------- */

function getScenarioData() {
    const tasks = taskRecords.map((task, index) => ({
        ...task,
        status: task.completedAt ? 'done' : index % 2 ? 'in_progress' : 'todo',
        assigneeIds: [members[index % members.length].id],
        estimatedMinutes: task.estimateMinutes
    }));

    return applyScenario(state.scenarioId, {
        members,
        tasks: context ? getTasks(context.workspaceId) : [],
        entries: context?.workspaceId ? listTimeEntries({workspaceId:context.workspaceId,memberId:context.canViewTeam?undefined:currentUserId}) : [],
        currentUserId
    });
}


function getFilters() {
    return {
        memberId: state.memberId,
        projectId: state.projectId,
        range: dateRanges.find((range) => range.id === state.rangeId)
    };
}


/* ---------- Feedback ---------- */

function showToast(message) {
    const toast = byId('tf-report-toast');

    toast.textContent = message;
    toast.hidden = false;

    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
        toast.hidden = true;
    }, 4000);
}


function showNotice(message) {
    const notice = byId('tf-report-notice');

    notice.textContent = message;
    notice.hidden = !message;
}


/* ---------- Filters ---------- */

function fillSelect(select, options, selectedValue) {
    select.replaceChildren(...options.map((option) => {
        return createElement('option', { text: option.label, attrs: { value: option.value } });
    }));

    select.value = selectedValue;
}


function renderFilters(scenarioData) {
    const memberOptions = [{ value: 'all', label: 'All Members' }].concat(
        scenarioData.members.map((member) => ({ value: member.id, label: member.name }))
    );

    if (!memberOptions.some((option) => option.value === state.memberId)) {
        state.memberId = 'all';
    }

    fillSelect(byId('tf-report-member'), memberOptions, state.memberId);
    byId('tf-report-member').disabled = scenarioData.viewerOnly;

    fillSelect(
        byId('tf-report-project'),
        [{ value: 'all', label: 'All Projects' }].concat(
            projects.map((project) => ({ value: project.id, label: project.name }))
        ),
        state.projectId
    );

    fillSelect(
        byId('tf-report-range'),
        dateRanges.map((range) => ({ value: range.id, label: formatRange(range.from,range.to) })),
        state.rangeId
    );

    fillSelect(
        byId('tf-report-scenario'),
        scenarios.map((scenario) => ({ value: scenario.id, label: scenario.label })),
        state.scenarioId
    );
}


/* ---------- Summary and legend ---------- */

function renderSummary(summary) {
    byId('tf-report-total-members').textContent = String(summary.memberCount);
    byId('tf-report-total-tasks').textContent = String(summary.assignedTasks);
    byId('tf-report-total-due-soon').textContent = String(summary.dueSoon);
    byId('tf-report-total-logged').textContent = formatHours(summary.loggedSeconds);
}


function renderModeButtons(summary) {
    const hoursButton = byId('tf-report-mode-hours');

    if (!summary.hasEstimates && state.mode === 'hours') {
        state.mode = 'count';
    }

    hoursButton.disabled = !summary.hasEstimates;
    hoursButton.title = summary.hasEstimates ? '' : 'Hours view needs task estimates, and none exist for this selection.';

    byId('tf-report-mode-count').setAttribute('aria-pressed', String(state.mode === 'count'));
    hoursButton.setAttribute('aria-pressed', String(state.mode === 'hours'));

    byId('tf-report-distribution-heading').textContent = 'Workload Distribution';

    byId('tf-report-bar-definition').textContent = state.mode === 'hours'
        ? 'Segment length is estimated hours per status, scaled to the largest member total.'
        : 'Segment length is assigned task count per status, scaled to the largest member total.';
}


/* ---------- Table ---------- */

function buildBar(row, workloadStatus) {
    const bar = createElement('div', { className: 'tf-report-bar', attrs: { 'aria-hidden': 'true' } });
    const completed = state.mode === 'hours' ? row.buckets.completed.minutes : row.completed;
    const total = state.mode === 'hours' ? row.estimatedMinutes : row.assigned;
    const percent = total ? Math.round(completed / total * 100) : 0;
    const fill = createElement('span', {
        className: `tf-report-bar__fill tf-report-bar__fill--${workloadStatus}`,
        attrs: { title: `${percent}% complete` }
    });

    fill.style.width = `${percent}%`;
    bar.append(fill);

    return bar;
}


function describeRow(row, mode) {
    return CLASS_ORDER.map((key) => {
        const bucket = row.buckets[key];
        const amount = mode === 'hours' ? formatMinutesAsHours(bucket.minutes) : `${bucket.count} tasks`;

        return `${CLASS_LABELS[key]} ${amount}`;
    }).join(', ');
}


function buildMemberCell(row, canOpenDetails) {
    const identity = [
        createElement('span', { className: 'tf-report-avatar', text: row.member.initials, attrs: { 'aria-hidden': 'true' } }),
        createElement('span', {}, [
            createElement('strong', { text: row.member.name })
        ])
    ];

    if (!canOpenDetails) {
        return createElement('div', { className: 'tf-report-member' }, identity);
    }

    const button = createElement('button', {
        className: 'tf-report-member',
        attrs: {
            type: 'button',
            'data-member-id': row.member.id,
            'aria-expanded': String(state.selectedMemberId === row.member.id),
            'aria-controls': 'tf-report-detail'
        }
    }, identity);

    return button;
}


function buildRow(row, canOpenDetails, workloadStatus) {
    const tableRow = createElement('tr', { className: `tf-report-row tf-report-row--${workloadStatus}` });
    const detailButton = createElement('button', {
        className: 'tf-report-row-toggle',
        attrs: {
            type: 'button',
            'data-member-id': row.member.id,
            'aria-label': `View tasks for ${row.member.name}`,
            'aria-expanded': String(state.selectedMemberId === row.member.id),
            'aria-controls': 'tf-report-detail'
        }
    }, [createIcon('chevron')]);
    const completionPercent = state.mode === 'hours'
        ? (row.estimatedMinutes ? Math.round(row.buckets.completed.minutes / row.estimatedMinutes * 100) : 0)
        : (row.assigned ? Math.round(row.completed / row.assigned * 100) : 0);

    tableRow.append(
        createElement('td', {}, [buildMemberCell(row, canOpenDetails)]),
        createElement('td', { text: row.member.title }),
        createElement('td', { text: String(row.assigned) }),
        createElement('td', { text: String(row.completed) }),
        createElement('td', {
            className: row.dueSoon ? 'tf-report-cell--due-soon' : '',
            text: String(row.dueSoon)
        }),
        createElement('td', {}, [
            createElement('div', { className: 'tf-report-bar-cell' }, [
                buildBar(row, workloadStatus),
                createElement('span', { className: 'tf-report-bar-cell__label', text: `${completionPercent}%` }),
                createElement('span', { className: 'tf-report-sr-only', text: describeRow(row, state.mode) })
            ]),
        ]),
        createElement('td', { className: 'tf-report-row-toggle-cell' }, [detailButton])
    );

    return tableRow;
}


function renderTable(rows) {
    const overloadedIds = new Set(findOverloadedMembers(rows).map((row) => row.member.id));

    byId('tf-report-rows').replaceChildren(
        ...rows.map((row) => {
            const workloadStatus = overloadedIds.has(row.member.id)
                ? 'overloaded'
                : row.dueSoon > 0 ? 'at-risk' : 'on-track';

            return buildRow(row, true, workloadStatus);
        })
    );

    byId('tf-report-caption').textContent = `Assigned, completed and due soon tasks by team member role for ${rows.length} member(s).`;
}


function renderProjectWorkload(rows) {
    const grouped = projects.map((project) => ({
        project,
        tasks: [],
        buckets: Object.fromEntries(CLASS_ORDER.map((key) => [key, 0]))
    }));
    const byProjectId = new Map(grouped.map((item) => [item.project.id, item]));

    rows.forEach((row) => row.tasks.forEach((task) => {
        const group = byProjectId.get(task.projectId);

        if (group) {
            group.tasks.push(task);
            group.buckets[classifyTask(task, DEMO_TODAY)] += 1;
        }
    }));

    const visible = grouped.filter((group) => group.tasks.length);
    const maxTasks = Math.max(0, ...visible.map((group) => group.tasks.length));
    const list = visible.map((group) => {
        const item = createElement('li', { className: 'tf-report-project-row' });
        const track = createElement('div', { className: 'tf-report-project-bar', attrs: { 'aria-hidden': 'true' } });
        const fill = createElement('div', { className: 'tf-report-project-bar__fill' });

        CLASS_ORDER.forEach((key) => {
            const count = group.buckets[key];

            if (count) {
                const segment = createElement('span', {
                    className: `tf-report-project-bar__segment--${key}`,
                    attrs: { title: `${CLASS_LABELS[key]}: ${count}` }
                });

                segment.style.width = `${count / group.tasks.length * 100}%`;
                fill.append(segment);
            }
        });

        fill.style.width = `${maxTasks ? group.tasks.length / maxTasks * 100 : 0}%`;
        track.append(fill);
        item.append(
            createElement('strong', { text: group.project.name }),
            track,
            createElement('span', { className: 'tf-report-project-count', text: `${group.tasks.length} tasks` })
        );

        return item;
    });

    byId('tf-report-project-rows').replaceChildren(...list);

    const overloaded = findOverloadedMembers(rows);
    const balance = byId('tf-report-balance');

    balance.classList.toggle('is-risk', overloaded.length > 0);
    if (!rows.some((row) => row.assigned > 0)) {
        byId('tf-report-balance-title').textContent = 'No workload data';
        byId('tf-report-balance-text').textContent = 'There are no assigned tasks in the current selection.';
    } else if (overloaded.length) {
        byId('tf-report-balance-title').textContent = 'Workload needs attention';
        byId('tf-report-balance-text').textContent = `${overloaded.map((row) => row.member.name).join(', ')} ${overloaded.length === 1 ? 'has' : 'have'} more than 1.5 times the team average of assigned tasks.`;
    } else {
        byId('tf-report-balance-title').textContent = 'Balanced Workload';
        byId('tf-report-balance-text').textContent = 'Assigned tasks are distributed across the selected team.';
    }
}


/* ---------- Empty state ---------- */

function getEmptyContent(scenarioData) {
    if (scenarioData.members.length === 0) {
        return { title: 'No team members yet', text: 'Invite members from the Team page to see workload here.', action: 'Open Team page', href: '../team/index.html' };
    }

    return {
        title: 'No assigned tasks in this selection',
        text: 'Nothing is assigned to the selected members for this project and date range. Try a wider date range or all projects.',
        action: 'Show all November tasks'
    };
}


function renderEmptyState(isEmpty, scenarioData) {
    const empty = byId('tf-report-empty');

    byId('tf-report-table-region').hidden = isEmpty;
    empty.hidden = !isEmpty;

    if (!isEmpty) {
        return;
    }

    const content = getEmptyContent(scenarioData);

    byId('tf-report-empty-title').textContent = content.title;
    byId('tf-report-empty-text').textContent = content.text;
    byId('tf-report-empty-action').textContent = content.action;
    byId('tf-report-empty-action').dataset.href = content.href || '';
}


/* ---------- Insights ---------- */

const INSIGHT_ICONS = {
    ok: 'check-circle',
    warn: 'info',
    focus: 'calendar',
    tip: 'info',
    info: 'info'
};


function createIcon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');

    svg.setAttribute('class', 'tf-report-icon');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#tf-icon-${name}`);
    svg.append(use);

    return svg;
}


function buildFirstInsight(rows, summary) {
    const overloaded = findOverloadedMembers(rows);

    if (summary.assignedTasks === 0) {
        return { kind: 'info', title: 'No assignments', text: 'There is nothing to compare for this selection.' };
    }

    if (overloaded.length > 0) {
        const names = overloaded.map((row) => row.member.name).join(', ');

        return { kind: 'warn', title: 'Review distribution', text: `${names} has more than 1.5 times the team average of assigned tasks.` };
    }

    return { kind: 'ok', title: 'On Track', text: 'Team workload is balanced by assigned task count.' };
}


function buildInsights(rows, summary) {
    const verb = summary.dueSoon === 1 ? 'task is' : 'tasks are';

    return [
        buildFirstInsight(rows, summary),
        { kind: 'focus', title: 'Next Focus', text: `${summary.dueSoon} ${verb} due within the next 7 days.` },
        { kind: 'tip', title: 'Tip', text: 'Consider redistributing tasks if one member has far more assigned tasks than the rest.' }
    ];
}


function renderInsights(rows, summary) {
    byId('tf-report-insight-list').replaceChildren(...buildInsights(rows, summary).map((insight) => {
        return createElement('article', { className: `tf-report-insight tf-report-insight--${insight.kind}` }, [
            createElement('span', { className: 'tf-report-insight__icon' }, [createIcon(INSIGHT_ICONS[insight.kind])]),
            createElement('div', {}, [
                createElement('h3', { text: insight.title }),
                createElement('p', { text: insight.text })
            ])
        ]);
    }));
}


/* ---------- Member detail ---------- */

function renderDetail(rows) {
    const section = byId('tf-report-detail');
    const row = rows.find((item) => item.member.id === state.selectedMemberId);

    section.hidden = !row;

    if (!row) {
        state.selectedMemberId = null;

        return;
    }

    byId('tf-report-detail-title').textContent = `Assigned tasks for ${row.member.name}`;

    const projectNames = Object.fromEntries(projects.map((project) => [project.id, project.name]));

    byId('tf-report-detail-list').replaceChildren(...row.tasks.map((task) => {
        const status = CLASS_LABELS[classifyTask(task, DEMO_TODAY)];

        return createElement('li', {}, [
            createElement('span', { text: `${task.title} (${projectNames[task.projectId]})` }),
            createElement('span', { text: `Due ${formatDate(task.dueDate)} - ${status}` })
        ]);
    }));
}


/* ---------- Render ---------- */

function getNotice(scenarioData, summary) {
    if (scenarioData.viewerOnly) {
        return 'Limited permissions: viewers only see their own assignments. Team-level analytics are hidden. Real permissions require the backend.';
    }

    if (scenarioData.members.length === 1) {
        return 'Solo workspace: only one member, so there is nothing to compare yet.';
    }

    if (!summary.hasEstimates && summary.assignedTasks > 0) {
        return 'No task estimates exist for this selection, so Hours view is unavailable and estimated hours are not shown.';
    }

    return '';
}


function render() {
    const scenarioData = getScenarioData();
    const rows = buildMemberRows(scenarioData, getFilters(), DEMO_TODAY);
    const summary = summarizeRows(rows);

    renderFilters(scenarioData);
    renderSummary(summary);
    renderModeButtons(summary);
    renderEmptyState(summary.assignedTasks === 0, scenarioData);
    renderTable(rows);
    renderProjectWorkload(rows);
    renderDetail(rows);
    renderInsights(rows, summary);
    showNotice(getNotice(scenarioData, summary));
}


/* ---------- Events ---------- */

function handleFilterChange(event) {
    const keyByControl = {
        'tf-report-member': 'memberId',
        'tf-report-project': 'projectId',
        'tf-report-range': 'rangeId',
        'tf-report-scenario': 'scenarioId'
    };

    const key = keyByControl[event.target.id];

    if (!key) {
        return;
    }

    state[key] = event.target.value;
    state.selectedMemberId = null;
    render();

    const total = byId('tf-report-total-tasks').textContent;

    showToast(`Report updated: ${total} assigned task(s) shown.`);
}


function handleModeClick(event) {
    const button = event.target.closest('[data-mode]');

    if (!button || button.disabled) {
        return;
    }

    state.mode = button.dataset.mode;
    render();
}


function handleTableClick(event) {
    const button = event.target.closest('[data-member-id]');

    if (!button) {
        return;
    }

    state.selectedMemberId = state.selectedMemberId === button.dataset.memberId ? null : button.dataset.memberId;
    render();
}


function closeDetail() {
    const previousId = state.selectedMemberId;

    state.selectedMemberId = null;
    render();

    const trigger = document.querySelector(`[data-member-id="${previousId}"]`);

    if (trigger) {
        trigger.focus();
    }
}


function handleEmptyAction() {
    const href = byId('tf-report-empty-action').dataset.href;

    if (href) {
        window.location.href = href;

        return;
    }

    state.rangeId = 'november';
    state.projectId = 'all';
    state.memberId = 'all';
    render();
}


function handleExport() {
    const scenarioData = getScenarioData();
    const rows = buildMemberRows(scenarioData, getFilters(), DEMO_TODAY);
    const values = [
        ['Team Member', 'Role', 'Assigned Tasks', 'Completed', 'Due Soon', 'Estimated Minutes', 'Logged Hours'],
        ...rows.map((row) => [
            row.member.name,
            row.member.title,
            row.assigned,
            row.completed,
            row.dueSoon,
            row.estimatedMinutes,
            formatHours(row.loggedSeconds)
        ])
    ];
    const csv = values.map((line) => line.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = createElement('a', { attrs: { href: url, download: 'team-workload-report.csv' } });

    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Report exported as CSV.');
}


function handleDocumentKeydown(event) {
    if (event.key === 'Escape' && state.selectedMemberId) {
        closeDetail();
    }
}


function bindEvents() {
    byId('tf-report-filters').addEventListener('change', handleFilterChange);
    byId('tf-report-range').addEventListener('change', handleFilterChange);
    byId('tf-report-scenario').addEventListener('change', handleFilterChange);
    byId('tf-report-filters').addEventListener('submit', (event) => event.preventDefault());
    byId('tf-report-filters').addEventListener('click', handleModeClick);
    byId('tf-report-rows').addEventListener('click', handleTableClick);
    byId('tf-report-detail-close').addEventListener('click', closeDetail);
    byId('tf-report-empty-action').addEventListener('click', handleEmptyAction);
    byId('tf-report-export').addEventListener('click', handleExport);
    document.addEventListener('keydown', handleDocumentKeydown);

    document.querySelectorAll('[data-demo-message]').forEach((button) => {
        button.addEventListener('click', () => showToast(button.dataset.demoMessage));
    });
}


bindEvents();
render();
