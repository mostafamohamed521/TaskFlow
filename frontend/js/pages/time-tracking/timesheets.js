/*
 * Timesheets page controller.
 *
 * Timesheets are derived from the canonical time entries; this page keeps only
 * view settings (week, member, project, expanded rows) and never stores totals.
 */

import {
    DEMO_CURRENT_USER,
    DEMO_MEMBERS,
    canFilterByMember,
    canViewEntry,
    describeTimeEntry,
    getProjectOptions,
    getWeekStartDay,
    loadTimeEntries
} from '../../data/time-entries.js';

import {
    formatWeekRange,
    getTodayKey,
    getWeekStartKey,
    shiftDateKey
} from '../../modules/dates/ahd-date-utils.js';

import { downloadTextFile } from '../../modules/time-tracking/entries-csv.js';
import { buildTimesheet } from '../../modules/time-tracking/timesheet-metrics.js';

import {
    buildTimesheetCsv,
    buildTimesheetFileName
} from '../../modules/time-tracking/timesheet-csv.js';

import { populateSelect } from './time-entries-view.js';

import {
    renderBody,
    renderFooter,
    renderHeader,
    renderStatePanel
} from './timesheets-view.js';


const TOAST_DURATION_MS = 5000;


/* ---------- DOM access ---------- */

function getElements() {
    const byId = (id) => document.getElementById(id);

    return {
        exportButton: byId('sheet-export-button'),

        previousButton: byId('sheet-previous'),
        nextButton: byId('sheet-next'),
        todayButton: byId('sheet-today'),
        weekLabel: byId('sheet-week-label'),

        memberGroup: byId('sheet-member-group'),
        memberSelect: byId('sheet-member'),
        memberNotice: byId('sheet-member-notice'),
        projectSelect: byId('sheet-project'),

        summary: byId('sheet-summary'),
        clearFiltersButton: byId('sheet-clear-filters'),

        tableRegion: byId('sheet-table-region'),
        tableHead: byId('sheet-head'),
        tableBody: byId('sheet-body'),
        tableFoot: byId('sheet-foot'),

        statePanel: byId('sheet-state'),
        stateHeading: byId('sheet-state-heading'),
        stateText: byId('sheet-state-text'),
        stateClear: byId('sheet-state-clear'),
        stateTimerLink: byId('sheet-state-timer-link'),

        entriesLink: byId('sheet-entries-link'),

        toast: byId('sheet-toast'),
        searchForm: byId('tf-search-form'),
        notificationsButton: byId('tf-notifications-button')
    };
}


/* ---------- Page state ---------- */

function getCurrentWeekStartKey() {
    return getWeekStartKey(getTodayKey(), getWeekStartDay());
}


function readInitialWeekStartKey() {
    const requestedDay = new URLSearchParams(window.location.search).get('week') || '';

    if (/^\d{4}-\d{2}-\d{2}$/.test(requestedDay)) {
        return getWeekStartKey(requestedDay, getWeekStartDay());
    }

    return getCurrentWeekStartKey();
}


function createInitialState() {
    return {
        weekStartKey: readInitialWeekStartKey(),
        memberId: '',
        projectId: '',
        expandedTasks: new Set(),
        collapsedProjects: new Set(),
        toastTimerId: null
    };
}


/* ---------- Data selection ---------- */

/* Entries this viewer may see, before the member and project filters. */
function getViewableEntries() {
    const viewableEntries = loadTimeEntries().filter((entry) => canViewEntry(entry, DEMO_CURRENT_USER));

    if (!canFilterByMember(DEMO_CURRENT_USER)) {
        return viewableEntries.filter((entry) => entry.userId === DEMO_CURRENT_USER.id);
    }

    return viewableEntries;
}


function getScopedEntries(pageState) {
    const viewableEntries = getViewableEntries();

    if (!pageState.memberId) {
        return viewableEntries;
    }

    return viewableEntries.filter((entry) => entry.userId === pageState.memberId);
}


function getProjectScopedEntries(pageState) {
    const scopedEntries = getScopedEntries(pageState);

    if (!pageState.projectId) {
        return scopedEntries;
    }

    return scopedEntries.filter((entry) => entry.projectId === pageState.projectId);
}


function hasActiveFilters(pageState) {
    return Boolean(pageState.memberId || pageState.projectId);
}


function buildCurrentSheet(pageState) {
    return buildTimesheet(getProjectScopedEntries(pageState), pageState.weekStartKey, describeTimeEntry);
}


/* ---------- Rendering ---------- */

function renderFilterControls(elements, pageState) {
    const projectOptions = [{ value: '', label: 'All Projects' }].concat(
        getProjectOptions().map((project) => ({ value: project.projectId, label: project.projectName }))
    );
    const memberOptions = [{ value: '', label: 'All Members' }].concat(
        DEMO_MEMBERS.map((member) => ({ value: member.id, label: member.name }))
    );
    const canSeeTeam = canFilterByMember(DEMO_CURRENT_USER);

    populateSelect(elements.projectSelect, projectOptions, pageState.projectId);
    populateSelect(elements.memberSelect, memberOptions, pageState.memberId);

    elements.memberGroup.hidden = !canSeeTeam;
    elements.memberNotice.hidden = canSeeTeam;
}


function renderWeekNavigation(elements, pageState) {
    const isCurrentWeek = pageState.weekStartKey === getCurrentWeekStartKey();

    elements.weekLabel.textContent = formatWeekRange(pageState.weekStartKey);
    elements.todayButton.disabled = isCurrentWeek;
    elements.todayButton.title = isCurrentWeek ? 'You are already viewing this week' : 'Go to the current week';
    elements.entriesLink.href = `entries.html?from=${pageState.weekStartKey}&to=${shiftDateKey(pageState.weekStartKey, 6)}`;
}


function buildSummaryText(pageState, sheet) {
    const weekText = formatWeekRange(pageState.weekStartKey);

    if (sheet.entryCount === 0) {
        return `Week of ${weekText}. No entries to show.`;
    }

    const entryWord = sheet.entryCount === 1 ? 'entry' : 'entries';
    const baseText = `Week of ${weekText}. ${sheet.entryCount} ${entryWord} on ${sheet.daysWithEntries} of 7 days.`;

    if (sheet.daysWithEntries < 7) {
        return `${baseText} Partial week: no time recorded on ${7 - sheet.daysWithEntries} days.`;
    }

    return baseText;
}


function buildEntriesLinkForTask(pageState, task) {
    const endKey = shiftDateKey(pageState.weekStartKey, 6);

    return `entries.html?from=${pageState.weekStartKey}&to=${endKey}&task=${task.taskId}`;
}


function render(elements, pageState) {
    const sheet = buildCurrentSheet(pageState);
    const unfilteredSheet = buildTimesheet(getViewableEntries(), pageState.weekStartKey, describeTimeEntry);

    renderWeekNavigation(elements, pageState);
    elements.summary.textContent = buildSummaryText(pageState, sheet);
    elements.clearFiltersButton.hidden = !hasActiveFilters(pageState);
    elements.exportButton.disabled = sheet.entryCount === 0;

    if (sheet.entryCount === 0) {
        const hiddenByFilter = hasActiveFilters(pageState) && unfilteredSheet.entryCount > 0;

        renderStatePanel(elements, hiddenByFilter ? 'empty-filtered' : 'empty-week');

        return;
    }

    renderStatePanel(elements, null);
    renderHeader(elements, sheet, getTodayKey());
    renderBody(elements, {
        sheet,
        expandedTasks: pageState.expandedTasks,
        collapsedProjects: pageState.collapsedProjects,
        buildEntriesLink: (task) => buildEntriesLinkForTask(pageState, task)
    });
    renderFooter(elements, sheet);
}


/* ---------- Feedback ---------- */

function showToast(elements, pageState, message) {
    window.clearTimeout(pageState.toastTimerId);

    elements.toast.textContent = message;
    elements.toast.classList.add('tf-time-toast--visible');

    pageState.toastTimerId = window.setTimeout(() => {
        elements.toast.classList.remove('tf-time-toast--visible');
    }, TOAST_DURATION_MS);
}


/* ---------- Actions ---------- */

function changeWeek(elements, pageState, offsetInWeeks) {
    pageState.weekStartKey = shiftDateKey(pageState.weekStartKey, offsetInWeeks * 7);
    render(elements, pageState);
}


function goToToday(elements, pageState) {
    pageState.weekStartKey = getCurrentWeekStartKey();
    render(elements, pageState);
}


function clearFilters(elements, pageState) {
    pageState.memberId = '';
    pageState.projectId = '';
    renderFilterControls(elements, pageState);
    render(elements, pageState);
    showToast(elements, pageState, 'Filters cleared.');
}


function toggleSetItem(set, value) {
    if (set.has(value)) {
        set.delete(value);
    } else {
        set.add(value);
    }
}


function handleBodyClick(event, elements, pageState) {
    const projectToggle = event.target.closest('.tf-time-sheet-toggle');
    const taskToggle = event.target.closest('.tf-time-sheet-task-toggle');

    if (projectToggle) {
        const projectId = projectToggle.dataset.projectId;

        toggleSetItem(pageState.collapsedProjects, projectId);
        render(elements, pageState);
        elements.tableBody.querySelector(`[data-project-id="${projectId}"]`).focus();

        return;
    }

    if (taskToggle) {
        const taskKey = taskToggle.dataset.taskKey;

        toggleSetItem(pageState.expandedTasks, taskKey);
        render(elements, pageState);
        elements.tableBody.querySelector(`[data-task-key="${taskKey}"]`).focus();
    }
}


function handleExport(elements, pageState) {
    const sheet = buildCurrentSheet(pageState);

    if (sheet.entryCount === 0) {
        showToast(elements, pageState, 'There is nothing to export for this week. Change the week or filters first.');

        return;
    }

    const fileName = buildTimesheetFileName(pageState.weekStartKey);

    downloadTextFile(buildTimesheetCsv(sheet), fileName);
    showToast(
        elements,
        pageState,
        `Export completed: ${fileName}. This is a demo file with the rows and totals currently shown.`
    );
}


/* ---------- Setup ---------- */

function bindEvents(elements, pageState) {
    elements.previousButton.addEventListener('click', () => changeWeek(elements, pageState, -1));
    elements.nextButton.addEventListener('click', () => changeWeek(elements, pageState, 1));
    elements.todayButton.addEventListener('click', () => goToToday(elements, pageState));

    elements.memberSelect.addEventListener('change', () => {
        pageState.memberId = elements.memberSelect.value;
        render(elements, pageState);
    });

    elements.projectSelect.addEventListener('change', () => {
        pageState.projectId = elements.projectSelect.value;
        render(elements, pageState);
    });

    elements.clearFiltersButton.addEventListener('click', () => clearFilters(elements, pageState));
    elements.stateClear.addEventListener('click', () => clearFilters(elements, pageState));
    elements.exportButton.addEventListener('click', () => handleExport(elements, pageState));
    elements.tableBody.addEventListener('click', (event) => handleBodyClick(event, elements, pageState));

    elements.searchForm?.addEventListener('submit', (event) => {
        event.preventDefault();
        showToast(elements, pageState, 'Search is not connected in this demo.');
    });

    elements.notificationsButton?.addEventListener('click', () => {
        showToast(elements, pageState, 'Notifications are not connected in this demo.');
    });
}


function init() {
    const elements = getElements();
    const pageState = createInitialState();

    renderFilterControls(elements, pageState);
    bindEvents(elements, pageState);
    render(elements, pageState);
}


init();
