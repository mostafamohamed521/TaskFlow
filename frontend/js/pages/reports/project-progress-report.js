import { projects } from '../../services/mock/workspace-projects.js';
import { tasks as sourceTasks } from '../../services/mock/tasks.js';
import { milestones } from '../../services/mock/milestones.js';
import { buildReport, buildCsv, DATE_RANGES, STATUS_KEYS, STATUS_LABELS } from '../../modules/reports/project-progress-metrics.js';
import {format,formatShortDate,listDateKeys} from '../../modules/dates/date-utils.js';
import { isApiMode } from '../../api/client.js';

const RING_LENGTH = 351.86;
const DONUT_RADIUS = 42.5;
const DONUT_LENGTH = 2 * Math.PI * DONUT_RADIUS;
const SVG_NS = 'http://www.w3.org/2000/svg';
const EXPORT_FILE_NAME = 'taskflow-project-progress-DEMO.csv';

const authorizedProjects = projects;
const tasks = sourceTasks.map((task) => ({
    ...task,
    status: task.completedAt ? 'done' : task.dueDate < '2026-11-12' ? 'todo' : 'in_progress'
}));
const state = { projectId: 'all', status: 'all', rangeId: DATE_RANGES[0].id };
let currentReport = null;

const byId = (id) => document.getElementById(id);
const percentText = (value) => (value === null ? 'N/A' : `${value}%`);


/* ---------- DOM helpers ---------- */

function el(tag, className, text) {
    const node = document.createElement(tag);

    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;

    return node;
}


function svgEl(tag, attributes = {}) {
    const node = document.createElementNS(SVG_NS, tag);

    Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));

    return node;
}


function icon(id) {
    const svg = svgEl('svg', { class: 'tf-icon', 'aria-hidden': 'true' });

    svg.append(svgEl('use', { href: `#${id}` }));

    return svg;
}


let toastTimer;

function showToast(message) {
    const toast = byId('tf-toast');

    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3600);
}


/* ---------- Links to other TaskFlow pages ---------- */

function tasksUrl(projectId, status) {
    const params = new URLSearchParams();

    if (projectId !== 'all') params.set('project', projectId);
    if (status) params.set('status', status);

    const query = params.toString();

    return `../tasks/index.html${query ? `?${query}` : ''}`;
}


function projectUrl(projectId) {
    return `../projects/overview.html?project=${projectId}`;
}


/* ---------- Rendering ---------- */

function renderCompletion(report) {
    const { totals, completionPercent } = report;
    const offset = RING_LENGTH * (1 - (completionPercent ?? 0) / 100);

    byId('tf-pr-percent').textContent = percentText(completionPercent);
    byId('tf-pr-ring-text').textContent = percentText(completionPercent);
    byId('tf-pr-ring').style.strokeDashoffset = String(offset);
    byId('tf-pr-completed-text').textContent = totals.total === 0
        ? 'No tasks in this view'
        : `${totals.completed} / ${totals.total} Tasks Completed`;
}


function renderDonut(report) {
    const donut = byId('tf-pr-donut');
    const group = svgEl('g', { transform: 'rotate(-90 56 56)' });
    let offset = 0;

    group.append(svgEl('circle', { class: 'tf-pr-seg-track', cx: 56, cy: 56, r: DONUT_RADIUS }));

    report.distribution.filter((item) => item.count > 0).forEach((item) => {
        const length = DONUT_LENGTH * (item.count / report.totals.total);

        group.append(svgEl('circle', {
            class: `tf-pr-seg-${item.key}`,
            cx: 56,
            cy: 56,
            r: DONUT_RADIUS,
            'stroke-dasharray': `${length} ${DONUT_LENGTH - length}`,
            'stroke-dashoffset': -offset
        }));

        offset += length;
    });

    donut.replaceChildren(group);
    donut.setAttribute('aria-label', `Task status distribution: ${report.distribution.map((item) => `${STATUS_LABELS[item.key]} ${item.count}`).join(', ')}`);
}


function renderLegend(report) {
    const rows = report.distribution.map((item) => {
        const row = el('li');
        const detail = item.percent === null ? `${item.count} (N/A)` : `${item.count} (${item.percent}%)`;

        row.append(el('span', `tf-pr-dot is-${item.key}`), el('span', '', STATUS_LABELS[item.key]), el('span', '', detail));

        return row;
    });

    byId('tf-pr-legend').replaceChildren(...rows);
}


function renderMilestones({ milestones: summary }) {
    const progress = byId('tf-pr-ms-progress');

    byId('tf-pr-ms-percent').textContent = percentText(summary.percent);
    byId('tf-pr-ms-bar').style.width = `${summary.percent ?? 0}%`;
    byId('tf-pr-ms-count').textContent = summary.total === 0
        ? 'No milestones for the selected projects'
        : `${summary.completed} / ${summary.total} Milestones Completed`;

    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', '100');
    if (summary.percent === null) progress.removeAttribute('aria-valuenow');
    else progress.setAttribute('aria-valuenow', String(summary.percent));

    const items = summary.upcoming.map((milestone) => {
        const row = el('li');
        const date = el('time', '', format(milestone.dueDate, { month: 'short', day: 'numeric', year: 'numeric' }));

        date.dateTime = milestone.dueDate;
        row.title = milestone.projectName;
        row.append(icon('i-calendar'), date, el('span', '', `\u2013 ${milestone.title}`));

        return row;
    });

    byId('tf-pr-upcoming').replaceChildren(...(items.length ? items : [el('li', '', 'No milestones due in the next 30 days.')]));
}


function createCountCell(projectId, status, count) {
    const cell = el('td');
    const link = el('a', '', String(count));

    link.href = tasksUrl(projectId, status);
    link.setAttribute('aria-label', `${count} ${status ? STATUS_LABELS[status].toLowerCase() : 'total'} tasks, open task list`);
    cell.append(link);

    return cell;
}


function createCompletionCell(percent, name) {
    const cell = el('td');

    if (percent === null) {
        cell.textContent = 'N/A';

        return cell;
    }

    const wrapper = el('div', 'tf-pr-comp');
    const bar = el('div', 'tf-pr-bar');
    const fill = el('span');

    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', `${name} completion`);
    bar.setAttribute('aria-valuenow', String(percent));
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    fill.style.width = `${percent}%`;
    bar.append(fill);
    wrapper.append(bar, el('span', '', `${percent}%`));
    cell.append(wrapper);

    return cell;
}


function createRow({ project, counts, percent, milestones: ms }) {
    const row = el('tr');
    const nameCell = el('td');
    const nameLink = el('a', 'tf-pr-project');
    const openCell = el('td');
    const openLink = el('a', 'tf-pr-open');

    nameLink.href = projectUrl(project.id);
    nameLink.append(el('span', 'tf-pr-dot'), project.name);
    nameCell.append(nameLink);

    openLink.href = projectUrl(project.id);
    openLink.setAttribute('aria-label', `Open ${project.name} overview`);
    openLink.append(icon('i-right'));
    openCell.append(openLink);

    row.append(
        nameCell,
        createCountCell(project.id, null, counts.total),
        createCountCell(project.id, 'completed', counts.completed),
        createCountCell(project.id, 'in_progress', counts.in_progress),
        createCountCell(project.id, 'pending', counts.pending),
        createCountCell(project.id, 'overdue', counts.overdue),
        createCompletionCell(percent, project.name),
        el('td', '', `${ms.completed} / ${ms.total}`),
        openCell
    );

    return row;
}


function renderEmptyState(report) {
    const isEmpty = report.rows.length === 0;
    const statusLabel = STATUS_LABELS[state.status]?.toLowerCase();

    document.querySelector('.tf-pr-scroll').hidden = isEmpty;
    byId('tf-pr-empty').hidden = !isEmpty;
    byId('tf-pr-empty-title').textContent = state.status === 'all' ? 'No tasks in this period' : 'No matching tasks';
    byId('tf-pr-empty-text').textContent = state.status === 'all'
        ? `No tasks are due between ${report.range.label}. Try another date range.`
        : `No ${statusLabel} tasks fall within ${report.range.label}.`;
}


function renderCallout(report) {
    const count = report.totals.overdue;
    const link = byId('tf-pr-callout-link');

    byId('tf-pr-callout').classList.toggle('is-clear', count === 0);
    byId('tf-pr-callout-icon').textContent = count === 0 ? '\u2713' : '!';
    byId('tf-pr-callout-title').textContent = count === 0 ? 'No Overdue Tasks' : `${count} Overdue ${count === 1 ? 'Task' : 'Tasks'}`;
    byId('tf-pr-callout-text').textContent = count === 0
        ? 'Every task in this view is on schedule.'
        : 'Review and update the overdue tasks to keep your projects on track.';
    link.textContent = count === 0 ? 'View Tasks' : 'View Overdue Tasks';
    link.href = tasksUrl(state.projectId, count === 0 ? null : 'overdue');
}


function renderLiveSummary(report) {
    const { totals, rows } = report;

    byId('tf-pr-live').textContent = totals.total === 0
        ? `No tasks match these filters for ${report.range.label}.`
        : `Showing ${totals.total} tasks across ${rows.length} ${rows.length === 1 ? 'project' : 'projects'}. Overall completion ${percentText(report.completionPercent)}. ${totals.overdue} overdue.`;
}


function renderProgressTrend(report) {
    const range = DATE_RANGES.find(range=>range.id===state.rangeId);
    const days = listDateKeys(range.start,range.end);
    const ticks = days.filter((_,i)=>i===days.length-1 || i%Math.ceil(days.length/4)===0);
    const area = document.getElementById('tf-pr-trend-chart');
    if (!report.rows.length || ticks.length<2) {
        area.textContent='No progress data for this selection.';
        return;
    }
    const width=900,height=170;
    const x=i=>52+i*(width-78)/(ticks.length-1);
    const y=percent=>15+112*(1-percent/100);
    const colors=['#03732d','#73ad75','#db7c27','#386caa','#8151a9'];
    const node=(tag,attrs,text='')=>{
        const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
        for(const [key,value] of Object.entries(attrs)) element.setAttribute(key,value);
        element.textContent=text;
        return element;
    };
    const svg=node('svg',{viewBox:`0 0 ${width} ${height}`,role:'img','aria-label':'Percentage of due tasks completed by project during the selected range'});
    for(const value of [0,25,50,75,100]){
        svg.append(node('line',{x1:52,x2:width-26,y1:y(value),y2:y(value),stroke:'#e5ddd4'}),
            node('text',{x:12,y:y(value)+4,fill:'#405763','font-size':12},String(value)+'%'));
    }
    ticks.forEach((day,i)=>svg.append(node('text',{x:x(i),y:154,'text-anchor':'middle',fill:'#405763','font-size':12},formatShortDate(day))));
    const legend=document.createElement('ul');
    legend.className='tf-ops-chart-legend';
    report.rows.forEach((row,index)=>{
        const scoped=tasks.filter(task=>task.projectId===row.project.id&&task.dueDate>=range.start&&task.dueDate<=range.end);
        const points=ticks.map((day,i)=>{
            const due=scoped.filter(task=>task.dueDate<=day);
            if(!due.length)return null;
            const completed=due.filter(task=>task.completedAt?.slice(0,10)<=day).length;
            return [x(i),y(completed/due.length*100)];
        }).filter(Boolean);
        if(!points.length)return;
        const color=colors[index%colors.length];
        svg.append(node('polyline',{points:points.join(' '),fill:'none',stroke:color,'stroke-width':2}));
        for(const [cx,cy] of points)svg.append(node('circle',{cx,cy,r:3,fill:'white',stroke:color,'stroke-width':2}));
        const label=document.createElement('li');
        label.style.borderInlineStart=`8px solid ${color}`;
        label.textContent=row.project.name;
        legend.append(label);
    });
    area.replaceChildren(svg,legend);
}
function render() {
    currentReport = buildReport({ projects: authorizedProjects, tasks, milestones }, state);

    renderCompletion(currentReport);
    renderDonut(currentReport);
    renderLegend(currentReport);
    renderMilestones(currentReport);
    byId('tf-pr-body').replaceChildren(...currentReport.rows.map(createRow));
    renderEmptyState(currentReport);
    renderCallout(currentReport);
    renderProgressTrend(currentReport);
    renderLiveSummary(currentReport);
    byId('tf-pr-export').disabled = currentReport.rows.length === 0;
}


/* ---------- Export ---------- */

function exportVisibleData() {
    const blob = new Blob([`\ufeff${buildCsv(currentReport)}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = el('a');

    link.href = url;
    link.download = EXPORT_FILE_NAME;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    showToast(isApiMode() ? `Exported ${currentReport.rows.length} project rows (${EXPORT_FILE_NAME}).` : `Exported ${currentReport.rows.length} project rows as demo data (${EXPORT_FILE_NAME}).`);
}


/* ---------- Setup ---------- */

function populateFilters() {
    const projectSelect = byId('tf-pr-project');
    const statusSelect = byId('tf-pr-status');
    const rangeSelect = byId('tf-pr-range');

    projectSelect.append(new Option('All Projects', 'all'));
    authorizedProjects.forEach((project) => projectSelect.append(new Option(project.name, project.id)));

    statusSelect.append(new Option('All Statuses', 'all'));
    STATUS_KEYS.forEach((key) => statusSelect.append(new Option(STATUS_LABELS[key], key)));

    DATE_RANGES.forEach((range) => rangeSelect.append(new Option(range.label, range.id)));
}


function readFilters() {
    state.projectId = byId('tf-pr-project').value;
    state.status = byId('tf-pr-status').value;
    state.rangeId = byId('tf-pr-range').value;
}


function resetFilters() {
    byId('tf-pr-project').value = 'all';
    byId('tf-pr-status').value = 'all';
    byId('tf-pr-range').value = DATE_RANGES[0].id;
    readFilters();
    render();
}


function bindEvents() {
    const filters = byId('tf-pr-filters');

    filters.addEventListener('change', () => {
        readFilters();
        render();
    });

    filters.addEventListener('submit', (event) => event.preventDefault());
    byId('tf-pr-export').addEventListener('click', exportVisibleData);
    byId('tf-pr-reset').addEventListener('click', resetFilters);

    document.addEventListener('click', (event) => {
        const demo = event.target.closest('button[data-demo-message]');

        if (demo) showToast(demo.dataset.demoMessage);
    });

    document.querySelector('form[data-demo-message]')?.addEventListener('submit', (event) => {
        event.preventDefault();
        showToast(event.target.dataset.demoMessage);
    });
}


populateFilters();
bindEvents();
render();
