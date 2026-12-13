/*
 * Rendering helpers for the Timesheets page.
 * Builds DOM from a prepared timesheet; it does not read storage.
 */

import {
    formatDateKeyShort,
    formatDurationShort,
    formatMonthDay,
    formatTimeRange,
    formatWeekdayShort,
    getDateKey
} from '../../modules/dates/ahd-date-utils.js';

import { getCellKind } from '../../modules/time-tracking/timesheet-metrics.js';

import { createElement } from './time-entries-view.js';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const COLUMN_COUNT = 9;


function formatMinutes(totalMinutes) {
    return formatDurationShort(totalMinutes * 60);
}


function createIcon(iconId) {
    const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
    const use = document.createElementNS(SVG_NAMESPACE, 'use');

    svg.setAttribute('class', 'tf-time-icon');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#${iconId}`);
    svg.appendChild(use);

    return svg;
}


function createVisuallyHidden(text) {
    return createElement('span', 'tf-time-visually-hidden', text);
}


/* ---------- Header and footer ---------- */

export function renderHeader(elements, sheet, todayKey) {
    const row = document.createElement('tr');
    const projectHeader = createElement('th', 'tf-time-sheet-head-label', 'Project / Task');

    projectHeader.scope = 'col';
    row.appendChild(projectHeader);

    sheet.dayKeys.forEach((dayKey) => {
        const header = createElement('th', 'tf-time-sheet-head-day');

        header.scope = 'col';
        header.append(
            createElement('span', 'tf-time-sheet-head-weekday', formatWeekdayShort(dayKey)),
            createElement('span', 'tf-time-sheet-head-date', formatMonthDay(dayKey))
        );

        if (dayKey === todayKey) {
            header.classList.add('tf-time-sheet-head-day--today');
            header.setAttribute('aria-current', 'date');
            header.appendChild(createVisuallyHidden(' (today)'));
        }

        row.appendChild(header);
    });

    const totalHeader = createElement('th', 'tf-time-sheet-head-total', 'Total');

    totalHeader.scope = 'col';
    row.appendChild(totalHeader);

    elements.tableHead.replaceChildren(row);
}


function createTotalRow(sheet) {
    const row = createElement('tr', 'tf-time-sheet-total-row');
    const label = createElement('th', '', 'Total');

    label.scope = 'row';
    row.appendChild(label);

    sheet.dayMinutes.forEach((minutes) => {
        row.appendChild(createElement('td', '', formatMinutes(minutes)));
    });

    row.appendChild(createElement('td', 'tf-time-sheet-grand-total', formatMinutes(sheet.totalMinutes)));

    return row;
}


function createBillableRow(sheet) {
    const row = createElement('tr', 'tf-time-sheet-billable-row');
    const cell = createElement('td');
    const summary = createElement('p', 'tf-time-sheet-billable-summary');

    cell.colSpan = COLUMN_COUNT;
    summary.append(
        createElement('strong', '', `Billable: ${formatMinutes(sheet.billableMinutes)}`),
        createElement('span', 'tf-time-sheet-divider', '|'),
        createElement('span', '', `Non-billable: ${formatMinutes(sheet.nonBillableMinutes)}`)
    );
    cell.appendChild(summary);
    row.appendChild(cell);

    return row;
}


export function renderFooter(elements, sheet) {
    elements.tableFoot.replaceChildren(createTotalRow(sheet), createBillableRow(sheet));
}


/* ---------- Body ---------- */

function createProjectRow(project, isCollapsed) {
    const row = createElement('tr', 'tf-time-sheet-group-row');
    const heading = createElement('th');
    const toggle = createElement('button', 'tf-time-sheet-toggle');

    heading.scope = 'row';
    heading.colSpan = COLUMN_COUNT - 1;

    toggle.type = 'button';
    toggle.dataset.projectId = project.projectId;
    toggle.setAttribute('aria-expanded', String(!isCollapsed));
    toggle.append(createIcon('tf-icon-chevron-down'), project.name);
    heading.appendChild(toggle);

    row.append(heading, createElement('td', 'tf-time-sheet-group-total', formatMinutes(project.totalMinutes)));

    return row;
}


function createDayCell(task, dayIndex) {
    const kind = getCellKind(task, dayIndex);
    const cell = createElement('td', `tf-time-sheet-cell tf-time-sheet-cell--${kind}`);

    if (kind === 'empty') {
        cell.append('-', createVisuallyHidden('No time recorded'));

        return cell;
    }

    cell.append(formatMinutes(task.dayMinutes[dayIndex]));

    if (kind !== 'billable') {
        const label = kind === 'mixed' ? 'includes non-billable' : 'non-billable';
        const badge = createElement('span', 'tf-time-sheet-badge', kind === 'mixed' ? 'NB+' : 'NB');

        badge.setAttribute('aria-hidden', 'true');
        cell.append(badge, createVisuallyHidden(` (${label})`));
    }

    return cell;
}


function createTaskRow(project, task, isExpanded, detailsId) {
    const row = createElement('tr', 'tf-time-sheet-task-row');
    const heading = createElement('th', 'tf-time-sheet-task-name');
    const toggle = createElement('button', 'tf-time-sheet-task-toggle');

    heading.scope = 'row';

    toggle.type = 'button';
    toggle.dataset.taskKey = `${project.projectId}|${task.taskId}`;
    toggle.setAttribute('aria-expanded', String(isExpanded));
    toggle.setAttribute('aria-controls', detailsId);
    toggle.setAttribute('aria-label', `${task.title}, ${project.name}. Show time entries`);
    toggle.append(createIcon('tf-icon-chevron-down'), task.title);
    heading.appendChild(toggle);

    row.appendChild(heading);
    task.dayMinutes.forEach((unused, dayIndex) => row.appendChild(createDayCell(task, dayIndex)));
    row.appendChild(createElement('td', 'tf-time-sheet-row-total', formatMinutes(task.totalMinutes)));

    return row;
}


function createEntryLine(entry) {
    const item = createElement('li', 'tf-time-sheet-entry');
    const pillClass = entry.isBillable ? 'tf-time-sheet-pill' : 'tf-time-sheet-pill tf-time-sheet-pill--no';

    item.append(
        createElement('span', 'tf-time-sheet-entry-date', formatDateKeyShort(getDateKey(entry.startedAt))),
        createElement('span', '', formatTimeRange(entry.startedAt, entry.endedAt)),
        createElement('span', '', formatDurationShort(Math.floor(entry.durationSeconds / 60) * 60)),
        createElement('span', pillClass, entry.isBillable ? 'Billable' : 'Non-billable'),
        createElement('span', 'tf-time-sheet-entry-note', entry.note || 'No note')
    );

    return item;
}


function createDetailsRow(task, detailsId, entriesLink) {
    const row = createElement('tr', 'tf-time-sheet-detail-row');
    const cell = createElement('td');
    const list = createElement('ul', 'tf-time-sheet-entry-list');
    const link = createElement('a', 'tf-time-sheet-entry-link', 'Edit these entries in Time Entries');

    row.id = detailsId;
    cell.colSpan = COLUMN_COUNT;

    task.entries.forEach((entry) => list.appendChild(createEntryLine(entry)));

    link.href = entriesLink;
    cell.append(list, link);
    row.appendChild(cell);

    return row;
}


export function renderBody(elements, viewModel) {
    const fragment = document.createDocumentFragment();

    viewModel.sheet.projects.forEach((project) => {
        const isCollapsed = viewModel.collapsedProjects.has(project.projectId);

        fragment.appendChild(createProjectRow(project, isCollapsed));

        if (isCollapsed) {
            return;
        }

        project.tasks.forEach((task) => {
            const taskKey = `${project.projectId}|${task.taskId}`;
            const isExpanded = viewModel.expandedTasks.has(taskKey);
            const detailsId = `sheet-details-${project.projectId}-${task.taskId}`;

            fragment.appendChild(createTaskRow(project, task, isExpanded, detailsId));

            if (isExpanded) {
                fragment.appendChild(createDetailsRow(task, detailsId, viewModel.buildEntriesLink(task)));
            }
        });
    });

    elements.tableBody.replaceChildren(fragment);
}


/* ---------- Empty states ---------- */

const STATE_COPY = {
    'empty-week': {
        heading: 'No time entries this week',
        text: 'Nothing was recorded between these dates. Use the timer or add an entry manually in Time Entries.'
    },
    'empty-filtered': {
        heading: 'No entries match these filters',
        text: 'This week has no time for the selected member and project. Choose All Members or All Projects.'
    }
};


export function renderStatePanel(elements, stateKey) {
    const copy = STATE_COPY[stateKey];

    if (!copy) {
        elements.statePanel.hidden = true;
        elements.tableRegion.hidden = false;

        return;
    }

    elements.stateHeading.textContent = copy.heading;
    elements.stateText.textContent = copy.text;
    elements.stateClear.hidden = stateKey !== 'empty-filtered';
    elements.stateTimerLink.hidden = stateKey !== 'empty-week';
    elements.statePanel.hidden = false;
    elements.tableRegion.hidden = true;
}
