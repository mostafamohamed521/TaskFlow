/*
 * Rendering helpers for the Time Entries page.
 * This module only builds DOM from data it is given; it does not read
 * storage and does not decide what the data is.
 */

import {
    formatDateKeyLong,
    formatDateKeyShort,
    formatDurationShort,
    formatTimeRange,
    getDateKey
} from '../../modules/dates/ahd-date-utils.js';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const SKELETON_ROW_COUNT = 4;
const TABLE_COLUMN_COUNT = 7;

const STATE_COPY = {
    'empty-all': {
        heading: 'No time entries yet',
        text: 'Track time with the timer or add an entry manually and it will appear here.'
    },
    'empty-filtered': {
        heading: 'No entries match these filters',
        text: 'Try a wider date range, another project or task, or clear the filters.'
    }
};


/* ---------- Small DOM helpers ---------- */

export function createElement(tagName, className = '', text = '') {
    const element = document.createElement(tagName);

    if (className) {
        element.className = className;
    }

    if (text) {
        element.textContent = text;
    }

    return element;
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


export function populateSelect(select, options, selectedValue = '') {
    select.replaceChildren();

    options.forEach((option) => {
        select.add(new Option(option.label, option.value));
    });

    select.value = selectedValue;
}


export function populateGroupedTaskSelect(select, taskOptions) {
    const projects = new Map();

    select.replaceChildren();
    select.add(new Option('Select a project and task', ''));

    taskOptions.forEach((task) => {
        if (!projects.has(task.projectId)) {
            projects.set(task.projectId, { label: task.projectName, tasks: [] });
        }

        projects.get(task.projectId).tasks.push(task);
    });

    projects.forEach((project) => {
        const group = document.createElement('optgroup');

        group.label = project.label;
        project.tasks.forEach((task) => group.appendChild(new Option(task.taskTitle, task.taskId)));
        select.appendChild(group);
    });
}


/* ---------- Table rows ---------- */

function createCell(text, className = '') {
    return createElement('td', className, text);
}


function createTaskCell(details, showMemberName) {
    const cell = createElement('td', '', details.taskTitle);

    if (showMemberName) {
        cell.appendChild(createElement('span', 'tf-time-entries-cell-sub', details.memberName));
    }

    return cell;
}


function createBillableCell(isBillable) {
    const cell = document.createElement('td');
    const pillClass = isBillable ? 'tf-time-entries-pill' : 'tf-time-entries-pill tf-time-entries-pill--no';

    cell.appendChild(createElement('span', pillClass, isBillable ? 'Yes' : 'No'));

    return cell;
}


function createActionsCell(entry, details, dateKey) {
    const cell = createElement('td', 'tf-time-entries-cell-actions');
    const button = createElement('button', 'tf-time-entries-kebab');

    button.type = 'button';
    button.dataset.entryId = entry.id;
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', `Actions for ${details.taskTitle} on ${formatDateKeyShort(dateKey)}`);
    button.appendChild(createIcon('tf-icon-more'));
    cell.appendChild(button);

    return cell;
}


function createEntryRow(entry, viewModel) {
    const details = viewModel.describeEntry(entry);
    const dateKey = getDateKey(entry.startedAt);
    const row = createElement('tr', 'tf-time-entries-row');
    const showMemberName = entry.userId !== viewModel.currentUserId;

    row.dataset.entryId = entry.id;
    row.append(
        createCell(formatDateKeyShort(dateKey)),
        createTaskCell(details, showMemberName),
        createCell(details.projectName),
        createCell(formatTimeRange(entry.startedAt, entry.endedAt)),
        createCell(formatDurationShort(entry.durationSeconds)),
        createBillableCell(entry.isBillable),
        createActionsCell(entry, details, dateKey)
    );

    return row;
}


function createGroupRow(group, isCollapsed) {
    const row = createElement('tr', 'tf-time-entries-group-row');
    const heading = createElement('th');
    const toggle = createElement('button', 'tf-time-entries-group-toggle');

    heading.scope = 'row';
    heading.colSpan = TABLE_COLUMN_COUNT - 1;

    toggle.type = 'button';
    toggle.dataset.dateKey = group.dateKey;
    toggle.setAttribute('aria-expanded', String(!isCollapsed));
    toggle.append(createIcon('tf-icon-chevron-down'), formatDateKeyLong(group.dateKey));
    heading.appendChild(toggle);

    row.append(heading, createCell(formatDurationShort(group.totalSeconds)));

    return row;
}


export function renderTable(elements, viewModel) {
    const fragment = document.createDocumentFragment();

    viewModel.groups.forEach((group) => {
        const isCollapsed = viewModel.collapsedDays.has(group.dateKey);

        fragment.appendChild(createGroupRow(group, isCollapsed));

        if (!isCollapsed) {
            group.entries.forEach((entry) => fragment.appendChild(createEntryRow(entry, viewModel)));
        }
    });

    elements.tableBody.replaceChildren(fragment);
    elements.totalDuration.textContent = formatDurationShort(viewModel.totals.totalSeconds);
    elements.billableDuration.textContent = formatDurationShort(viewModel.totals.billableSeconds);
    elements.tableRegion.setAttribute('aria-busy', 'false');
}


/* ---------- Loading and empty states ---------- */

export function renderLoading(elements) {
    const fragment = document.createDocumentFragment();

    for (let rowIndex = 0; rowIndex < SKELETON_ROW_COUNT; rowIndex += 1) {
        const row = document.createElement('tr');

        for (let columnIndex = 0; columnIndex < TABLE_COLUMN_COUNT; columnIndex += 1) {
            const cell = document.createElement('td');

            cell.appendChild(createElement('span', 'tf-time-entries-skeleton'));
            row.appendChild(cell);
        }

        fragment.appendChild(row);
    }

    elements.tableBody.replaceChildren(fragment);
    elements.totalDuration.textContent = '--';
    elements.billableDuration.textContent = '--';
    elements.tableRegion.hidden = false;
    elements.tableRegion.setAttribute('aria-busy', 'true');
    elements.statePanel.hidden = true;
    elements.summary.textContent = 'Loading time entries...';
}


export function renderStatePanel(elements, stateKey) {
    const copy = STATE_COPY[stateKey];

    if (!copy) {
        elements.statePanel.hidden = true;
        elements.tableRegion.hidden = false;

        return;
    }

    elements.stateHeading.textContent = copy.heading;
    elements.stateText.textContent = copy.text;
    elements.stateAdd.hidden = stateKey !== 'empty-all';
    elements.stateTimerLink.hidden = stateKey !== 'empty-all';
    elements.stateClear.hidden = stateKey !== 'empty-filtered';
    elements.statePanel.hidden = false;
    elements.tableRegion.hidden = true;
}


/* ---------- Toolbar feedback ---------- */

export function renderSortIndicators(elements, sort) {
    elements.sortButtons.forEach((button) => {
        const header = button.closest('th');
        const isActive = button.dataset.sortKey === sort.key;
        const ariaSort = sort.direction === 'asc' ? 'ascending' : 'descending';

        header.setAttribute('aria-sort', isActive ? ariaSort : 'none');
    });
}


export function renderSummary(elements, { shownCount, totalCount, filterLabels }) {
    const countText = `Showing ${shownCount} of ${totalCount} ${totalCount === 1 ? 'entry' : 'entries'}`;
    const filterText = filterLabels.length > 0 ? `Filters: ${filterLabels.join(' · ')}` : 'No filters applied';

    elements.summary.textContent = `${countText}. ${filterText}.`;
    elements.clearFiltersButton.hidden = filterLabels.length === 0;
}
