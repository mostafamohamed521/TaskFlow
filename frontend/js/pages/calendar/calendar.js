import { projects, WORKSPACE_ID, listWorkspaceProjects } from '../../services/mock/workspace-projects.js';
import { isApiMode } from '../../api/client.js';
import { createEvent, updateEvent, deleteEvent, listEvents } from '../../services/mock/calendar-events.js';
import { confirmDialog } from '../../modules/modal-manager.js';
import { buildItems, filterItems, groupByDate, describeWhen, isOpen, TYPE_LABELS } from '../../modules/calendar/calendar-model.js';
import { DEMO_TODAY, addDays, addMonths, startOfWeek, getRange, getMonthGridDates, format, parseKey } from '../../modules/dates/date-utils.js';

const MONTH_CHIP_LIMIT = 1;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const state = { view: 'week', date: DEMO_TODAY, project: 'all', type: 'all', showAll: false, editingId: null, detailsId: null };

const byId = (id) => document.getElementById(id);
const projectName = (id) => projects.find((project) => project.id === id)?.name ?? 'No project';


/* ---------- DOM helpers ---------- */

function el(tag, className, text) {
    const node = document.createElement(tag);

    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;

    return node;
}


let toastTimer;

function showToast(message) {
    const toast = byId('tf-toast');

    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3200);
}


/* ---------- State helpers ---------- */

function getVisibleDates() {
    if (state.view === 'day') return [state.date];
    if (state.view === 'week') return getRange({ start: startOfWeek(state.date), count: 7 });

    return getMonthGridDates(state.date);
}


function shiftPeriod(direction) {
    if (state.view === 'month') state.date = addMonths(state.date, direction);
    if (state.view === 'week') state.date = addDays(state.date, 7 * direction);
    if (state.view === 'day') state.date = addDays(state.date, direction);

    render();
}


function getPeriodLabel() {
    if (state.view === 'month') return format(state.date, { month: 'long', year: 'numeric' });
    if (state.view === 'day') return format(state.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

    const dates = getVisibleDates();

    return `${format(dates[0], { month: 'short', day: 'numeric' })} - ${format(dates[6], { month: 'short', day: 'numeric', year: 'numeric' })}`;
}


function setDate(key, view) {
    state.date = key;
    if (view) state.view = view;

    render();
}


/* ---------- Rendering ---------- */

function createChip(item) {
    const chip = el('button', `tf-chip tf-chip-${item.kind}`);

    chip.type = 'button';
    chip.dataset.itemId = item.id;
    chip.setAttribute('aria-label', `${item.title}, ${TYPE_LABELS[item.kind]}, ${format(item.date, { month: 'long', day: 'numeric' })}`);
    chip.append(el('span', `tf-dot tf-dot-${item.kind}`), el('span', '', item.title));

    return chip;
}


function createCell(key, items) {
    const isOutside = state.view === 'month' && key.slice(0, 7) !== state.date.slice(0, 7);
    const cell = el('div', 'tf-cell');
    const number = el('button', 'tf-cell-number', String(parseKey(key).getUTCDate()));
    const limit = state.view === 'month' ? MONTH_CHIP_LIMIT : 4;

    number.type = 'button';
    number.setAttribute('aria-label', `Open ${format(key, { weekday: 'long', month: 'long', day: 'numeric' })}`);
    number.addEventListener('click', () => setDate(key, 'day'));

    cell.classList.toggle('is-today', key === DEMO_TODAY);
    cell.classList.toggle('is-outside', isOutside);
    cell.append(number);
    if (state.view === 'month') {
        items.slice(0, limit).forEach(item=>cell.append(createChip(item)));
    } else {
        const allDay = el('div','tf-calendar-allday');
        const timed = el('div','tf-calendar-timed');
        const minutes = value => Number(value.slice(11,13))*60+Number(value.slice(14,16));
        const displayed = [...items.filter(item=>item.allDay).slice(0,2),...items.filter(item=>!item.allDay).slice(0,4)];
        for(const item of displayed) {
            const chip=createChip(item);
            if(item.allDay) {
                allDay.append(chip);
                continue;
            }
            const start=item.startAt.slice(0,10)===key?minutes(item.startAt):0;
            const end=item.endAt.slice(0,10)===key?minutes(item.endAt):1440;
            const displayStart=Math.max(8*60,Math.min(18*60-25,start));
            chip.style.top=`${(displayStart-8*60)/6}%`;
            chip.style.minHeight=`${Math.max(25,Math.min(end-displayStart,18*60-displayStart))/6}%`;
            chip.append(el('small','',describeWhen(item)));
            timed.append(chip);
        }
        cell.append(allDay,timed);
    }

    if (items.length > limit) {
        const more = el('button', 'tf-more', `+${items.length - limit} more`);

        more.type = 'button';
        more.addEventListener('click', () => setDate(key, 'day'));
        cell.append(more);
    }

    return cell;
}


function renderGrid(dates, grouped) {
    const region = byId('tf-grid-region');
    const headings = state.view === 'day' ? [format(state.date, { weekday: 'long' })] : state.view === 'week' ? dates.map(key => format(key,{weekday:'short',month:'short',day:'numeric'})) : WEEKDAYS;

    region.dataset.view = state.view;
    region.style.setProperty('--cols', headings.length);

    byId('tf-weekdays').replaceChildren(...headings.map((name) => el('div', '', name)));
    byId('tf-grid').replaceChildren(...dates.map((key) => createCell(key, grouped[key] ?? [])));
}


function renderAgenda(dates, grouped) {
    const rows = dates.filter((key) => grouped[key]).map((key) => {
        const row = el('li');
        const list = el('div');

        grouped[key].forEach((item) => list.append(createChip(item)));
        row.append(el('span', 'tf-agenda-date', format(key, { month: 'short', day: 'numeric' })), list);

        return row;
    });

    byId('tf-agenda').replaceChildren(...rows);
}


function renderEmptyState(hasItems) {
    const filtered = state.project !== 'all' || state.type !== 'all';

    byId('tf-empty').hidden = hasItems;
    byId('tf-empty-title').textContent = filtered ? 'No matching items' : 'No events';
    byId('tf-empty-text').textContent = filtered
        ? 'No deadlines, milestones or events match these filters in this period.'
        : 'Nothing is scheduled in this period. Use Create Event to add one.';
    byId('tf-reset-filters').hidden = !filtered;
}


function renderMiniCalendar(items) {
    const dates = getMonthGridDates(state.date);
    const withItems = new Set(items.map((item) => item.date));
    const head = el('tr');
    const body = [];

    ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].forEach((name) => {
        const th = el('th', '', name);

        th.scope = 'col';
        head.append(th);
    });

    for (let index = 0; index < dates.length; index += 7) {
        const row = el('tr');

        dates.slice(index, index + 7).forEach((key) => {
            const cell = el('td');
            const button = el('button', 'tf-mini-day', String(parseKey(key).getUTCDate()));
            const label = format(key, { weekday: 'long', month: 'long', day: 'numeric' });

            button.type = 'button';
            button.setAttribute('aria-label', withItems.has(key) ? `${label}, has items` : label);
            button.classList.toggle('is-outside', key.slice(0, 7) !== state.date.slice(0, 7));
            button.classList.toggle('is-selected', key === state.date);
            button.classList.toggle('is-today', key === DEMO_TODAY);
            if (key === state.date) button.setAttribute('aria-current', 'date');
            button.addEventListener('click', () => setDate(key));
            cell.append(button);
            row.append(cell);
        });

        body.push(row);
    }

    byId('tf-mini-title').textContent = format(state.date, { month: 'long', year: 'numeric' });
    byId('tf-mini-table').replaceChildren(el('thead'), el('tbody'));
    byId('tf-mini-table').tHead.append(head);
    byId('tf-mini-table').tBodies[0].append(...body);
}


function describeUpcoming(item) {
    if (item.kind === 'task') {
        const due = item.date === DEMO_TODAY ? 'Due Today' : `Due ${format(item.date, { month: 'short', day: 'numeric' })}`;

        return `${due} \u2022 ${projectName(item.projectId)}`;
    }

    if (item.kind === 'milestone') return `Milestone \u2022 ${projectName(item.projectId)}`;

    return `${format(item.date, { month: 'short', day: 'numeric' })} \u2022 ${describeWhen(item).split(' - ')[0]}`;
}


function renderUpcoming(allItems) {
    const upcoming = filterItems(allItems, state).filter((item) => item.date >= DEMO_TODAY && isOpen(item));
    const shown = state.showAll ? upcoming : upcoming.slice(0, 3);
    const rows = shown.map((item) => {
        const row = el('li');
        const button = el('button', 'tf-upcoming-item');
        const text = el('span');

        button.type = 'button';
        button.dataset.itemId = item.id;
        text.append(el('span', 'tf-upcoming-title', item.title), el('span', 'tf-upcoming-meta', describeUpcoming(item)));
        button.append(el('span', `tf-dot tf-dot-${item.kind}`), text);
        row.append(button);

        return row;
    });

    byId('tf-upcoming-list').replaceChildren(...(rows.length ? rows : [el('li', 'tf-upcoming-meta', 'No open upcoming items.')]));
    byId('tf-view-all').dataset.total = upcoming.length;
}


function render() {
    const allItems = buildItems();
    const dates = getVisibleDates();
    const visible = filterItems(allItems, state).filter((item) => dates.includes(item.date));
    const grouped = groupByDate(visible);

    document.querySelectorAll('#tf-view-switch button').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.view === state.view));
    });

    byId('tf-period-label').textContent = getPeriodLabel();
    renderGrid(dates, grouped);
    renderAgenda(dates, grouped);
    renderEmptyState(visible.length > 0);
    renderMiniCalendar(filterItems(allItems, state));
    renderUpcoming(allItems);
}


/* ---------- Details dialog ---------- */

function openDetails(itemId) {
    const item = buildItems().find((candidate) => candidate.id === itemId);
    const sources = { task: 'Task deadline (Tasks data)', milestone: 'Milestone (scheduling data)', event: 'Calendar event' };
    const rows = [
        ['Type', TYPE_LABELS[item.kind]],
        ['Date', format(item.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })],
        ['Time', describeWhen(item)],
        ['Project', projectName(item.projectId)],
        ['Source', sources[item.kind]]
    ];

    if (item.kind === 'task') rows.push(['Status', item.status === 'done' ? 'Done' : 'Open']);
    if (item.category) rows.push(['Event type', item.category]);
    if (item.location) rows.push(['Location', item.location]);
    if (item.description) rows.push(['Notes', item.description]);

    byId('tf-details-title').textContent = item.title;
    byId('tf-details-body').replaceChildren(...rows.flatMap(([term, value]) => [el('dt', '', term), el('dd', '', value)]));
    state.detailsId = item.kind === 'event' ? item.id : null;
    byId('tf-details-actions').hidden = item.kind !== 'event';
    byId('tf-details-dialog').showModal();
}


/* ---------- Create event form ---------- */

function setError(field, message) {
    const input = byId(`tf-event-${field}`);

    byId(`tf-error-${field}`).textContent = message;
    input.setAttribute('aria-invalid', String(Boolean(message)));
}


function validateEventForm(values) {
    const errors = {
        title: values.title.trim() ? '' : 'Enter a title for the event.',
        date: values.date ? '' : 'Choose a date for the event.',
        end: values.endDate && values.endDate >= values.date && (values.allDay || (values.start && values.end && (values.endDate > values.date || values.end > values.start))) ? '' : 'End must be after the start.'
    };

    Object.entries(errors).forEach(([field, message]) => setError(field, message));

    return !Object.values(errors).some(Boolean);
}


function handleCreateSubmit(event) {
    event.preventDefault();

    const data = new FormData(event.target);
    const values = { title: data.get('title'), date: data.get('date'), start: data.get('start'), end: data.get('end'), endDate: data.get('endDate'), allDay: data.has('allDay') };

    if (!validateEventForm(values)) return;

    const payload = {
        projectId: data.get('projectId'),
        title: values.title.trim(),
        startAt: `${values.date}T${values.start || '00:00'}:00`,
        endAt: `${values.endDate || values.date}T${values.end || '00:00'}:00`,
        allDay: values.allDay,
        description: String(data.get('description') || '').trim(), category: data.get('type'), location: String(data.get('location') || '').trim()
    };
    const editing = state.editingId;

    if (editing) updateEvent(editing, payload);
    else createEvent(payload);

    state.editingId = null;
    event.target.reset();
    byId('tf-create-dialog').close();
    setDate(values.date);
    render();
    showToast(isApiMode() ? 'Event saved.' : 'Event saved in this browser (demo data).');
}


function setDialogMode(editing) {
    byId('tf-create-heading').textContent = editing ? 'Edit Event' : 'Create Event';
    byId('tf-create-intro').textContent = editing ? 'Update the details of this event.' : 'Add a meeting, reminder, or other event to your calendar.';
    byId('tf-create-submit').textContent = editing ? 'Save Changes' : 'Create Event';
    /* The API fixes an event's project at creation time, so the project can only be chosen for new events. */
    byId('tf-event-project').disabled = Boolean(editing) && isApiMode();
}


function openCreateDialog() {
    ['title', 'date', 'end'].forEach((field) => setError(field, ''));
    const form = byId('tf-create-form');
    state.editingId = null;
    form.reset();
    setDialogMode(false);
    form.elements.date.value = state.date;
    form.elements.endDate.value = state.date;
    form.elements.allDay.dispatchEvent(new Event('change'));
    byId('tf-create-dialog').showModal();
    byId('tf-event-title').focus();
}


function openEditDialog(id) {
    const found = listEvents().find((candidate) => candidate.id === id);

    if (!found) return;

    ['title', 'date', 'end'].forEach((field) => setError(field, ''));
    const form = byId('tf-create-form');
    form.reset();
    state.editingId = found.id;
    setDialogMode(true);
    form.elements.title.value = found.title;
    form.elements.description.value = found.description || '';
    form.elements.date.value = found.startAt.slice(0, 10);
    form.elements.endDate.value = found.endAt.slice(0, 10);
    form.elements.start.value = found.allDay ? '10:00' : found.startAt.slice(11, 16);
    form.elements.end.value = found.allDay ? '11:00' : found.endAt.slice(11, 16);
    form.elements.allDay.checked = Boolean(found.allDay);
    form.elements.projectId.value = found.projectId || '';
    form.elements.location.value = found.location || '';

    if (found.category && [...form.elements.type.options].some((option) => option.value === found.category || option.text === found.category)) form.elements.type.value = found.category;

    form.elements.allDay.dispatchEvent(new Event('change'));
    byId('tf-create-dialog').showModal();
    byId('tf-event-title').focus();
}


async function handleDeleteEvent() {
    const id = state.detailsId;
    const found = id && listEvents().find((candidate) => candidate.id === id);

    if (!found) return;

    /* A modal <dialog> sits in the browser's top layer above the confirm overlay, so close it first. */
    byId('tf-details-dialog').close();

    const confirmed = await confirmDialog({ title: 'Delete this event?', body: `"${found.title}" will be removed from the calendar. This cannot be undone.`, confirmText: 'Delete event', danger: true });

    if (!confirmed) {
        openDetails(id);

        return;
    }

    deleteEvent(id);
    state.detailsId = null;
    render();
    showToast('Event deleted.');
}


/* ---------- Setup ---------- */

function populateProjectOptions() {
    const filter = byId('tf-filter-project');
    const form = byId('tf-event-project');

    filter.append(new Option('All Projects', 'all'));
    listWorkspaceProjects(WORKSPACE_ID).forEach((project) => {
        filter.append(new Option(project.name, project.id));
        form.append(new Option(project.name, project.id));
    });
}


function resetFilters() {
    state.project = 'all';
    state.type = 'all';
    byId('tf-filter-project').value = 'all';
    byId('tf-filter-type').value = 'all';

    render();
}


function handleViewAll() {
    const total = Number(byId('tf-view-all').dataset.total);

    if (total <= 3) {
        showToast(`All ${total} open upcoming items are already shown.`);
        return;
    }

    state.showAll = !state.showAll;
    render();
}


function handleKeyboard(event) {
    const tag = event.target.tagName;

    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) || document.querySelector('dialog[open]')) return;
    if (event.key === 'ArrowLeft') shiftPeriod(-1);
    if (event.key === 'ArrowRight') shiftPeriod(1);
    if (event.key.toLowerCase() === 't') setDate(DEMO_TODAY);
}


function bindEvents() {
    byId('tf-prev').addEventListener('click', () => shiftPeriod(-1));
    byId('tf-next').addEventListener('click', () => shiftPeriod(1));
    byId('tf-mini-prev').addEventListener('click', () => setDate(addMonths(state.date, -1)));
    byId('tf-mini-next').addEventListener('click', () => setDate(addMonths(state.date, 1)));
    byId('tf-today').addEventListener('click', () => setDate(DEMO_TODAY));
    byId('tf-view-all').addEventListener('click', handleViewAll);
    byId('tf-reset-filters').addEventListener('click', resetFilters);
    byId('tf-create-event').addEventListener('click', openCreateDialog);
    byId('tf-create-form').addEventListener('submit', handleCreateSubmit);
    byId('tf-details-edit').addEventListener('click', () => {
        const id = state.detailsId;

        byId('tf-details-dialog').close();
        if (id) openEditDialog(id);
    });
    byId('tf-details-delete').addEventListener('click', handleDeleteEvent);
    document.addEventListener('keydown', handleKeyboard);
    const form = byId('tf-create-form');
    form.elements.allDay.addEventListener('change', () => {
        for (const input of [form.elements.start, form.elements.end]) {
            input.disabled = form.elements.allDay.checked;
            input.closest('label').hidden = input.disabled;
        }
    });
    if (new URLSearchParams(location.search).get('event') === 'create') openCreateDialog();

    byId('tf-view-switch').addEventListener('click', (event) => {
        const button = event.target.closest('button[data-view]');

        if (button) setDate(state.date, button.dataset.view);
    });

    byId('tf-filter-project').addEventListener('change', (event) => {
        state.project = event.target.value;
        render();
    });

    byId('tf-filter-type').addEventListener('change', (event) => {
        state.type = event.target.value;
        render();
    });

    document.addEventListener('click', (event) => {
        const chip = event.target.closest('[data-item-id]');
        const closer = event.target.closest('[data-close]');
        const demo = event.target.closest('button[data-demo-message]');

        if (chip) openDetails(chip.dataset.itemId);
        if (closer) closer.closest('dialog').close();
        if (demo) showToast(demo.dataset.demoMessage);
    });

    document.querySelector('form[data-demo-message]')?.addEventListener('submit', (event) => {
        event.preventDefault();
        showToast(event.target.dataset.demoMessage);
    });
}


populateProjectOptions();
bindEvents();
render();

/* API mode: the created event's server id arrives after the save; redraw so the chip opens the saved event. */
window.addEventListener('tf:calendar-change', () => render());
