import { projects } from '../../services/mock/workspace-projects.js';
import { tasks } from '../../services/mock/tasks.js';
import { todayKey } from '../../modules/dates/date-utils.js';
import { initAppShell } from '../../core/app-shell.js';

const today = todayKey();
const taskDates = tasks.map((task) => task.dueDate).filter(Boolean).sort();
const initialDate = taskDates.some((date) => date >= today)
    ? today
    : taskDates[Math.floor(taskDates.length / 2)] || today;
const state = {
    date: initialDate,
    view: 'week',
    project: 'all',
    type: 'all',
    showAllUpcoming: false
};
const createdEvents = [];
const byId = (id) => document.getElementById(id);
const projectName = (id) => projects.find((project) => project.id === id)?.name || 'No project';

initAppShell();

function el(tag, className, text) {
    const node = document.createElement(tag);

    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;

    return node;
}

function addDays(key, amount) {
    const date = new Date(`${key}T12:00:00Z`);

    date.setUTCDate(date.getUTCDate() + amount);

    return date.toISOString().slice(0, 10);
}

function monthDates(key) {
    const first = `${key.slice(0, 7)}-01`;
    const weekday = new Date(`${first}T12:00:00Z`).getUTCDay();
    const start = addDays(first, -weekday);

    return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

function weekDates(key) {
    const weekday = new Date(`${key}T12:00:00Z`).getUTCDay();
    const mondayOffset = (weekday + 6) % 7;
    const start = addDays(key, -mondayOffset);

    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

function formatDate(key, options) {
    return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' })
        .format(new Date(`${key}T12:00:00Z`));
}

function allItems() {
    const taskItems = tasks.filter((task) => task.dueDate).map((task) => ({
        ...task,
        kind: 'task',
        date: task.dueDate,
        allDay: true
    }));

    return [...taskItems, ...createdEvents].sort((a, b) => {
        return a.date.localeCompare(b.date) || (a.startAt || '').localeCompare(b.startAt || '');
    });
}

function visibleItems() {
    return allItems().filter((item) => {
        return (state.project === 'all' || item.projectId === state.project)
            && (state.type === 'all' || item.kind === state.type);
    });
}

function dateLabel(key) {
    return formatDate(key, { weekday: 'short', month: 'short', day: 'numeric' });
}

function periodLabel(dates) {
    if (state.view === 'month') {
        return formatDate(state.date, { month: 'long', year: 'numeric' });
    }
    if (state.view === 'day') {
        return formatDate(state.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    }

    return `${dateLabel(dates[0])} – ${dateLabel(dates[6])}`;
}

function movePeriod(direction) {
    if (state.view === 'month') {
        const month = new Date(`${state.date.slice(0, 7)}-01T12:00:00Z`);
        month.setUTCMonth(month.getUTCMonth() + direction);
        state.date = month.toISOString().slice(0, 10);
    } else {
        state.date = addDays(state.date, direction * (state.view === 'week' ? 7 : 1));
    }
    render();
}

function setDate(key, view = state.view) {
    state.date = key;
    state.view = view;
    render();
}

function createItemButton(item, compact = false) {
    const button = el('button', `tf-cal-item tf-cal-item--${item.kind}${compact ? ' is-compact' : ''}`);

    button.type = 'button';
    button.dataset.itemId = item.id;
    button.append(el('span', 'tf-cal-item__dot'), el('span', 'tf-cal-item__title', item.title));
    if (item.kind === 'event' && !item.allDay) {
        const start = item.startAt.slice(11, 16);
        const end = item.endAt.slice(11, 16);
        button.append(el('span', 'tf-cal-event-time', `${formatTime(start)} – ${formatTime(end)}`));
    }
    button.title = `${item.title} · ${projectName(item.projectId)} · ${item.kind === 'task' ? 'Task deadline' : item.eventType || 'Event'}`;
    return button;
}

function formatTime(value) {
    const [hourText, minute] = value.split(':');
    const hour = Number(hourText);

    return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
}

function renderMonth(items) {
    const grid = el('div', 'tf-cal-month-grid');

    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
        .forEach((name) => grid.append(el('div', 'tf-cal-weekday', name)));

    monthDates(state.date).forEach((key) => {
        const cell = el('section', 'tf-cal-month-day');
        const dateButton = el('button', 'tf-cal-date', String(Number(key.slice(-2))));
        const dayItems = items.filter((item) => item.date === key);

        cell.classList.toggle('is-outside', key.slice(0, 7) !== state.date.slice(0, 7));
        cell.classList.toggle('is-today', key === today);
        dateButton.type = 'button';
        dateButton.setAttribute('aria-label', `Open ${formatDate(key, { weekday: 'long', month: 'long', day: 'numeric' })}`);
        dateButton.addEventListener('click', () => setDate(key, 'day'));
        cell.append(dateButton);
        dayItems.slice(0, 2).forEach((item) => cell.append(createItemButton(item, true)));

        if (dayItems.length > 2) {
            const more = el('button', 'tf-cal-more', `+${dayItems.length - 2} more`);
            more.type = 'button';
            more.addEventListener('click', () => setDate(key, 'day'));
            cell.append(more);
        }
        grid.append(cell);
    });

    return grid;
}

function getEventPosition(item) {
    const start = new Date(item.startAt);
    const end = new Date(item.endAt);
    const startMinutes = start.getHours() * 60 + start.getMinutes();
    const endMinutes = end.getHours() * 60 + end.getMinutes();
    const offset = Math.min(11 * 60, Math.max(0, startMinutes - 8 * 60));
    const duration = Math.max(30, endMinutes - startMinutes);

    return {
        top: `${(offset / 60) * 44}px`,
        height: `${Math.min(12 * 44, Math.max(28, (duration / 60) * 44))}px`
    };
}

function renderTimeGrid(dates, items) {
    const wrapper = el('div', 'tf-cal-time-grid');
    const columns = dates.length;
    const header = el('div', 'tf-cal-time-header');

    header.style.setProperty('--day-count', columns);
    header.append(el('span', 'tf-cal-time-gutter'));
    dates.forEach((key) => {
        const heading = el('div', `tf-cal-day-heading${key === today ? ' is-today' : ''}`);
        heading.append(
            el('span', 'tf-cal-day-heading__name', formatDate(key, { weekday: 'short' })),
            el('strong', 'tf-cal-day-heading__date', formatDate(key, { month: 'short', day: 'numeric' }))
        );
        header.append(heading);
    });
    wrapper.append(header);

    const allDay = el('div', 'tf-cal-allday-row');
    allDay.style.setProperty('--day-count', columns);
    allDay.append(el('span', 'tf-cal-time-label', 'All day'));
    dates.forEach((key) => {
        const cell = el('div', 'tf-cal-allday-cell');
        const dayItems = items.filter((item) => item.date === key && item.allDay);
        const limit = dates.length === 1 ? dayItems.length : 2;

        dayItems.slice(0, limit).forEach((item) => cell.append(createItemButton(item, true)));
        if (dayItems.length > limit) {
            const more = el('button', 'tf-cal-more', `+${dayItems.length - limit} more`);

            more.type = 'button';
            more.addEventListener('click', () => setDate(key, 'day'));
            cell.append(more);
        }
        allDay.append(cell);
    });
    wrapper.append(allDay);

    const timeline = el('div', 'tf-cal-timeline');
    timeline.style.setProperty('--day-count', columns);
    const hours = Array.from({ length: 12 }, (_, index) => index + 8);
    const labels = el('div', 'tf-cal-time-labels');
    hours.forEach((hour) => {
        labels.append(el('span', 'tf-cal-time-label', `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`));
    });
    timeline.append(labels);

    dates.forEach((key) => {
        const column = el('div', 'tf-cal-day-column');
        hours.forEach(() => column.append(el('div', 'tf-cal-hour-slot')));
        items.filter((item) => item.date === key && !item.allDay).forEach((item) => {
            const event = createItemButton(item);
            const position = getEventPosition(item);
            event.classList.add('tf-cal-timed-event');
            event.style.top = position.top;
            event.style.height = position.height;
            column.append(event);
        });
        timeline.append(column);
    });
    wrapper.append(timeline);

    return wrapper;
}

function renderMiniCalendar(items) {
    const dates = monthDates(state.date);
    const grid = byId('calendar-mini-grid');
    const marked = new Set(items.map((item) => item.date));
    const names = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

    byId('calendar-mini-title').textContent = formatDate(state.date, { month: 'long', year: 'numeric' });
    grid.replaceChildren(...names.map((name) => el('span', 'tf-cal-mini-weekday', name)));
    dates.forEach((key) => {
        const button = el('button', 'tf-cal-mini-date', String(Number(key.slice(-2))));
        button.type = 'button';
        button.classList.toggle('is-outside', key.slice(0, 7) !== state.date.slice(0, 7));
        button.classList.toggle('is-selected', key === state.date);
        button.classList.toggle('is-today', key === today);
        button.classList.toggle('has-items', marked.has(key));
        button.setAttribute('aria-label', formatDate(key, { weekday: 'long', month: 'long', day: 'numeric' }));
        button.addEventListener('click', () => setDate(key));
        grid.append(button);
    });
}

function renderUpcoming(items) {
    const openItems = items.filter((item) => {
        return item.kind === 'event' || !item.completedAt;
    }).sort((a, b) => a.date.localeCompare(b.date));
    const entries = state.showAllUpcoming ? openItems : openItems.slice(0, 3);
    const list = byId('calendar-upcoming-list');

    list.replaceChildren(...entries.map((item) => {
        const row = el('li');
        const button = createItemButton(item, true);
        const status = item.date < today ? 'Overdue' : item.date === today ? 'Today' : dateLabel(item.date);
        const meta = el('span', 'tf-cal-upcoming-meta', `${status} · ${projectName(item.projectId)}`);

        button.removeAttribute('data-item-id');
        button.append(meta);
        button.addEventListener('click', () => setDate(item.date, 'day'));
        row.append(button);
        return row;
    }));
    byId('calendar-upcoming-empty').hidden = entries.length > 0;
    byId('calendar-upcoming-toggle').textContent = state.showAllUpcoming ? 'Show Less' : 'View All';
    byId('calendar-upcoming-toggle').hidden = openItems.length <= 3;
}

function render() {
    const items = visibleItems();
    const dates = state.view === 'month'
        ? monthDates(state.date)
        : state.view === 'week' ? weekDates(state.date) : [state.date];
    const shown = items.filter((item) => dates.includes(item.date));

    byId('calendar-title').textContent = periodLabel(dates);
    document.querySelectorAll('#calendar-view-switch [data-view]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.view === state.view));
    });
    byId('calendar-view').replaceChildren(
        state.view === 'month' ? renderMonth(shown) : renderTimeGrid(dates, shown)
    );
    byId('calendar-empty').hidden = shown.length > 0;
    renderMiniCalendar(items);
    renderUpcoming(items);
}

function setError(message) {
    byId('calendar-event-error').textContent = message;
}

function openCreateEvent() {
    const form = byId('calendar-event-form');

    form.reset();
    setError('');
    byId('calendar-event-date').value = state.date;
    byId('calendar-event-end-date').value = state.date;
    form.elements.startTime.disabled = false;
    form.elements.endTime.disabled = false;
    byId('calendar-event-dialog').showModal();
    byId('calendar-event-name').focus();
}

function openDetails(id) {
    const item = allItems().find((candidate) => candidate.id === id);

    if (!item) return;
    byId('calendar-details-title').textContent = item.title;
    const rows = [
        ['Type', item.kind === 'task' ? 'Task deadline' : item.eventType || 'Event'],
        ['Date', formatDate(item.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })],
        ['Project', projectName(item.projectId)]
    ];
    if (item.description) rows.push(['Description', item.description]);
    if (!item.allDay) rows.push(['Time', `${item.startAt.slice(11, 16)} – ${item.endAt.slice(11, 16)}`]);
    byId('calendar-details-content').replaceChildren(...rows.flatMap(([label, value]) => [
        el('dt', '', label), el('dd', '', value)
    ]));
    byId('calendar-details-dialog').showModal();
}

function handleCreateEvent(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const allDay = data.has('allDay');
    const startTime = allDay ? '00:00' : data.get('startTime') || '00:00';
    const endTime = allDay ? '23:59' : data.get('endTime') || '23:59';
    const start = new Date(`${data.get('date')}T${startTime}`);
    const end = new Date(`${data.get('endDate')}T${endTime}`);
    const title = String(data.get('title') || '').trim();

    if (!title) {
        setError('Enter an event title.');
        return;
    }
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        setError('The end date and time must be after the start date and time.');
        return;
    }

    createdEvents.push({
        id: `event-${Date.now()}`,
        kind: 'event',
        title,
        description: String(data.get('description') || '').trim(),
        projectId: data.get('projectId'),
        eventType: data.get('eventType'),
        date: data.get('date'),
        startAt: `${data.get('date')}T${startTime}:00`,
        endAt: `${data.get('endDate')}T${endTime}:00`,
        allDay
    });
    state.date = data.get('date');
    state.view = 'week';
    byId('calendar-event-dialog').close();
    byId('calendar-toast').textContent = 'Event added for this session.';
    render();
}

function populateProjects() {
    const projectFilter = byId('calendar-project-filter');
    const eventProject = byId('calendar-event-project');

    projectFilter.append(new Option('All Projects', 'all'));
    projects.forEach((project) => {
        projectFilter.append(new Option(project.name, project.id));
        eventProject.append(new Option(project.name, project.id));
    });
}

function bindEvents() {
    byId('calendar-prev').addEventListener('click', () => movePeriod(-1));
    byId('calendar-next').addEventListener('click', () => movePeriod(1));
    byId('calendar-today').addEventListener('click', () => setDate(today));
    byId('calendar-mini-prev').addEventListener('click', () => {
        const month = new Date(`${state.date.slice(0, 7)}-01T12:00:00Z`);
        month.setUTCMonth(month.getUTCMonth() - 1);
        setDate(month.toISOString().slice(0, 10));
    });
    byId('calendar-mini-next').addEventListener('click', () => {
        const month = new Date(`${state.date.slice(0, 7)}-01T12:00:00Z`);
        month.setUTCMonth(month.getUTCMonth() + 1);
        setDate(month.toISOString().slice(0, 10));
    });
    byId('calendar-view-switch').addEventListener('click', (event) => {
        const button = event.target.closest('[data-view]');
        if (button) setDate(state.date, button.dataset.view);
    });
    byId('calendar-project-filter').addEventListener('change', (event) => {
        state.project = event.target.value;
        render();
    });
    byId('calendar-type-filter').addEventListener('change', (event) => {
        state.type = event.target.value;
        render();
    });
    byId('calendar-upcoming-toggle').addEventListener('click', () => {
        state.showAllUpcoming = !state.showAllUpcoming;
        renderUpcoming(visibleItems());
    });
    byId('calendar-create').addEventListener('click', openCreateEvent);
    byId('calendar-event-form').addEventListener('submit', handleCreateEvent);
    byId('calendar-event-form').elements.allDay.addEventListener('change', (event) => {
        byId('calendar-event-form').elements.startTime.disabled = event.target.checked;
        byId('calendar-event-form').elements.endTime.disabled = event.target.checked;
    });
    document.addEventListener('click', (event) => {
        const item = event.target.closest('[data-item-id]');
        const close = event.target.closest('[data-dialog-close]');

        if (item) openDetails(item.dataset.itemId);
        if (close) close.closest('dialog').close();
    });
}

populateProjects();
bindEvents();
render();
