import { getTimeContext } from '../../modules/time-tracking/time-context.js';
import { listTimeEntries } from '../../services/mock/mock-time-entries-service.js';
import { getMembers, getProjects, getTasks } from '../../services/mock/mock-planning-seed.js';
import { getDateKey, todayKey } from '../../modules/dates/date-utils.js';
import { filterEntries, summarizeEntries, summarizeEntries as summarize, groupByWeek, groupByProject, formatHours, percentOf, previousRange, toCsv } from '../../modules/reports/entry-workload-metrics.js';
import { formatDate, formatShortDate } from '../../modules/dates/date-utils.js';
import { isApiMode, call } from '../../api/client.js';
import { escapeHtml as esc } from '../../core/html.js';

const context = getTimeContext();
const WORKSPACE = {name:context?.workspaceName || 'Workspace'};
const CURRENT_USER = {id:context?.memberId,name:context?.name || 'User',role:context?.canViewTeam?'manager':'member'};
const MEMBERS = context ? getMembers(context.workspaceId) : [];
if (context && !MEMBERS.some(member=>member.id===context.memberId)) MEMBERS.push(CURRENT_USER);
const PROJECTS = context ? getProjects(context.workspaceId) : [];
const TASKS = context ? getTasks(context.workspaceId) : [];
const findById = (items,id) => items.find(item=>item.id===id) ?? {name:'Unknown',title:'Unassigned'};
const today = todayKey();
const month = today.slice(0,7);
const RANGES = [
    {id:'current',label:'This month',from:month+'-01',to:today},
    {id:'sample',label:'Nov 1 – Nov 30, 2026',from:'2026-11-01',to:'2026-11-30'}
];

const COLORS = ['#123B31', '#4CAF7B', '#E8934A'];
const allEntries = context?.workspaceId ? listTimeEntries({workspaceId:context.workspaceId,memberId:context.canViewTeam?undefined:context.memberId}).map(entry=>({...entry,date:getDateKey(entry.startedAt),billable:entry.isBillable})) : [];
const byId = (id) => document.getElementById(id);
const state = { rangeId: 'current', projectId: 'all', memberId: 'all', type: 'all', query: '' };
let currentRows = [];


function showToast(message) {
    const toast = byId('toast');

    toast.textContent = message;
    toast.classList.add('is-visible');
    window.setTimeout(() => toast.classList.remove('is-visible'), 3500);
}


function fillSelect(select, options) {
    select.innerHTML = options.map((option) => `<option value="${esc(option.value)}">${esc(option.label)}</option>`).join('');
}


function setupFilters() {
    fillSelect(byId('rangeSelect'), RANGES.map((range) => ({ value: range.id, label: range.label })));
    fillSelect(byId('projectSelect'), [{ value: 'all', label: 'All Projects' }, ...PROJECTS.map((p) => ({ value: p.id, label: p.name }))]);

    // Demo-only permission: managers see all members; others only themselves.
    const members = CURRENT_USER.role === 'manager' ? MEMBERS : MEMBERS.filter((m) => m.id === CURRENT_USER.id);
    const memberOptions = members.map((m) => ({ value: m.id, label: m.name }));

    fillSelect(byId('memberSelect'), CURRENT_USER.role === 'manager' ? [{ value: 'all', label: 'All Members' }, ...memberOptions] : memberOptions);
    state.memberId = byId('memberSelect').value;

    const workspaceName = byId('workspaceName');
    if (workspaceName) workspaceName.textContent = WORKSPACE.name;
    const userName = byId('userName');
    if (userName) userName.textContent = `${CURRENT_USER.name} (demo user)`;
}


function rowText(entry) {
    return [findById(PROJECTS, entry.projectId).name, findById(TASKS, entry.taskId).title, findById(MEMBERS, entry.memberId).name].join(' ');
}


function getFilteredEntries(range) {
    const filtered = filterEntries(allEntries, { from: range.from, to: range.to, projectId: state.projectId, memberId: state.memberId, type: state.type });
    const query = state.query.trim().toLowerCase();

    return filtered.filter((entry) => !query || rowText(entry).toLowerCase().includes(query));
}


function renderKpis(entries, range) {
    const { total, billable, nonBillable } = summarizeEntries(entries);
    const previous = previousRange(range.from, range.to);
    const prevEntries = filterEntries(allEntries, { ...previous, projectId: state.projectId, memberId: state.memberId, type: state.type });
    const prevTotal = summarizeEntries(prevEntries).total;

    byId('kpiTotal').textContent = formatHours(total);
    byId('kpiBillable').textContent = formatHours(billable);
    byId('kpiNonBillable').textContent = formatHours(nonBillable);
    byId('kpiBillablePct').textContent = `${percentOf(billable, total)}% of total`;
    byId('kpiNonBillablePct').textContent = `${percentOf(nonBillable, total)}% of total`;
    byId('kpiCompare').textContent = prevTotal === 0
        ? 'No previous period data to compare'
        : `${total >= prevTotal ? '+' : ''}${Math.round(((total - prevTotal) / prevTotal) * 100)}% vs previous period`;
}


function renderTrend(entries) {
    const weeks = groupByWeek(entries);
    const width = 900;
    const height = 210;
    const left = 44;
    const top = 14;
    const bottom = 34;

    if (weeks.length === 0) {
        byId('trendChart').innerHTML = '<p class="tf-time-empty">No data to chart.</p>';
        byId('trendSummary').textContent = 'No tracked time in this selection.';
        return;
    }

    const maxHours = Math.max(...weeks.map((w) => w.total / 3600));
    const top25 = Math.max(75, Math.ceil(maxHours / 25) * 25);
    const x = (i) => left + (weeks.length < 2 ? (width - left) / 2 : (i / (weeks.length - 1)) * (width - left - 20));
    const y = (seconds) => top + (1 - seconds / 3600 / top25) * (height - top - bottom);
    const points = (key) => weeks.map((w, i) => `${x(i)},${y(w[key])}`);
    const area = `${left},${y(0)} ${points('total').join(' ')} ${x(weeks.length - 1)},${y(0)}`;
    const ticks = Array.from({ length: top25 / 25 + 1 }, (_, n) => n * 25);
    const grid = ticks.map((v) => `<line x1="${left}" x2="${width - 10}" y1="${y(v * 3600)}" y2="${y(v * 3600)}" stroke="#E6DFD3"/><text x="${left - 8}" y="${y(v * 3600) + 4}" font-size="11" text-anchor="end" fill="#64748B">${v}</text>`).join('');
    const dots = (key, color) => weeks.map((w, i) => `<circle cx="${x(i)}" cy="${y(w[key])}" r="4" fill="${color}"/>`).join('');
    const labels = weeks.map((w, i) => `<text x="${x(i)}" y="${height - 10}" font-size="11" text-anchor="middle" fill="#64748B">${formatShortDate(w.date)}</text>`).join('');

    byId('trendChart').innerHTML = `
        <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Weekly total and billable hours">
            ${grid}
            <polygon points="${area}" fill="#4CAF7B" opacity="0.12"/>
            <polyline points="${points('total').join(' ')}" fill="none" stroke="#123B31" stroke-width="2.5"/>
            <polyline points="${points('billable').join(' ')}" fill="none" stroke="#4CAF7B" stroke-width="2.5"/>
            ${dots('total', '#123B31')}${dots('billable', '#4CAF7B')}${labels}
        </svg>`;
    byId('trendSummary').textContent = 'Weekly hours. ' + weeks.map((w) => `Week of ${formatShortDate(w.date)}: ${formatHours(w.total)} total, ${formatHours(w.billable)} billable`).join('; ');
}


function renderDonut(entries) {
    const groups = groupByProject(entries);
    const total = groups.reduce((sum, g) => sum + g.seconds, 0);
    const radius = 50;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    const arcs = groups.map((group, i) => {
        const length = (group.seconds / total) * circumference;
        const arc = `<circle r="${radius}" cx="70" cy="70" fill="none" stroke="${COLORS[i % 3]}" stroke-width="28" stroke-dasharray="${length} ${circumference - length}" stroke-dashoffset="${-offset}" transform="rotate(-90 70 70)"/>`;

        offset += length;
        return arc;
    });

    byId('donutChart').innerHTML = total ? `<svg viewBox="0 0 140 140" width="140" role="img" aria-label="Hours by project">${arcs.join('')}</svg>` : '';
    byId('projectLegend').innerHTML = groups.map((group, i) => `
        <li><span class="tf-time-dot" style="background:${COLORS[i % 3]}"></span>${esc(findById(PROJECTS, group.projectId).name)}
            <strong>${percentOf(group.seconds, total)}% (${formatHours(group.seconds)})</strong></li>`).join('');
}


function renderTable(entries) {
    currentRows = entries.slice().sort((a, b) => a.date.localeCompare(b.date));
    const { total, billable } = summarizeEntries(currentRows);

    byId('entriesBody').innerHTML = currentRows.map((entry) => `
        <tr>
            <td>${formatDate(entry.date)}</td>
            <td>${esc(findById(PROJECTS, entry.projectId).name)}</td>
            <td>${esc(findById(TASKS, entry.taskId).title)}</td>
            <td>${esc(findById(MEMBERS, entry.memberId).name)}</td>
            <td>${formatHours(entry.durationSeconds)}</td>
            <td><span class="tf-time-pill ${entry.billable ? 'is-yes' : 'is-no'}">${entry.billable ? 'Yes' : 'No'}</span></td>
            <td><button type="button" class="tf-time-row-action" aria-label="Entry actions for ${formatDate(entry.date)}">&#8942;</button></td>
        </tr>`).join('');

    byId('footTotal').textContent = formatHours(total);
    byId('footBillable').textContent = `${formatHours(billable)} billable`;
    byId('emptyState').hidden = currentRows.length > 0;
}


function render() {
    const range = RANGES.find((r) => r.id === state.rangeId);
    const entries = getFilteredEntries(range);

    renderKpis(entries, range);
    renderTrend(entries);
    renderDonut(entries);
    renderTable(entries);
}


async function exportLiveCsv() {
    const range = RANGES.find((r) => r.id === state.rangeId);
    const query = { workspaceId: context.workspaceId, from: range.from, to: range.to, groupBy: 'day' };
    const button = byId('exportButton');

    if (state.projectId !== 'all') query.projectId = state.projectId;
    if (state.memberId !== 'all' && context.canViewTeam) query.userId = state.memberId;
    if (state.type === 'billable') query.isBillable = true;
    if (state.type === 'non-billable') query.isBillable = false;
    button.disabled = true;

    try {
        const { blob, fileName } = await call((api) => api.reports.exportTimeCsv(query));
        const link = document.createElement('a');

        link.href = URL.createObjectURL(blob);
        link.download = fileName || `taskflow-time-report-${range.from}-${range.to}.csv`;
        document.body.append(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(link.href);
        showToast('Time report downloaded.');
    } catch (error) {
        showToast(error?.message || 'The export failed. Please try again.');
    } finally {
        button.disabled = false;
    }
}


function exportCsv() {
    if (isApiMode() && context?.workspaceId) return exportLiveCsv();

    const rows = currentRows.map((e) => [e.date, findById(PROJECTS, e.projectId).name, findById(TASKS, e.taskId).title, findById(MEMBERS, e.memberId).name, (e.durationSeconds / 3600).toFixed(2), e.billable ? 'Yes' : 'No']);
    const link = document.createElement('a');

    link.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' }));
    link.download = 'taskflow-time-report-DEMO.csv';
    link.click();
    URL.revokeObjectURL(link.href);
    showToast(`Demo CSV generated with ${rows.length} rows (same as the table).`);
}


function bindEvents() {
    const bindings = { rangeSelect: 'rangeId', projectSelect: 'projectId', memberSelect: 'memberId', typeSelect: 'type' };

    Object.entries(bindings).forEach(([id, key]) => {
        byId(id).addEventListener('change', (event) => {
            state[key] = event.target.value;
            render();
        });
    });

    byId('searchInput')?.addEventListener('input', (event) => {
        state.query = event.target.value;
        render();
    });

    byId('exportButton').addEventListener('click', exportCsv);
    byId('bellButton')?.addEventListener('click', () => showToast(isApiMode() ? 'No new notifications.' : 'Demo only: no real notifications are delivered.'));
    byId('entriesBody').addEventListener('click', (event) => {
        if (event.target.closest('.tf-time-row-action')) {
            showToast(isApiMode() ? 'Entries are edited in Time Tracking, not in this read-only report.' : 'Demo only: entries are edited in Time Tracking, not in this read-only report.');
        }
    });
}


setupFilters();
bindEvents();
render();
