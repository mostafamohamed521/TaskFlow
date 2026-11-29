import { projects, WORKSPACE_ID, listWorkspaceProjects } from '../../services/mock/workspace-projects.js';
import { tasks } from '../../services/mock/tasks.js';
import { listProjectMilestones, createMilestone, updateMilestone, deleteMilestone } from '../../services/mock/milestones.js';
import { STATUS_LABELS, calculateProgress, getDisplayStatus, matchesFilter, summarize, validateMilestone } from '../../modules/milestones/milestone-model.js';
import { format } from '../../modules/dates/date-utils.js';

const RING_LENGTH = 301.6;
const FILTER_LABELS = { all: 'All', upcoming: 'upcoming', completed: 'completed', overdue: 'overdue' };

const state = { projectId: projects[0]?.id ?? '', filter: 'all', editingId: null, deletingId: null };

const byId = (id) => document.getElementById(id);
const formatDate = (key) => format(key, { month: 'short', day: 'numeric', year: 'numeric' });
const getProject = () => projects.find((project) => project.id === state.projectId);
const getProjectTasks = () => tasks.filter((task) => task.projectId === state.projectId);


/* ---------- DOM helpers ---------- */

function el(tag, className, text) {
    const node = document.createElement(tag);

    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;

    return node;
}


function icon(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');

    svg.setAttribute('class', 'tf-icon');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#${id}`);
    svg.append(use);

    return svg;
}


let toastTimer;

function showToast(message) {
    const toast = byId('tf-toast');

    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3200);
}


/* ---------- Data ---------- */

function getRows() {
    const projectTasks = getProjectTasks();

    return listProjectMilestones(state.projectId)
        .slice()
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .map((milestone) => ({
            milestone,
            progress: calculateProgress(milestone, projectTasks),
            status: getDisplayStatus(milestone)
        }));
}


/* ---------- Rendering ---------- */

function createProgressBar(percent, label) {
    const bar = el('div', 'tf-ms-bar');
    const fill = el('span');

    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', label);
    bar.setAttribute('aria-valuenow', String(percent));
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    fill.style.width = `${percent}%`;
    bar.append(fill);

    return bar;
}


function createIconButton(iconId, label, handler) {
    const button = el('button', 'tf-ms-icon-button');

    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.append(icon(iconId));
    button.addEventListener('click', handler);

    return button;
}


function createRow({ milestone, progress, status }) {
    const row = el('tr');
    const nameCell = el('td');
    const name = el('div', 'tf-ms-name');
    const text = el('div');
    const dateCell = el('td');
    const date = el('time', 'tf-ms-date');
    const statusCell = el('td');
    const progressCell = el('td');
    const progressBox = el('div', 'tf-ms-progress');
    const linkedCell = el('td', 'tf-ms-linked');
    const linkedButton = el('button', '', `${milestone.linkedTaskIds.length} ${milestone.linkedTaskIds.length === 1 ? 'task' : 'tasks'}`);
    const actionsCell = el('td');
    const actionsBox = el('div', 'tf-ms-row-actions');

    nameCell.colSpan = 2;
    text.append(el('span', 'tf-ms-title', milestone.title), el('span', 'tf-ms-desc', milestone.description));
    name.append(el('span', `tf-ms-diamond is-${status}`), text);
    nameCell.append(name);

    date.dateTime = milestone.dueDate;
    date.append(icon('i-calendar'), formatDate(milestone.dueDate));
    dateCell.append(date);

    statusCell.append(el('span', `tf-ms-pill is-${status}`, STATUS_LABELS[status]));

    progressBox.append(el('span', '', `${progress}%`), createProgressBar(progress, `${milestone.title} progress`));
    progressCell.append(progressBox);

    linkedButton.type = 'button';
    linkedButton.setAttribute('aria-label', `Edit linked tasks for ${milestone.title}`);
    linkedButton.addEventListener('click', () => openForm(milestone));
    linkedCell.append(linkedButton);

    actionsBox.append(
        createIconButton('i-pencil', `Edit ${milestone.title}`, () => openForm(milestone)),
        createIconButton('i-trash', `Delete ${milestone.title}`, () => openConfirm(milestone))
    );
    actionsCell.append(actionsBox);

    row.append(nameCell, dateCell, statusCell, progressCell, linkedCell, actionsCell);

    return row;
}


function renderSummary(summary) {
    byId('tf-ms-percent').textContent = `${summary.percent}%`;
    byId('tf-ms-ring').style.strokeDashoffset = String(RING_LENGTH * (1 - summary.percent / 100));
    byId('tf-ms-bar').style.width = `${summary.percent}%`;
    byId('tf-ms-count').textContent = `${summary.completed} of ${summary.total} milestones completed`;
}


function renderBanner(summary) {
    const finish = summary.finishDate ? formatDate(summary.finishDate) : '';
    const banner = byId('tf-ms-banner');
    let title = 'On Track';
    let text = `You're on track to complete this project by ${finish}.`;

    if (summary.total && summary.completed === summary.total) {
        title = 'Complete';
        text = `All milestones are completed. The last due date was ${finish}.`;
    } else if (summary.overdue) {
        title = 'At Risk';
        text = `${summary.overdue} overdue ${summary.overdue === 1 ? 'milestone needs' : 'milestones need'} attention. Final due date is ${finish}.`;
    }

    banner.classList.toggle('is-risk', summary.overdue > 0);
    byId('tf-ms-banner-title').textContent = title;
    byId('tf-ms-banner-text').textContent = text;
    byId('tf-ms-details').href = `../projects/index.html?project=${state.projectId}`;
}


function renderFilters(hasRows) {
    document.querySelectorAll('#tf-ms-filters button').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.filter === state.filter));
        button.disabled = !hasRows;
    });
}


function render() {
    const rows = getRows();
    const summary = summarize(rows);
    const visible = rows.filter((row) => matchesFilter(row.status, state.filter));
    const filterEmpty = byId('tf-ms-filter-empty');
    const hasRows = rows.length > 0;

    byId('tf-ms-crumb').textContent = getProject().name;
    byId('tf-ms-table-card').hidden = !hasRows;
    byId('tf-ms-banner').hidden = !hasRows;
    byId('tf-ms-empty').hidden = hasRows;
    byId('tf-ms-empty-text').textContent = `Add the first milestone for ${getProject().name} to track target dates and linked tasks.`;

    renderSummary(summary);
    renderFilters(hasRows);
    if (hasRows) renderBanner(summary);

    byId('tf-ms-body').replaceChildren(...visible.map(createRow));
    filterEmpty.hidden = visible.length > 0 || !hasRows;
    filterEmpty.textContent = `No ${FILTER_LABELS[state.filter]} milestones in this project.`;
}


/* ---------- Add / edit form ---------- */

function setFieldError(name, fieldId, message) {
    byId(`tf-error-ms-${name}`).textContent = message;

    if (fieldId) byId(fieldId).setAttribute('aria-invalid', String(Boolean(message)));
}


function renderTaskOptions(selectedIds) {
    const projectTasks = getProjectTasks();
    const labels = projectTasks.map((task) => {
        const label = el('label');
        const input = el('input');

        input.type = 'checkbox';
        input.name = 'linkedTaskIds';
        input.value = task.id;
        input.checked = selectedIds.includes(task.id);
        label.append(input, task.title);

        return label;
    });

    byId('tf-ms-tasks-list').replaceChildren(...(labels.length ? labels : [el('p', 'tf-note', 'This project has no tasks to link yet.')]));
}


function openForm(milestone) {
    const form = byId('tf-ms-form');
    const values = milestone ?? { title: '', description: '', dueDate: '', status: 'upcoming', visibility: 'internal', linkedTaskIds: [] };

    state.editingId = milestone?.id ?? null;
    byId('tf-ms-form-title').textContent = milestone ? 'Edit Milestone' : 'Add Milestone';
    byId('tf-ms-form-project').textContent = `Project: ${getProject().name}`;
    byId('tf-ms-field-title').value = values.title;
    byId('tf-ms-field-description').value = values.description;
    byId('tf-ms-field-date').value = values.dueDate;
    byId('tf-ms-field-status').value = values.status;
    byId('tf-ms-field-visibility').value = values.visibility;
    renderTaskOptions(values.linkedTaskIds);
    setFieldError('title', 'tf-ms-field-title', '');
    setFieldError('date', 'tf-ms-field-date', '');
    setFieldError('tasks', null, '');

    form.closest('dialog').showModal();
    byId('tf-ms-field-title').focus();
}


function readForm() {
    const data = new FormData(byId('tf-ms-form'));

    return {
        title: data.get('title'),
        description: data.get('description').trim(),
        dueDate: data.get('dueDate'),
        status: data.get('status'),
        visibility: data.get('visibility'),
        linkedTaskIds: data.getAll('linkedTaskIds')
    };
}


function handleSubmit(event) {
    event.preventDefault();

    const values = readForm();
    const errors = validateMilestone(values, getProjectTasks());

    setFieldError('title', 'tf-ms-field-title', errors.title);
    setFieldError('date', 'tf-ms-field-date', errors.dueDate);
    setFieldError('tasks', null, errors.tasks);

    if (Object.values(errors).some(Boolean)) return;

    const saved = { ...values, title: values.title.trim() };

    if (state.editingId) {
        updateMilestone(state.editingId, saved);
    } else {
        createMilestone({ ...saved, projectId: state.projectId });
    }

    byId('tf-ms-dialog').close();
    showToast(`${state.editingId ? 'Milestone updated' : 'Milestone added'} (demo data, this browser tab only).`);
    render();
}


/* ---------- Delete confirmation ---------- */

function openConfirm(milestone) {
    const count = milestone.linkedTaskIds.length;

    state.deletingId = milestone.id;
    byId('tf-ms-confirm-text').textContent = `"${milestone.title}" will be removed. Its ${count} linked ${count === 1 ? 'task stays' : 'tasks stay'} in the project.`;
    byId('tf-ms-confirm').showModal();
}


function handleDelete() {
    deleteMilestone(state.deletingId);
    byId('tf-ms-confirm').close();
    showToast('Milestone deleted. Linked tasks were not changed.');
    render();
}


/* ---------- Setup ---------- */

function bindEvents() {
    byId('tf-ms-add').addEventListener('click', () => openForm(null));
    byId('tf-ms-empty-add').addEventListener('click', () => openForm(null));
    byId('tf-ms-form').addEventListener('submit', handleSubmit);
    byId('tf-ms-confirm-delete').addEventListener('click', handleDelete);

    byId('tf-ms-project').addEventListener('change', (event) => {
        state.projectId = event.target.value;
        state.filter = 'all';
        render();
    });

    byId('tf-ms-filters').addEventListener('click', (event) => {
        const button = event.target.closest('button[data-filter]');

        if (!button) return;

        state.filter = button.dataset.filter;
        render();
    });

    document.addEventListener('click', (event) => {
        const closer = event.target.closest('[data-close]');
        const demo = event.target.closest('button[data-demo-message]');

        if (closer) closer.closest('dialog').close();
        if (demo) showToast(demo.dataset.demoMessage);
    });

    document.querySelector('form[data-demo-message]').addEventListener('submit', (event) => {
        event.preventDefault();
        showToast(event.target.dataset.demoMessage);
    });
}


function populateProjects() {
    const select = byId('tf-ms-project');

    listWorkspaceProjects(WORKSPACE_ID).forEach((project) => select.append(new Option(project.name, project.id)));
    select.value = state.projectId;
}


populateProjects();
bindEvents();
render();
