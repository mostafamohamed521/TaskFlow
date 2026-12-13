import { formatDisplayDate } from '../../modules/dates/ahd-date-utils.js';
import { STATUS_LABELS } from '../../modules/milestones/milestone-metrics.js';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';


function createIcon(iconName, className) {
    const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
    const use = document.createElementNS(SVG_NAMESPACE, 'use');

    use.setAttribute('href', `#i-${iconName}`);
    svg.setAttribute('aria-hidden', 'true');

    if (className) {
        svg.setAttribute('class', className);
    }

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


function createActionButton(action, milestoneId, label, iconName) {
    const button = createElement('button', 'tf-ms-icon-button');

    button.type = 'button';
    button.dataset.action = action;
    button.dataset.id = milestoneId;
    button.setAttribute('aria-label', label);
    button.title = label;
    button.appendChild(createIcon(iconName));

    return button;
}


function createTitleCell(row) {
    const cell = createElement('th', 'tf-ms-title-cell');

    cell.colSpan = 2;
    const wrapper = createElement('div', 'tf-ms-title-wrap');
    const textBlock = createElement('div');
    const title = createElement('span', 'tf-ms-milestone-title', row.milestone.title);
    const description = createElement('span', 'tf-ms-milestone-description', row.milestone.description);

    cell.scope = 'row';
    wrapper.appendChild(createIcon('diamond', `tf-ms-diamond tf-ms-diamond-${row.tone}`));
    textBlock.append(title, description);

    wrapper.appendChild(textBlock);
    cell.appendChild(wrapper);

    return cell;
}


function createDueDateCell(row) {
    const cell = createElement('td', 'tf-ms-date-cell');
    const time = createElement('time', '', formatDisplayDate(row.milestone.dueDate));

    time.dateTime = row.milestone.dueDate;
    cell.append(createIcon('cal'), time);

    return cell;
}


function createStatusCell(row) {
    const cell = createElement('td');
    const pill = createElement('span', `tf-ms-pill tf-ms-pill-${row.status}`, STATUS_LABELS[row.status]);

    cell.appendChild(pill);

    return cell;
}


function createProgressCell(row) {
    const cell = createElement('td');
    const wrapper = createElement('div', 'tf-ms-progress-wrap');
    const value = createElement('span', 'tf-ms-progress-value', `${row.progressPercent}%`);
    const bar = createElement('div', `tf-ms-bar tf-ms-bar-${row.status}`);
    const fill = createElement('span', 'tf-ms-bar-fill');

    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', `${row.milestone.title} progress`);
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', String(row.progressPercent));
    fill.style.width = `${row.progressPercent}%`;
    bar.appendChild(fill);
    wrapper.append(value, bar);
    cell.appendChild(wrapper);

    return cell;
}


function createLinkedTasksCell(row) {
    const cell = createElement('td', 'tf-ms-tasks-cell');
    const count = row.milestone.linkedTaskIds.length;
    const noun = count === 1 ? 'task' : 'tasks';
    const button = createElement('button', 'tf-ms-link-button', `${count} ${noun}`);

    button.type = 'button';
    button.dataset.action = 'edit';
    button.dataset.id = row.milestone.id;
    button.setAttribute('aria-label', `Edit linked tasks for ${row.milestone.title}`);
    cell.appendChild(button);

    return cell;
}


function createActionsCell(row) {
    const cell = createElement('td');
    const wrapper = createElement('div', 'tf-ms-actions');

    wrapper.append(
        createActionButton('edit', row.milestone.id, `Edit ${row.milestone.title}`, 'pencil'),
        createActionButton('delete', row.milestone.id, `Delete ${row.milestone.title}`, 'trash')
    );
    cell.appendChild(wrapper);

    return cell;
}


function createMilestoneRow(row) {
    const tableRow = createElement('tr');

    tableRow.append(
        createTitleCell(row),
        createDueDateCell(row),
        createStatusCell(row),
        createProgressCell(row),
        createLinkedTasksCell(row),
        createActionsCell(row)
    );

    return tableRow;
}


export function renderTable(rows, tbody) {
    tbody.replaceChildren(...rows.map(createMilestoneRow));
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


export function renderSummary(summary, elements) {
    const circumference = 2 * Math.PI * 44;
    const dashLength = (summary.overallPercent / 100) * circumference;
    const noun = summary.total === 1 ? 'milestone' : 'milestones';

    elements.donut.setAttribute('aria-label', `Project progress ${summary.overallPercent} percent`);
    elements.donut.replaceChildren();
    elements.donut.insertAdjacentHTML('beforeend', `
        <svg viewBox="0 0 110 110" aria-hidden="true">
            <circle class="tf-ms-donut-track" cx="55" cy="55" r="44"></circle>
            <circle class="tf-ms-donut-value" cx="55" cy="55" r="44"
                stroke-dasharray="${dashLength} ${circumference}"
                transform="rotate(-90 55 55)"></circle>
        </svg>
    `);
    elements.donut.appendChild(createElement('span', 'tf-ms-donut-label', `${summary.overallPercent}%`));

    elements.count.textContent = `${summary.completedCount} of ${summary.total} ${noun} completed`;
    elements.barFill.style.width = `${summary.overallPercent}%`;
    elements.bar.setAttribute('aria-valuenow', String(summary.overallPercent));
}


export function renderBanner(message, elements) {
    elements.banner.dataset.tone = message.tone;
    elements.title.textContent = message.title;
    elements.text.textContent = message.text;
}


export function renderTaskOptions(container, tasks, selectedIds) {
    const items = tasks.map((task) => {
        const label = createElement('label', 'tf-ms-task-option');
        const checkbox = createElement('input');
        const name = createElement('span', 'tf-ms-task-name', task.title);
        const status = createElement('span', 'tf-ms-task-status', task.status.replace('_', ' '));

        checkbox.type = 'checkbox';
        checkbox.name = 'linkedTaskIds';
        checkbox.value = task.id;
        checkbox.checked = selectedIds.includes(task.id);
        label.append(checkbox, name, status);

        return label;
    });

    container.replaceChildren(...items);
}
