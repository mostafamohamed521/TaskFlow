import { isApiMode } from '../../api/client.js';
import { getWorkspace, listProjects, getProject } from '../../services/mock/workspace-projects.js';
import { listTasks, getTask } from '../../services/mock/tasks.js';
import { listDependencies, listAllDependencies, saveDependencies } from '../../services/mock/dependencies.js';
import { getToday } from '../../modules/dates/ahd-date-utils.js';
import { DEPENDENCY_TYPES, formatDependencyId, getNextDependencyNumber } from '../../modules/dependencies/dependency-graph.js';
import { validateNewDependency } from '../../modules/dependencies/dependency-validation.js';
import {
    renderDependencyTable,
    renderProjectSelect,
    renderTaskSelect,
    renderTypeSelect
} from './task-dependencies-render.js';

const DEFAULT_WARNING = {
    tone: 'info',
    title: 'Avoid Creating Cycles',
    text: 'A task cannot depend on itself, directly or indirectly.'
};

const WARNING_TITLES = {
    self: 'A task cannot depend on itself',
    duplicate: 'This dependency already exists',
    cycle: 'Cycle detected',
    'other-project': 'Task is from another project'
};

const DEFAULT_SELECTIONS = {
    'p-oncology': { predecessorTaskId: 't-p-oncology-1', successorTaskId: 't-p-oncology-2' }
};

const state = {
    projectId: null,
    isReadOnly: false,
    draftsByProject: new Map(),
    selection: { predecessorTaskId: '', successorTaskId: '', type: 'FS' },
    hasInteracted: false,
    editingId: null,
    pendingRemoveId: null
};

const elements = {};


function getWorkspace() {
    return workspace;
}


function listProjects(workspaceId) {
    return projects.filter((project) => project.workspaceId === workspaceId);
}


function getProject(projectId) {
    return projects.find((project) => project.id === projectId) ?? null;
}


function listTasks(projectId) {
    return tasks.filter((task) => task.projectId === projectId);
}


function getTask(taskId) {
    return tasks.find((task) => task.id === taskId) ?? null;
}


function collectElements() {
    elements.projectSelect = document.getElementById('tf-dep-project-select');
    elements.breadcrumbProject = document.getElementById('tf-dep-breadcrumb-project');
    elements.ganttLink = document.getElementById('tf-dep-gantt-link');
    elements.readOnlyNotice = document.getElementById('tf-dep-readonly');
    elements.form = document.getElementById('tf-dep-form');
    elements.predecessor = document.getElementById('tf-dep-predecessor');
    elements.successor = document.getElementById('tf-dep-successor');
    elements.type = document.getElementById('tf-dep-type');
    elements.addButton = document.getElementById('tf-dep-add-button');
    elements.tbody = document.getElementById('tf-dep-tbody');
    elements.tableWrap = document.getElementById('tf-dep-table-wrap');
    elements.empty = document.getElementById('tf-dep-empty');
    elements.warning = document.getElementById('tf-dep-warning');
    elements.warningTitle = document.getElementById('tf-dep-warning-title');
    elements.warningText = document.getElementById('tf-dep-warning-text');
    elements.saveButton = document.getElementById('tf-dep-save');
    elements.editDialog = document.getElementById('tf-dep-edit-dialog');
    elements.editForm = document.getElementById('tf-dep-edit-form');
    elements.editSummary = document.getElementById('tf-dep-edit-summary');
    elements.editType = document.getElementById('tf-dep-edit-type');
    elements.removeDialog = document.getElementById('tf-dep-remove-dialog');
    elements.removeText = document.getElementById('tf-dep-remove-text');
    elements.removeConfirm = document.getElementById('tf-dep-remove-confirm');
    elements.toasts = document.getElementById('tf-dep-toasts');
}


/* ---------- Data helpers ---------- */

function getTaskTitle(taskId) {
    const task = getTask(taskId);

    return task ? task.title : 'Unknown task';
}


function getDraft(projectId) {
    if (!state.draftsByProject.has(projectId)) {
        state.draftsByProject.set(projectId, listDependencies(projectId));
    }

    return state.draftsByProject.get(projectId);
}


function hasUnsavedChanges(projectId) {
    if (!state.draftsByProject.has(projectId)) {
        return false;
    }

    const draft = JSON.stringify(state.draftsByProject.get(projectId));
    const saved = JSON.stringify(listDependencies(projectId));

    return draft !== saved;
}


function hasAnyUnsavedChanges() {
    return [...state.draftsByProject.keys()].some(hasUnsavedChanges);
}


function buildValidationContext() {
    return {
        dependencies: getDraft(state.projectId),
        projectTaskIds: listTasks(state.projectId).map((task) => task.id),
        getTaskTitle
    };
}


function getNextId() {
    const allDependencies = [
        ...listAllDependencies(),
        ...[...state.draftsByProject.values()].flat()
    ];

    return formatDependencyId(getNextDependencyNumber(allDependencies));
}


/* ---------- Toasts ---------- */

function showToast(message) {
    const toast = document.createElement('div');

    toast.className = 'tf-dep-toast';
    toast.textContent = message;
    elements.toasts.appendChild(toast);

    window.setTimeout(() => {
        toast.remove();
    }, 4500);
}


/* ---------- Rendering ---------- */

function setFieldError(fieldKey, selectElement, message) {
    const errorElement = document.getElementById(`tf-dep-error-${fieldKey}`);

    errorElement.textContent = message || '';
    errorElement.hidden = !message;

    if (message) {
        selectElement.setAttribute('aria-invalid', 'true');
    } else {
        selectElement.removeAttribute('aria-invalid');
    }
}


function renderWarning(warning) {
    elements.warning.dataset.tone = warning.tone;
    elements.warningTitle.textContent = warning.title;
    elements.warningText.textContent = warning.text;
}


function buildWarning(result) {
    if (!result.kind || !WARNING_TITLES[result.kind]) {
        return DEFAULT_WARNING;
    }

    const message = Object.values(result.errors)[0];

    return {
        tone: 'error',
        title: WARNING_TITLES[result.kind],
        text: message
    };
}


function renderSelectionFeedback() {
    const result = validateNewDependency(state.selection, buildValidationContext());
    const showErrors = state.hasInteracted;
    const errors = showErrors ? result.errors : {};
    const taskCount = listTasks(state.projectId).length;

    setFieldError('predecessor', elements.predecessor, errors.predecessorTaskId);
    setFieldError('successor', elements.successor, errors.successorTaskId);
    setFieldError('type', elements.type, errors.type);
    renderWarning(showErrors ? buildWarning(result) : DEFAULT_WARNING);

    const hasBlockingError = showErrors && Object.keys(result.errors).length > 0;

    elements.addButton.disabled = state.isReadOnly || taskCount < 2 || hasBlockingError;

    return result;
}


function renderControls() {
    const tasks = listTasks(state.projectId);

    renderTaskSelect(elements.predecessor, tasks, state.selection.predecessorTaskId);
    renderTaskSelect(elements.successor, tasks, state.selection.successorTaskId);
    renderTypeSelect(elements.type, state.selection.type);

    [elements.predecessor, elements.successor, elements.type].forEach((select) => {
        select.disabled = state.isReadOnly;
    });
}


function renderList() {
    const dependencies = getDraft(state.projectId);
    const isEmpty = dependencies.length === 0;

    renderDependencyTable(elements.tbody, dependencies, getTaskTitle, state.isReadOnly);
    elements.tableWrap.hidden = isEmpty;
    elements.empty.hidden = !isEmpty;
}


function renderSaveButton() {
    const canSave = !state.isReadOnly && hasUnsavedChanges(state.projectId);

    elements.saveButton.disabled = !canSave;
}


function renderPage() {
    renderControls();
    renderList();
    renderSelectionFeedback();
    renderSaveButton();
}


function selectProject(projectId) {
    const project = getProject(projectId);
    const defaults = DEFAULT_SELECTIONS[projectId] || {};

    state.projectId = projectId;
    state.hasInteracted = false;
    state.selection = {
        predecessorTaskId: defaults.predecessorTaskId || '',
        successorTaskId: defaults.successorTaskId || '',
        type: 'FS'
    };
    elements.breadcrumbProject.textContent = project.name;
    renderPage();
}


/* ---------- Add dependency ---------- */

function readSelection() {
    state.selection = {
        predecessorTaskId: elements.predecessor.value,
        successorTaskId: elements.successor.value,
        type: elements.type.value
    };
}


function handleSelectionChange() {
    readSelection();
    state.hasInteracted = true;
    renderSelectionFeedback();
}


function focusFirstInvalidField() {
    const invalidField = elements.form.querySelector('[aria-invalid="true"]');

    if (invalidField) {
        invalidField.focus();
    }
}


function handleAddSubmit(event) {
    event.preventDefault();

    if (state.isReadOnly) {
        return;
    }

    readSelection();
    state.hasInteracted = true;

    const result = renderSelectionFeedback();

    if (Object.keys(result.errors).length > 0) {
        focusFirstInvalidField();
        return;
    }

    getDraft(state.projectId).push({
        id: getNextId(),
        projectId: state.projectId,
        predecessorTaskId: state.selection.predecessorTaskId,
        successorTaskId: state.selection.successorTaskId,
        type: state.selection.type,
        createdOn: getToday()
    });

    state.hasInteracted = false;
    state.selection = { predecessorTaskId: '', successorTaskId: '', type: state.selection.type };
    renderPage();
    elements.predecessor.focus();
    showToast('Dependency added. Select Save Changes to keep it.');
}


/* ---------- Edit and remove ---------- */

function findDraftDependency(dependencyId) {
    return getDraft(state.projectId).find((dependency) => dependency.id === dependencyId);
}


function openEditDialog(dependencyId) {
    const dependency = findDraftDependency(dependencyId);
    const predecessor = getTaskTitle(dependency.predecessorTaskId);
    const successor = getTaskTitle(dependency.successorTaskId);

    state.editingId = dependencyId;
    elements.editSummary.textContent = `${dependency.id}: ${predecessor} \u2192 ${successor}`;
    renderTypeSelect(elements.editType, dependency.type);
    elements.editDialog.showModal();
    elements.editType.focus();
}


function handleEditSubmit(event) {
    event.preventDefault();

    const dependency = findDraftDependency(state.editingId);

    if (!DEPENDENCY_TYPES[elements.editType.value]) {
        return;
    }

    dependency.type = elements.editType.value;
    elements.editDialog.close();
    renderPage();
    showToast('Dependency type updated. Select Save Changes to keep it.');
}


function openRemoveDialog(dependencyId) {
    const dependency = findDraftDependency(dependencyId);
    const predecessor = getTaskTitle(dependency.predecessorTaskId);
    const successor = getTaskTitle(dependency.successorTaskId);

    state.pendingRemoveId = dependencyId;
    elements.removeText.textContent = `${predecessor} \u2192 ${successor} will be removed. The tasks and their dates are not changed.`;
    elements.removeDialog.showModal();
}


function handleRemoveConfirm() {
    const draft = getDraft(state.projectId);
    const index = draft.findIndex((dependency) => dependency.id === state.pendingRemoveId);

    if (index !== -1) {
        draft.splice(index, 1);
    }

    state.pendingRemoveId = null;
    elements.removeDialog.close();
    renderPage();
    showToast('Dependency removed. Select Save Changes to keep it.');
}


function handleTableClick(event) {
    const button = event.target.closest('[data-action]');

    if (!button || state.isReadOnly) {
        return;
    }

    if (button.dataset.action === 'edit') {
        openEditDialog(button.dataset.id);
    } else if (button.dataset.action === 'remove') {
        openRemoveDialog(button.dataset.id);
    }
}


/* ---------- Save ---------- */

function handleSave() {
    saveDependencies(state.projectId, getDraft(state.projectId));
    renderSaveButton();
    showToast(isApiMode() ? 'Dependencies saved.' : 'Changes saved to the demo data. Nothing is sent to a server.');
}


function handleGanttClick(event) {
    if (!hasAnyUnsavedChanges()) {
        elements.ganttLink.href = '../gantt/index.html?project=' + encodeURIComponent(state.projectId);
        return;
    }

    event.preventDefault();
    showToast('You have unsaved changes. Select Save Changes before opening the Gantt chart.');
}


/* ---------- Shared shell behaviour (placeholders) ---------- */

function handlePendingClick(event) {
    const trigger = event.target.closest('[data-pending]');

    if (!trigger) {
        return;
    }

    event.preventDefault();
    showToast(`${trigger.dataset.pending} belongs to another TaskFlow module and is not connected in this demo.`);
}


function initMobileMenu() {
    const menuButton = document.getElementById('tf-shell-menu-button');
    const sidebar = document.getElementById('tf-shell-sidebar');

    menuButton?.addEventListener('click', () => {
        const isOpen = sidebar.classList.toggle('is-open');

        menuButton.setAttribute('aria-expanded', String(isOpen));
    });
}


/* ---------- Setup ---------- */

function bindEvents() {
    elements.projectSelect.addEventListener('change', (event) => selectProject(event.target.value));
    [elements.predecessor, elements.successor, elements.type].forEach((select) => {
        select.addEventListener('change', handleSelectionChange);
    });
    elements.form.addEventListener('submit', handleAddSubmit);
    elements.tbody.addEventListener('click', handleTableClick);
    elements.editForm.addEventListener('submit', handleEditSubmit);
    elements.removeConfirm.addEventListener('click', handleRemoveConfirm);
    elements.saveButton.addEventListener('click', handleSave);
    elements.ganttLink.addEventListener('click', handleGanttClick);
    document.addEventListener('click', handlePendingClick);
    document.getElementById('tf-shell-search')?.addEventListener('submit', (event) => {
        event.preventDefault();
        showToast('Global search is part of the shared app shell and is not connected in this demo.');
    });

    document.querySelectorAll('[data-close-dialog]').forEach((button) => {
        button.addEventListener('click', () => button.closest('dialog').close());
    });

    document.querySelectorAll('dialog').forEach((dialog) => {
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) {
                dialog.close();
            }
        });
    });
}


function init() {
    const workspace = getWorkspace();
    const projects = listProjects(workspace.id);
    const role = new URLSearchParams(window.location.search).get('role');

    collectElements();
    state.isReadOnly = role === 'viewer';
    elements.readOnlyNotice.hidden = !state.isReadOnly;
    const project = projects.find(project=>project.id==='prj-website') ?? projects[0];
    renderProjectSelect(elements.projectSelect, projects, project.id);
    bindEvents();
    initMobileMenu();
    selectProject(project.id);
}


init();
