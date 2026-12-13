/*
 * Time Entries page controller.
 *
 * Connects the DOM, the demo repository and the pure calculation modules.
 * Rendering lives in time-entries-view.js, filtering and totals in
 * entry-metrics.js, validation in entry-validation.js and CSV in entries-csv.js.
 */

import {
    DEMO_CURRENT_USER,
    DEMO_MEMBERS,
    TASK_OPTIONS,
    canFilterByMember,
    canModifyEntry,
    canViewEntry,
    deleteTimeEntry,
    describeTimeEntry,
    getProjectOptions,
    getTaskOptionsForProject,
    getTimeEntryById,
    getWeekStartDay,
    loadTimeEntries,
    saveTimeEntry,
    updateTimeEntry
} from '../../data/time-entries.js';

import {
    formatDateKeyShort,
    formatDuration,
    formatDurationShort,
    formatTimeRange,
    getDateKey,
    getTimeInputValue,
    getTodayKey
} from '../../modules/dates/ahd-date-utils.js';

import {
    calculateTotals,
    filterEntries,
    groupEntriesByDay,
    resolveDateRange
} from '../../modules/time-tracking/entry-metrics.js';

import {
    getIntervalSeconds,
    validateEntryForm
} from '../../modules/time-tracking/entry-validation.js';

import {
    buildCsvFileName,
    buildEntriesCsv,
    downloadTextFile
} from '../../modules/time-tracking/entries-csv.js';

import {
    populateGroupedTaskSelect,
    populateSelect,
    renderLoading,
    renderSortIndicators,
    renderStatePanel,
    renderSummary,
    renderTable
} from './time-entries-view.js';


const LOADING_DELAY_MS = 350;
const TOAST_DURATION_MS = 5000;
const DEFAULT_RANGE_ID = 'this-week';

const RANGE_OPTIONS = [
    { value: 'this-week', label: 'This Week' },
    { value: 'last-week', label: 'Last Week' },
    { value: 'this-month', label: 'This Month' },
    { value: 'last-30-days', label: 'Last 30 Days' },
    { value: 'today', label: 'Today' },
    { value: 'all', label: 'All Time' },
    { value: 'custom', label: 'Custom range' }
];

const FORM_FIELDS = ['task', 'date', 'start', 'end', 'note'];
const FIELD_TO_ERROR_KEY = {
    taskId: 'task',
    date: 'date',
    startTime: 'start',
    endTime: 'end',
    note: 'note'
};


/* ---------- DOM access ---------- */

function getElements() {
    const byId = (id) => document.getElementById(id);

    return {
        addButton: byId('entries-add-button'),
        exportButton: byId('entries-export-button'),

        filterForm: byId('entries-filter-form'),
        rangeSelect: byId('filter-range'),
        projectSelect: byId('filter-project'),
        taskSelect: byId('filter-task'),
        memberSelect: byId('filter-member'),
        memberGroup: byId('filter-member-group'),
        advancedButton: byId('filter-open-advanced'),

        summary: byId('entries-summary'),
        clearFiltersButton: byId('entries-clear-filters'),

        tableRegion: byId('entries-table-region'),
        tableBody: byId('entries-body'),
        sortButtons: Array.from(document.querySelectorAll('[data-sort-key]')),
        totalDuration: byId('entries-total-duration'),
        billableDuration: byId('entries-billable-duration'),

        statePanel: byId('entries-state'),
        stateHeading: byId('entries-state-heading'),
        stateText: byId('entries-state-text'),
        stateAdd: byId('entries-state-add'),
        stateTimerLink: byId('entries-state-timer-link'),
        stateClear: byId('entries-state-clear'),

        menu: byId('entries-menu'),
        menuNote: byId('entries-menu-note'),
        menuItems: Array.from(document.querySelectorAll('[data-menu-action]')),

        entryDialog: byId('entry-dialog'),
        entryTitle: byId('entry-dialog-title'),
        entryForm: byId('entry-form'),
        entryTask: byId('entry-task'),
        entryDate: byId('entry-date'),
        entryStart: byId('entry-start'),
        entryEnd: byId('entry-end'),
        entryNote: byId('entry-note'),
        entryBillable: byId('entry-billable'),
        entryIntervalError: byId('entry-interval-error'),
        entryPreview: byId('entry-duration-preview'),
        entrySave: byId('entry-save'),
        entryCancel: byId('entry-cancel'),

        deleteDialog: byId('delete-dialog'),
        deleteMessage: byId('delete-message'),
        deleteConfirm: byId('delete-confirm'),
        deleteCancel: byId('delete-cancel'),

        advancedDialog: byId('advanced-dialog'),
        advancedForm: byId('advanced-form'),
        advSearch: byId('adv-search'),
        advFrom: byId('adv-from'),
        advTo: byId('adv-to'),
        advBillable: byId('adv-billable'),
        advError: byId('adv-error'),
        advReset: byId('adv-reset'),
        advCancel: byId('adv-cancel'),

        toast: byId('entries-toast'),
        searchForm: byId('tf-search-form'),
        searchInput: byId('tf-search-input'),
        notificationsButton: byId('tf-notifications-button')
    };
}


function getFieldElements(elements, name) {
    const inputs = {
        task: elements.entryTask,
        date: elements.entryDate,
        start: elements.entryStart,
        end: elements.entryEnd,
        note: elements.entryNote
    };

    return {
        input: inputs[name],
        error: document.getElementById(`entry-${name}-error`)
    };
}


/* ---------- Page state ---------- */

function createDefaultFilters() {
    return {
        rangeId: DEFAULT_RANGE_ID,
        from: '',
        to: '',
        projectId: '',
        taskId: '',
        memberId: '',
        billable: 'all',
        search: ''
    };
}


function resolveActiveFilters(filters) {
    if (filters.rangeId === 'custom') {
        return { ...filters };
    }

    const range = resolveDateRange(filters.rangeId, getTodayKey(), getWeekStartDay());

    return { ...filters, from: range.from, to: range.to };
}


function getVisibleEntries() {
    return loadTimeEntries().filter((entry) => canViewEntry(entry, DEMO_CURRENT_USER));
}


function getFilteredEntries(pageState) {
    const activeFilters = resolveActiveFilters(pageState.filters);

    return filterEntries(getVisibleEntries(), activeFilters, describeTimeEntry);
}


function getEntryLabel(entry) {
    const details = describeTimeEntry(entry);

    return `${details.taskTitle} on ${formatDateKeyShort(getDateKey(entry.startedAt))}`;
}


/* ---------- Filter labels ---------- */

function describeActiveFilters(pageState) {
    const filters = pageState.filters;
    const labels = [];
    const rangeOption = RANGE_OPTIONS.find((option) => option.value === filters.rangeId);

    if (filters.rangeId === 'custom') {
        labels.push(`${filters.from ? formatDateKeyShort(filters.from) : 'Any start'} to ${filters.to ? formatDateKeyShort(filters.to) : 'Any end'}`);
    } else if (filters.rangeId !== 'all') {
        labels.push(rangeOption.label);
    }

    if (filters.projectId) {
        const project = getProjectOptions().find((option) => option.projectId === filters.projectId);

        labels.push(project ? project.projectName : 'Project');
    }

    if (filters.taskId) {
        const task = TASK_OPTIONS.find((option) => option.taskId === filters.taskId);

        labels.push(task ? task.taskTitle : 'Task');
    }

    if (filters.memberId) {
        const member = DEMO_MEMBERS.find((option) => option.id === filters.memberId);

        labels.push(member ? member.name : 'Member');
    }

    if (filters.billable !== 'all') {
        labels.push(filters.billable === 'yes' ? 'Billable only' : 'Non-billable only');
    }

    if (filters.search.trim()) {
        labels.push(`Search "${filters.search.trim()}"`);
    }

    return labels;
}


/* ---------- Rendering ---------- */

function renderFilterControls(elements, pageState) {
    const filters = pageState.filters;
    const projectOptions = [{ value: '', label: 'All Projects' }].concat(
        getProjectOptions().map((project) => ({ value: project.projectId, label: project.projectName }))
    );
    const taskSource = filters.projectId ? getTaskOptionsForProject(filters.projectId) : TASK_OPTIONS;
    const taskOptions = [{ value: '', label: 'All Tasks' }].concat(
        taskSource.map((task) => ({ value: task.taskId, label: task.taskTitle }))
    );
    const memberOptions = [{ value: '', label: 'All Members' }].concat(
        DEMO_MEMBERS.map((member) => ({ value: member.id, label: member.name }))
    );

    populateSelect(elements.rangeSelect, RANGE_OPTIONS, filters.rangeId);
    populateSelect(elements.projectSelect, projectOptions, filters.projectId);
    populateSelect(elements.taskSelect, taskOptions, filters.taskId);
    populateSelect(elements.memberSelect, memberOptions, filters.memberId);
    elements.memberGroup.hidden = !canFilterByMember(DEMO_CURRENT_USER);
}


function render(elements, pageState) {
    const visibleEntries = getVisibleEntries();
    const shownEntries = getFilteredEntries(pageState);
    const filterLabels = describeActiveFilters(pageState);

    renderSortIndicators(elements, pageState.sort);
    renderSummary(elements, {
        shownCount: shownEntries.length,
        totalCount: visibleEntries.length,
        filterLabels
    });

    if (visibleEntries.length === 0) {
        renderStatePanel(elements, 'empty-all');
        elements.exportButton.disabled = true;

        return;
    }

    elements.exportButton.disabled = shownEntries.length === 0;

    if (shownEntries.length === 0) {
        renderStatePanel(elements, 'empty-filtered');

        return;
    }

    renderStatePanel(elements, null);
    renderTable(elements, {
        groups: groupEntriesByDay(shownEntries, pageState.sort, describeTimeEntry),
        totals: calculateTotals(shownEntries),
        collapsedDays: pageState.collapsedDays,
        currentUserId: DEMO_CURRENT_USER.id,
        describeEntry: describeTimeEntry
    });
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


/* ---------- Filters ---------- */

function handleRangeChange(elements, pageState) {
    const rangeId = elements.rangeSelect.value;

    if (rangeId === 'custom') {
        openAdvancedDialog(elements, pageState);

        return;
    }

    pageState.filters.rangeId = rangeId;
    pageState.filters.from = '';
    pageState.filters.to = '';
    render(elements, pageState);
}


function handleProjectChange(elements, pageState) {
    pageState.filters.projectId = elements.projectSelect.value;

    const taskStillValid = !pageState.filters.taskId
        || getTaskOptionsForProject(pageState.filters.projectId).some((task) => {
            return task.taskId === pageState.filters.taskId;
        })
        || !pageState.filters.projectId;

    if (!taskStillValid) {
        pageState.filters.taskId = '';
    }

    renderFilterControls(elements, pageState);
    render(elements, pageState);
}


function handleTaskChange(elements, pageState) {
    const taskId = elements.taskSelect.value;
    const task = TASK_OPTIONS.find((option) => option.taskId === taskId);

    pageState.filters.taskId = taskId;

    if (task && !pageState.filters.projectId) {
        pageState.filters.projectId = task.projectId;
        renderFilterControls(elements, pageState);
    }

    render(elements, pageState);
}


function handleMemberChange(elements, pageState) {
    pageState.filters.memberId = elements.memberSelect.value;
    render(elements, pageState);
}


function clearAllFilters(elements, pageState) {
    pageState.filters = createDefaultFilters();
    pageState.filters.rangeId = 'all';
    if (elements.searchInput) { elements.searchInput.value = ''; }
    renderFilterControls(elements, pageState);
    render(elements, pageState);
    showToast(elements, pageState, 'Filters cleared. Showing all entries.');
}


/* ---------- Advanced filter dialog ---------- */

function openAdvancedDialog(elements, pageState) {
    const activeFilters = resolveActiveFilters(pageState.filters);

    elements.advSearch.value = pageState.filters.search;
    elements.advFrom.value = activeFilters.from;
    elements.advTo.value = activeFilters.to;
    elements.advBillable.value = pageState.filters.billable;
    elements.advError.hidden = true;
    elements.advError.textContent = '';
    elements.advFrom.removeAttribute('aria-invalid');
    elements.advTo.removeAttribute('aria-invalid');

    elements.advancedDialog.showModal();
}


function handleAdvancedSubmit(event, elements, pageState) {
    event.preventDefault();

    const from = elements.advFrom.value;
    const to = elements.advTo.value;

    if (from && to && from > to) {
        elements.advError.textContent = 'The From date must be on or before the To date.';
        elements.advError.hidden = false;
        elements.advFrom.setAttribute('aria-invalid', 'true');
        elements.advTo.setAttribute('aria-invalid', 'true');
        elements.advFrom.focus();

        return;
    }

    pageState.filters.search = elements.advSearch.value;
    pageState.filters.billable = elements.advBillable.value;
    pageState.filters.rangeId = (from || to) ? 'custom' : pageState.filters.rangeId;

    if (from || to) {
        pageState.filters.from = from;
        pageState.filters.to = to;
    }

    elements.advancedDialog.close();
    renderFilterControls(elements, pageState);
    render(elements, pageState);
}


function resetAdvancedFilters(elements, pageState) {
    pageState.filters.search = '';
    pageState.filters.billable = 'all';
    pageState.filters.rangeId = DEFAULT_RANGE_ID;
    pageState.filters.from = '';
    pageState.filters.to = '';

    elements.advancedDialog.close();
    renderFilterControls(elements, pageState);
    render(elements, pageState);
}


function handleCancelAdvanced(elements, pageState) {
    elements.advancedDialog.close();

    if (elements.rangeSelect.value === 'custom' && pageState.filters.rangeId !== 'custom') {
        renderFilterControls(elements, pageState);
    }
}


/* ---------- Sorting and day groups ---------- */

function handleSortClick(elements, pageState, sortKey) {
    const isSameKey = pageState.sort.key === sortKey;
    const nextDirection = isSameKey && pageState.sort.direction === 'asc' ? 'desc' : 'asc';

    pageState.sort = {
        key: sortKey,
        direction: isSameKey ? nextDirection : (sortKey === 'date' ? 'desc' : 'asc')
    };

    render(elements, pageState);
}


function handleGroupToggle(elements, pageState, dateKey) {
    if (pageState.collapsedDays.has(dateKey)) {
        pageState.collapsedDays.delete(dateKey);
    } else {
        pageState.collapsedDays.add(dateKey);
    }

    render(elements, pageState);

    const toggle = elements.tableBody.querySelector(`[data-date-key="${dateKey}"]`);

    if (toggle) {
        toggle.focus();
    }
}


/* ---------- Row menu ---------- */

function closeMenu(elements, pageState, shouldRestoreFocus = false) {
    if (elements.menu.hidden) {
        return;
    }

    elements.menu.hidden = true;

    if (pageState.menuTrigger) {
        pageState.menuTrigger.setAttribute('aria-expanded', 'false');

        if (shouldRestoreFocus) {
            pageState.menuTrigger.focus();
        }
    }
}


function positionMenu(elements, trigger) {
    const rect = trigger.getBoundingClientRect();
    const menuWidth = elements.menu.offsetWidth;
    const menuHeight = elements.menu.offsetHeight;
    const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
    const opensUpward = rect.bottom + menuHeight > window.innerHeight - 8;
    const top = opensUpward ? rect.top - menuHeight - 4 : rect.bottom + 4;

    elements.menu.style.left = `${left + window.scrollX}px`;
    elements.menu.style.top = `${top + window.scrollY}px`;
}


function openMenu(elements, pageState, trigger) {
    const entry = getTimeEntryById(trigger.dataset.entryId);

    if (!entry) {
        return;
    }

    const canModify = canModifyEntry(entry, DEMO_CURRENT_USER);

    closeMenu(elements, pageState);
    pageState.menuTrigger = trigger;
    pageState.menuEntryId = entry.id;
    pageState.menuScrollY = window.scrollY;

    elements.menuItems.forEach((item) => {
        if (item.dataset.menuAction !== 'view') {
            item.disabled = !canModify;
        }
    });
    elements.menuNote.hidden = canModify;

    elements.menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    positionMenu(elements, trigger);

    const firstEnabled = elements.menuItems.find((item) => !item.disabled);

    firstEnabled.focus({ preventScroll: true });
}


function handleMenuKeydown(event, elements, pageState) {
    const enabledItems = elements.menuItems.filter((item) => !item.disabled);
    const currentIndex = enabledItems.indexOf(document.activeElement);

    if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(elements, pageState, true);

        return;
    }

    if (event.key === 'Tab') {
        closeMenu(elements, pageState);

        return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();

        const step = event.key === 'ArrowDown' ? 1 : -1;
        const nextIndex = (currentIndex + step + enabledItems.length) % enabledItems.length;

        enabledItems[nextIndex].focus({ preventScroll: true });
    }
}


function handleMenuAction(elements, pageState, action) {
    const entry = getTimeEntryById(pageState.menuEntryId);

    closeMenu(elements, pageState);

    if (!entry) {
        return;
    }

    const actions = {
        view: () => showEntryDetails(elements, pageState, entry),
        edit: () => openEntryDialog(elements, pageState, entry),
        delete: () => openDeleteDialog(elements, pageState, entry)
    };

    actions[action]();
}


function showEntryDetails(elements, pageState, entry) {
    const details = describeTimeEntry(entry);
    const dateText = formatDateKeyShort(getDateKey(entry.startedAt));
    const timeText = formatTimeRange(entry.startedAt, entry.endedAt);
    const billableText = entry.isBillable ? 'Billable' : 'Non-billable';
    const noteText = entry.note ? ` Note: ${entry.note}.` : '';

    showToast(
        elements,
        pageState,
        `${details.taskTitle}, ${details.projectName}. ${dateText}, ${timeText}. `
        + `${formatDuration(entry.durationSeconds)}. ${billableText}.${noteText}`
    );
}


/* ---------- Entry dialog (add and edit share one form) ---------- */

function clearEntryErrors(elements) {
    FORM_FIELDS.forEach((name) => {
        const { input, error } = getFieldElements(elements, name);

        input.removeAttribute('aria-invalid');
        error.textContent = '';
        error.hidden = true;
    });

    elements.entryIntervalError.textContent = '';
    elements.entryIntervalError.hidden = true;
    elements.entryStart.removeAttribute('aria-describedby');
    elements.entryEnd.removeAttribute('aria-describedby');
    elements.entryStart.setAttribute('aria-describedby', 'entry-start-error');
    elements.entryEnd.setAttribute('aria-describedby', 'entry-end-error');
}


function readEntryFormValues(elements) {
    return {
        taskId: elements.entryTask.value,
        date: elements.entryDate.value,
        startTime: elements.entryStart.value,
        endTime: elements.entryEnd.value,
        note: elements.entryNote.value.trim(),
        isBillable: elements.entryBillable.checked
    };
}


function updateDurationPreview(elements) {
    const seconds = getIntervalSeconds(readEntryFormValues(elements));

    if (seconds === null) {
        elements.entryPreview.textContent = 'Duration: enter a valid start and end time';

        return;
    }

    if (seconds <= 0) {
        elements.entryPreview.textContent = 'Duration: end time must be later than start time';

        return;
    }

    elements.entryPreview.textContent = `Duration: ${formatDurationShort(seconds)}`;
}


function fillEntryForm(elements, entry) {
    if (!entry) {
        elements.entryTask.value = '';
        elements.entryDate.value = getTodayKey();
        elements.entryStart.value = '';
        elements.entryEnd.value = '';
        elements.entryNote.value = '';
        elements.entryBillable.checked = true;

        return;
    }

    elements.entryTask.value = entry.taskId;
    elements.entryDate.value = getDateKey(entry.startedAt);
    elements.entryStart.value = getTimeInputValue(entry.startedAt);
    elements.entryEnd.value = getTimeInputValue(entry.endedAt);
    elements.entryNote.value = entry.note;
    elements.entryBillable.checked = entry.isBillable;
}


function openEntryDialog(elements, pageState, entry = null) {
    pageState.editingEntryId = entry ? entry.id : null;
    pageState.dialogOpener = document.activeElement;

    elements.entryTitle.textContent = entry ? 'Edit entry' : 'Add manual entry';
    elements.entrySave.textContent = entry ? 'Save changes' : 'Save entry';
    elements.entryDate.max = getTodayKey();

    clearEntryErrors(elements);
    fillEntryForm(elements, entry);
    updateDurationPreview(elements);

    elements.entryDialog.showModal();
}


function showEntryErrors(elements, errors) {
    let firstInvalidInput = null;

    Object.entries(FIELD_TO_ERROR_KEY).forEach(([errorKey, fieldName]) => {
        if (!errors[errorKey]) {
            return;
        }

        const { input, error } = getFieldElements(elements, fieldName);

        input.setAttribute('aria-invalid', 'true');
        error.textContent = errors[errorKey];
        error.hidden = false;
        firstInvalidInput = firstInvalidInput || input;
    });

    if (errors.interval) {
        elements.entryIntervalError.textContent = errors.interval;
        elements.entryIntervalError.hidden = false;
        elements.entryStart.setAttribute('aria-invalid', 'true');
        elements.entryEnd.setAttribute('aria-invalid', 'true');
        elements.entryStart.setAttribute('aria-describedby', 'entry-interval-error');
        elements.entryEnd.setAttribute('aria-describedby', 'entry-interval-error');
        firstInvalidInput = firstInvalidInput || elements.entryEnd;
    }

    if (firstInvalidInput) {
        firstInvalidInput.focus();
    }
}


function getOriginalFormValues(pageState) {
    const entry = pageState.editingEntryId ? getTimeEntryById(pageState.editingEntryId) : null;

    if (!entry) {
        return null;
    }

    return {
        date: getDateKey(entry.startedAt),
        startTime: getTimeInputValue(entry.startedAt),
        endTime: getTimeInputValue(entry.endedAt)
    };
}


function handleEntrySubmit(event, elements, pageState) {
    event.preventDefault();
    clearEntryErrors(elements);

    const originalValues = getOriginalFormValues(pageState);
    const result = validateEntryForm(readEntryFormValues(elements), new Date(), originalValues);

    if (!result.isValid) {
        showEntryErrors(elements, result.errors);

        return;
    }

    if (pageState.editingEntryId) {
        saveEditedEntry(elements, pageState, result.entry);
    } else {
        saveNewEntry(elements, pageState, result.entry);
    }
}


function saveNewEntry(elements, pageState, entryFields) {
    const newEntry = {
        id: `entry-${Date.now()}`,
        userId: DEMO_CURRENT_USER.id,
        source: 'manual',
        ...entryFields
    };

    saveTimeEntry(newEntry);
    finishEntrySave(elements, pageState, newEntry, 'Entry added');
}


function saveEditedEntry(elements, pageState, entryFields) {
    const existingEntry = getTimeEntryById(pageState.editingEntryId);

    if (!existingEntry || !canModifyEntry(existingEntry, DEMO_CURRENT_USER)) {
        elements.entryDialog.close();
        showToast(elements, pageState, 'This entry can no longer be edited.');
        render(elements, pageState);

        return;
    }

    const updatedEntry = updateTimeEntry(existingEntry.id, entryFields);

    finishEntrySave(elements, pageState, updatedEntry, 'Entry updated');
}


function ensureEntryIsVisible(elements, pageState, entry) {
    const isShown = getFilteredEntries(pageState).some((shownEntry) => shownEntry.id === entry.id);

    if (isShown) {
        return false;
    }

    pageState.filters = createDefaultFilters();
    pageState.filters.rangeId = 'all';
    if (elements.searchInput) { elements.searchInput.value = ''; }
    renderFilterControls(elements, pageState);

    return true;
}


function finishEntrySave(elements, pageState, entry, successTitle) {
    const filtersWereReset = ensureEntryIsVisible(elements, pageState, entry);
    const filterNote = filtersWereReset ? ' Filters were cleared so you can see it.' : '';

    elements.entryDialog.close();
    render(elements, pageState);
    showToast(
        elements,
        pageState,
        `${successTitle}: ${getEntryLabel(entry)}, ${formatDurationShort(entry.durationSeconds)}. `
        + `Saved in this browser only (demo).${filterNote}`
    );
}


/* ---------- Delete confirmation ---------- */

function openDeleteDialog(elements, pageState, entry) {
    pageState.deletingEntryId = entry.id;
    elements.deleteMessage.textContent = `${getEntryLabel(entry)}, `
        + `${formatDurationShort(entry.durationSeconds)} will be removed from this demo. This cannot be undone.`;
    elements.deleteDialog.showModal();
}


function handleDeleteConfirm(elements, pageState) {
    const entry = getTimeEntryById(pageState.deletingEntryId);

    elements.deleteDialog.close();
    pageState.deletingEntryId = null;

    if (!entry || !canModifyEntry(entry, DEMO_CURRENT_USER)) {
        showToast(elements, pageState, 'This entry could not be deleted.');
        render(elements, pageState);

        return;
    }

    deleteTimeEntry(entry.id);
    render(elements, pageState);
    showToast(elements, pageState, `Deleted: ${getEntryLabel(entry)}.`);
}


/* ---------- Export ---------- */

function handleExport(elements, pageState) {
    const shownEntries = getFilteredEntries(pageState);

    if (shownEntries.length === 0) {
        showToast(elements, pageState, 'There are no entries to export. Change the filters first.');

        return;
    }

    const csvText = buildEntriesCsv(shownEntries, describeTimeEntry);
    const fileName = buildCsvFileName(getTodayKey());

    downloadTextFile(csvText, fileName);
    showToast(
        elements,
        pageState,
        `Export completed: ${shownEntries.length} ${shownEntries.length === 1 ? 'entry' : 'entries'} saved as ${fileName}. `
        + 'This is a demo file built from the entries currently shown.'
    );
}


/* ---------- Event binding ---------- */

function bindToolbarEvents(elements, pageState) {
    elements.filterForm.addEventListener('submit', (event) => event.preventDefault());
    elements.rangeSelect.addEventListener('change', () => handleRangeChange(elements, pageState));
    elements.projectSelect.addEventListener('change', () => handleProjectChange(elements, pageState));
    elements.taskSelect.addEventListener('change', () => handleTaskChange(elements, pageState));
    elements.memberSelect.addEventListener('change', () => handleMemberChange(elements, pageState));
    elements.advancedButton.addEventListener('click', () => openAdvancedDialog(elements, pageState));

    elements.clearFiltersButton.addEventListener('click', () => clearAllFilters(elements, pageState));
    elements.stateClear.addEventListener('click', () => clearAllFilters(elements, pageState));
    elements.addButton.addEventListener('click', () => openEntryDialog(elements, pageState));
    elements.stateAdd.addEventListener('click', () => openEntryDialog(elements, pageState));
    elements.exportButton.addEventListener('click', () => handleExport(elements, pageState));
}


function bindTableEvents(elements, pageState) {
    elements.sortButtons.forEach((button) => {
        button.addEventListener('click', () => handleSortClick(elements, pageState, button.dataset.sortKey));
    });

    elements.tableBody.addEventListener('click', (event) => {
        const kebab = event.target.closest('.tf-time-entries-kebab');
        const toggle = event.target.closest('.tf-time-entries-group-toggle');

        if (kebab) {
            const isOpenForSameRow = !elements.menu.hidden && pageState.menuTrigger === kebab;

            if (isOpenForSameRow) {
                closeMenu(elements, pageState, true);
            } else {
                openMenu(elements, pageState, kebab);
            }

            return;
        }

        if (toggle) {
            handleGroupToggle(elements, pageState, toggle.dataset.dateKey);
        }
    });

    elements.menuItems.forEach((item) => {
        item.addEventListener('click', () => handleMenuAction(elements, pageState, item.dataset.menuAction));
    });

    elements.menu.addEventListener('keydown', (event) => handleMenuKeydown(event, elements, pageState));

    document.addEventListener('click', (event) => {
        const clickedInsideMenu = elements.menu.contains(event.target);
        const clickedTrigger = event.target.closest('.tf-time-entries-kebab');

        if (!clickedInsideMenu && !clickedTrigger) {
            closeMenu(elements, pageState);
        }
    });

    window.addEventListener('resize', () => closeMenu(elements, pageState));
    window.addEventListener('scroll', (event) => {
        const isPageScroll = event.target === document;
        const pageDidMove = window.scrollY !== pageState.menuScrollY;

        // A late scroll event from before the menu opened must not close it.
        if (isPageScroll && !pageDidMove) {
            return;
        }

        closeMenu(elements, pageState);
    }, true);
}


function bindDialogEvents(elements, pageState) {
    elements.entryForm.addEventListener('submit', (event) => handleEntrySubmit(event, elements, pageState));
    elements.entryCancel.addEventListener('click', () => elements.entryDialog.close());

    [elements.entryTask, elements.entryDate, elements.entryStart, elements.entryEnd].forEach((input) => {
        input.addEventListener('input', () => updateDurationPreview(elements));
    });

    elements.deleteConfirm.addEventListener('click', () => handleDeleteConfirm(elements, pageState));
    elements.deleteCancel.addEventListener('click', () => elements.deleteDialog.close());

    elements.advancedForm.addEventListener('submit', (event) => handleAdvancedSubmit(event, elements, pageState));
    elements.advReset.addEventListener('click', () => resetAdvancedFilters(elements, pageState));
    elements.advCancel.addEventListener('click', () => handleCancelAdvanced(elements, pageState));
    elements.advancedDialog.addEventListener('close', () => {
        if (elements.rangeSelect.value === 'custom' && pageState.filters.rangeId !== 'custom') {
            renderFilterControls(elements, pageState);
        }
    });
}


function bindShellEvents(elements, pageState) {
    elements.searchForm?.addEventListener('submit', (event) => {
        event.preventDefault();

        pageState.filters.search = elements.searchInput.value;
        render(elements, pageState);
        showToast(
            elements,
            pageState,
            elements.searchInput.value.trim()
                ? 'Search applied to the entries list in this demo.'
                : 'Search cleared.'
        );
    });

    elements.notificationsButton?.addEventListener('click', () => {
        showToast(elements, pageState, 'Notifications are not connected in this demo.');
    });
}


/* ---------- Setup ---------- */

function isDateKey(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value);
}


/*
 * Supports links from other pages, for example from Timesheets:
 * entries.html?from=2026-11-23&to=2026-11-29&task=task-ui-development
 */
function applyQueryFilters(pageState) {
    const params = new URLSearchParams(window.location.search);
    const from = params.get('from') || '';
    const to = params.get('to') || '';
    const task = TASK_OPTIONS.find((option) => option.taskId === params.get('task'));

    if (isDateKey(from) || isDateKey(to)) {
        pageState.filters.rangeId = 'custom';
        pageState.filters.from = isDateKey(from) ? from : '';
        pageState.filters.to = isDateKey(to) ? to : '';
    }

    if (task) {
        pageState.filters.taskId = task.taskId;
        pageState.filters.projectId = task.projectId;
    }
}


function populateEntryTaskSelect(elements) {
    populateGroupedTaskSelect(elements.entryTask, TASK_OPTIONS);
}


function init() {
    const elements = getElements();
    const pageState = {
        filters: createDefaultFilters(),
        sort: { key: 'date', direction: 'desc' },
        collapsedDays: new Set(),
        menuTrigger: null,
        menuEntryId: null,
        menuScrollY: 0,
        editingEntryId: null,
        deletingEntryId: null,
        dialogOpener: null,
        toastTimerId: null
    };

    applyQueryFilters(pageState);
    populateEntryTaskSelect(elements);
    renderFilterControls(elements, pageState);
    bindToolbarEvents(elements, pageState);
    bindTableEvents(elements, pageState);
    bindDialogEvents(elements, pageState);
    bindShellEvents(elements, pageState);

    renderLoading(elements);

    window.setTimeout(() => render(elements, pageState), LOADING_DELAY_MS);
}


init();
