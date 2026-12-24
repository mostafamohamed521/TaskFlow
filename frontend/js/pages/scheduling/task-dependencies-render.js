import { formatDisplayDate } from '../../modules/dates/ahd-date-utils.js';
import { DEPENDENCY_TYPES } from '../../modules/dependencies/dependency-graph.js';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';


function createIcon(iconName) {
    const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
    const use = document.createElementNS(SVG_NAMESPACE, 'use');

    use.setAttribute('href', `#i-${iconName}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.appendChild(use);

    return svg;
}


function createElement(tagName, className, text) {
    const element = document.createElement(tagName);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}


function createActionButton(action, dependency, label, iconName, isReadOnly) {
    const button = createElement('button', 'tf-dep-icon-button');

    button.type = 'button';
    button.dataset.action = action;
    button.dataset.id = dependency.id;
    button.disabled = isReadOnly;
    button.setAttribute('aria-label', label);
    button.title = isReadOnly ? 'Not available in view-only mode' : label;
    button.appendChild(createIcon(iconName));

    return button;
}


function createDependencyRow(dependency, getTaskTitle, isReadOnly) {
    const row = createElement('tr');
    const idCell = createElement('th', '', dependency.id);
    const typeCell = createElement('td');
    const typePill = createElement('span', `tf-dep-pill tf-dep-pill-${dependency.type.toLowerCase()}`, DEPENDENCY_TYPES[dependency.type]);
    const createdCell = createElement('td');
    const createdTime = createElement('time', '', formatDisplayDate(dependency.createdOn));
    const actionsCell = createElement('td');
    const actions = createElement('div', 'tf-dep-actions');
    const pairLabel = `${getTaskTitle(dependency.predecessorTaskId)} to ${getTaskTitle(dependency.successorTaskId)}`;

    idCell.scope = 'row';
    typeCell.appendChild(typePill);
    if (dependency.createdOn) createdTime.dateTime = dependency.createdOn;
    createdCell.appendChild(createdTime);
    actions.append(
        createActionButton('edit', dependency, `Edit dependency ${pairLabel}`, 'pencil', isReadOnly),
        createActionButton('remove', dependency, `Remove dependency ${pairLabel}`, 'trash', isReadOnly)
    );
    actionsCell.appendChild(actions);

    row.append(
        idCell,
        createElement('td', '', getTaskTitle(dependency.predecessorTaskId)),
        createElement('td', '', getTaskTitle(dependency.successorTaskId)),
        typeCell,
        createdCell,
        actionsCell
    );

    return row;
}


export function renderDependencyTable(tbody, dependencies, getTaskTitle, isReadOnly) {
    const rows = dependencies.map((dependency) => {
        return createDependencyRow(dependency, getTaskTitle, isReadOnly);
    });

    tbody.replaceChildren(...rows);
}


export function renderProjectSelect(select, projects, selectedProjectId) {
    const options = projects.map((project) => {
        const option = createElement('option', '', project.name);

        option.value = project.id;
        option.selected = project.id === selectedProjectId;

        return option;
    });

    select.replaceChildren(...options);
}


export function renderTaskSelect(select, tasks, selectedTaskId) {
    const placeholder = createElement('option', '', 'Select a task');
    const options = tasks.map((task) => {
        const option = createElement('option', '', task.title);

        option.value = task.id;

        return option;
    });

    placeholder.value = '';
    select.replaceChildren(placeholder, ...options);
    select.value = selectedTaskId || '';
}


export function renderTypeSelect(select, selectedType) {
    const options = Object.entries(DEPENDENCY_TYPES).map(([value, label]) => {
        const option = createElement('option', '', label);

        option.value = value;

        return option;
    });

    select.replaceChildren(...options);
    select.value = selectedType;
}
