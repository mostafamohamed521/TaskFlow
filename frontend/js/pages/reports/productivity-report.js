import { workspace, projects } from '../../services/mock/workspace-projects.js';
import { tasks as allTasks } from '../../services/mock/tasks.js';
import { timeEntries as allEntries } from '../../services/mock/time-entries.js';
import { summarize } from '../../modules/reports/metrics.js';
import { formatRange, formatShortDate, formatWeekday, formatHours, addDays, DEMO_TODAY } from '../../modules/dates/date-utils.js';
import { isApiMode } from '../../api/client.js';
import { escapeHtml as esc } from '../../core/html.js';

const DEMO_RANGES = [
    { id: 'current', start: '2026-11-10', end: '2026-11-16' },
    { id: 'previous', start: '2026-11-03', end: '2026-11-09' },
    { id: 'empty', start: '2026-10-27', end: '2026-11-02' }
];
const PROJECT_COLORS = ['#123B31', '#4CAF7B', '#C96F4A', '#F2A33C', '#8BBE82'];

/* API mode: three consecutive real weeks ending today (the third was the "empty" demo state). */
const RANGES = isApiMode() ? [
    { id: 'current', start: addDays(DEMO_TODAY, -6), end: DEMO_TODAY },
    { id: 'previous', start: addDays(DEMO_TODAY, -13), end: addDays(DEMO_TODAY, -7) },
    { id: 'empty', start: addDays(DEMO_TODAY, -20), end: addDays(DEMO_TODAY, -14) }
] : DEMO_RANGES;

const isFirstUse = new URLSearchParams(window.location.search).get('state') === 'first-use';
const tasks = isFirstUse ? [] : allTasks;
const entries = isFirstUse ? [] : allEntries;

const state = { rangeId: 'current', projectId: 'all', metric: 'completed' };

const byId = (id) => document.getElementById(id);

function getRange() {
    return RANGES.find((range) => range.id === state.rangeId);
}

function projectName(projectId) {
    return projects.find((project) => project.id === projectId).name;
}

function showToast(message) {
    const toast = byId('tf-report-toast');

    toast.textContent = message;
    toast.dataset.visible = 'true';

    setTimeout(() => {
        toast.dataset.visible = 'false';
    }, 3000);
}

function formatChange(change) {
    if (change === null) {
        return 'No comparison';
    }

    const arrow = change >= 0 ? '\u2191' : '\u2193';

    return `${arrow} ${Math.abs(change)}%`;
}

function renderFilters() {
    byId('tf-report-range').innerHTML = RANGES
        .map((range) => `<option value="${range.id}">${formatRange(range.start, range.end)}</option>`)
        .join('');

    byId('tf-report-project').innerHTML = [`<option value="all">All Projects</option>`]
        .concat(projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)}</option>`))
        .join('');
}

function renderKpis(summary) {
    const rate = summary.completionRate;

    byId('tf-kpi-completed').textContent = summary.completedCount;
    byId('tf-kpi-completed-change').textContent = formatChange(summary.taskChange);
    byId('tf-kpi-hours').textContent = formatHours(summary.seconds);
    byId('tf-kpi-hours-change').textContent = formatChange(summary.hoursChange);
    byId('tf-kpi-rate').textContent = rate === null ? '—' : `${rate}%`;
    byId('tf-kpi-rate-note').textContent = rate === null
        ? 'No planned-task baseline'
        : `${summary.completedCount} of ${summary.plannedCount} planned tasks`;
}

function chartValue(point) {
    return state.metric === 'completed' ? point.completed : point.seconds / 3600;
}

function niceScale(max) {
    const step = max <= 10 ? 2 : max <= 20 ? 5 : 10;

    return { step, top: (Math.floor(max / step) + 1) * step };
}

function renderLegend(isTasks) {
    byId('tf-report-legend').innerHTML = isTasks
        ? '<span><i class="tf-report-dot" style="background:#123B31"></i>Completed Tasks</span>'
            + '<span><i class="tf-report-dot" style="background:#7FCB9A"></i>Planned Tasks</span>'
        : '<span><i class="tf-report-dot" style="background:#123B31"></i>Logged Hours</span>';
}

function drawLine(values, color, x, y) {
    const points = values.map((value, i) => `${x(i)},${y(value)}`).join(' ');
    const dots = values.map((value, i) => `<circle cx="${x(i)}" cy="${y(value)}" r="5" fill="${color}"/>`).join('');

    return `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="2"/>${dots}`;
}

function renderChart(summary) {
    const isTasks = state.metric === 'completed';
    const values = summary.series.map(chartValue);
    const planned = summary.series.map((point) => point.planned);
    const scale = niceScale(Math.max(1, ...values, ...(isTasks ? planned : [])));
    const box = { width: 900, height: 190, left: 52, right: 28, top: 8, bottom: 52 };
    const stepX = (box.width - box.left - box.right) / Math.max(1, summary.series.length - 1);
    const x = (i) => box.left + i * stepX;
    const y = (v) => box.top + (box.height - box.top - box.bottom) * (1 - v / scale.top);

    let grid = '';

    for (let tick = 0; tick <= scale.top; tick += scale.step) {
        grid += `<line x1="${box.left}" x2="${box.width - box.right}" y1="${y(tick)}" y2="${y(tick)}" stroke="#E4E0D6"/>`
            + `<text x="${box.left - 14}" y="${y(tick) + 5}" text-anchor="end">${tick}</text>`;
    }

    const columns = summary.series.map((point, i) => {
        return `<line x1="${x(i)}" x2="${x(i)}" y1="${y(scale.top)}" y2="${y(0)}" stroke="#ECE8DF"/>`
            + `<text x="${x(i)}" y="${box.height - 28}" text-anchor="middle">${formatShortDate(point.key)}</text>`
            + `<text x="${x(i)}" y="${box.height - 10}" text-anchor="middle">${formatWeekday(point.key)}</text>`;
    }).join('');

    const plannedLine = isTasks ? drawLine(planned, '#7FCB9A', x, y) : '';

    renderLegend(isTasks);

    byId('tf-report-chart').innerHTML = `
        <svg class="tf-report-chart-svg" viewBox="0 0 ${box.width} ${box.height}" role="img"
             aria-label="${isTasks ? 'Tasks per day' : 'Hours per day'}, ${formatRange(getRange().start, getRange().end)}">
            ${grid}${columns}${plannedLine}${drawLine(values, '#123B31', x, y)}
        </svg>`;
}

function renderDataTable(summary) {
    const rows = summary.series.map((point) => {
        return `<tr><td>${formatShortDate(point.key)} ${formatWeekday(point.key)}</td>`
            + `<td>${point.completed}</td><td>${point.planned}</td><td>${formatHours(point.seconds)}</td></tr>`;
    }).join('');

    byId('tf-report-data-table').innerHTML = `
        <thead><tr><th scope="col">Day</th><th scope="col">Completed tasks</th>
        <th scope="col">Planned tasks</th><th scope="col">Logged hours</th></tr></thead>
        <tbody>${rows}</tbody>`;
}

function renderProjectProductivity(summary) {
    const visibleProjects = projects.filter((project) => {
        return state.projectId === 'all' || project.id === state.projectId;
    });
    const rows = visibleProjects.map((project) => {
        return {
            project,
            summary: summarize({ tasks, entries, range: getRange(), projectId: project.id })
        };
    }).filter(({ summary: projectSummary }) => {
        return projectSummary.completedCount + projectSummary.plannedCount + projectSummary.seconds > 0;
    });
    const totalCompleted = rows.reduce((total, row) => total + row.summary.completedCount, 0);
    const output = byId('tf-project-productivity');

    if (rows.length === 0 || totalCompleted === 0) {
        output.innerHTML = '<p class="tf-report-project-empty">No completed tasks are available for this project and period.</p>';
        return;
    }

    let offset = 0;
    const segments = rows.map((row, index) => {
        const start = offset;
        const share = row.summary.completedCount / totalCompleted * 100;

        offset += share;

        return `${PROJECT_COLORS[index % PROJECT_COLORS.length]} ${start}% ${offset}%`;
    }).join(', ');
    const rate = summary.completionRate === null ? '—' : `${summary.completionRate}%`;
    const chartLabel = rows.map(({ project, summary: projectSummary }) => {
        const projectRate = projectSummary.completionRate === null
            ? 'no planned-task baseline'
            : `${projectSummary.completionRate}% completion`;

        return `${esc(project.name)}: ${projectSummary.completedCount} completed tasks, ${projectRate}`;
    }).join('; ');
    const projectRows = rows.map(({ project, summary: projectSummary }, index) => {
        const projectRate = projectSummary.completionRate === null
            ? '—'
            : `${projectSummary.completionRate}%`;

        return `<li><span class="tf-report-project-swatch" style="--tf-project-color:${PROJECT_COLORS[index % PROJECT_COLORS.length]}"></span>`
            + `<span class="tf-report-project-name">${esc(project.name)}</span><strong>${projectRate}</strong></li>`;
    }).join('');

    output.innerHTML = `
        <div class="tf-report-donut" role="img" aria-label="Completed tasks by project: ${chartLabel}"
             style="--tf-project-chart: conic-gradient(${segments})">
            <div class="tf-report-donut-center"><strong>${rate}</strong><span>Overall</span></div>
        </div>
        <ul class="tf-report-project-list">${projectRows}</ul>`;
}

function renderProjectTrend(summary, name) {
    const values = summary.series.map((point) => point.completed);
    const max = Math.max(1, ...values);
    const points = values.map((value, index) => {
        const x = values.length === 1 ? 50 : index / (values.length - 1) * 100;
        const y = 30 - value / max * 26;

        return `${x},${y}`;
    }).join(' ');

    return `<svg class="tf-report-sparkline" viewBox="0 0 100 34" role="img"`
        + ` aria-label="${esc(name)} completed-task trend, ${formatRange(getRange().start, getRange().end)}">`
        + `<polyline points="${points}" fill="none" stroke="#1E6B45" stroke-width="2.5" `
        + 'stroke-linecap="round" stroke-linejoin="round"/></svg>';
}

function projectRow(project) {
    const summary = summarize({ tasks, entries, range: getRange(), projectId: project.id });

    if (summary.completedCount + summary.plannedCount + summary.seconds === 0) {
        return null;
    }

    const rate = summary.completionRate;

    return `<tr>
        <td><button type="button" class="tf-report-link" data-project="${esc(project.id)}">${esc(project.name)}</button></td>
        <td>${summary.completedCount}</td>
        <td>${formatHours(summary.seconds)}</td>
        <td><div class="tf-report-rate-cell"><span>${rate === null ? '-' : rate + '%'}</span>
            <div class="tf-report-bar"><span style="width:${rate || 0}%"></span></div></div></td>
        <td>${renderProjectTrend(summary, project.name)}</td>
    </tr>`;
}

function renderProjectTable() {
    const visible = projects.filter((p) => state.projectId === 'all' || p.id === state.projectId);

    byId('tf-report-projects').innerHTML = visible.map(projectRow).filter(Boolean).join('');
}

function renderProjectDistribution() {
    const rows=projects.filter(project=>state.projectId==='all'||project.id===state.projectId)
        .map(project=>({project,summary:summarize({tasks,entries,range:getRange(),projectId:project.id})}));
    const values=rows.map(row=>state.metric==='completed'?row.summary.completedCount:row.summary.seconds);
    const total=values.reduce((sum,value)=>sum+value,0);
    const swatches=['#08572e','#66bd84','#f4953e','#65a9b4','#6c59aa'];
    let offset=0;
    const stops=[];
    const list=document.createElement('ul');
    list.className='tf-ops-chart-legend';
    rows.forEach(({project,summary},i)=>{
        if(!values[i])return;
        const color=swatches[i%swatches.length];
        const next=offset+100*values[i]/total;
        stops.push(`${color} ${offset}% ${next}%`);
        offset=next;
        const line=document.createElement('li');
        line.style.borderInlineStart=`8px solid ${color}`;
        line.textContent=`${project.name} · ${state.metric==='completed'?(summary.completionRate===null?'—':summary.completionRate+'%'):formatHours(summary.seconds)}`;
        list.append(line);
    });
    const ring=document.createElement('div');
    ring.className='tf-ops-donut';
    ring.style.background=stops.length?`conic-gradient(${stops.join(',')})`:'#e6ded5';
    const caption=document.createElement('strong');
    caption.textContent=state.metric==='completed'?`${total} tasks`:formatHours(total);
    ring.append(caption);
    byId('tf-report-distribution').replaceChildren(ring,list);
}
function renderEstimateNote(summary) {
    const note = byId('tf-report-estimates');

    note.textContent = summary.missingEstimates > 0
        ? `${summary.missingEstimates} planned tasks in this range have no estimate.`
        : '';
}

function getStateMessage(summary) {
    const hasAnyRecords = tasks.length > 0 || entries.length > 0;

    if (!hasAnyRecords) {
        return ['First use', 'Complete tasks or log time and your trends will appear here.'];
    }

    const scoped = summarize({ tasks, entries, range: getRange(), projectId: 'all' });
    const empty = summary.completedCount + summary.plannedCount + summary.seconds === 0;

    if (empty && scoped.completedCount + scoped.plannedCount + scoped.seconds > 0) {
        return ['Filter empty', 'No activity for this project in this range. Try All Projects or another range.'];
    }

    if (summary.completedCount === 0) {
        return ['No tasks completed in this range', 'Pick another date range to see completed work.'];
    }

    return null;
}

function renderInsights(summary) {
    const list = byId('tf-report-insights');
    if (!list) { return; }
    const items = [];
    const rate = summary.completionRate;

    items.push(`${summary.completedCount} task${summary.completedCount === 1 ? '' : 's'} completed (${formatChange(summary.taskChange)} vs the previous period).`);
    items.push(`${formatHours(summary.seconds)} logged (${formatChange(summary.hoursChange)} vs the previous period).`);
    items.push(rate === null
        ? 'There is no planned-task baseline for this range.'
        : `${rate}% of planned tasks were completed (${summary.completedCount} of ${summary.plannedCount}).`);

    list.innerHTML = items.map((text) => `<li>${text}</li>`).join('');
}

function render() {
    const summary = summarize({ tasks, entries, range: getRange(), projectId: state.projectId });
    const message = getStateMessage(summary);
    const stateBox = byId('tf-report-state');

    stateBox.hidden = message === null;
    stateBox.innerHTML = message ? `<h2>${message[0]}</h2><p>${message[1]}</p>` : '';

    renderKpis(summary);
    renderChart(summary);
    renderDataTable(summary);
    renderInsights(summary);
    renderProjectDistribution();
    renderProjectTable();
    renderEstimateNote(summary);

    return summary;
}

function toCsv(summary) {
    const header = 'date,completed_tasks,planned_tasks,logged_hours';
    const rows = summary.series.map((p) => `${p.key},${p.completed},${p.planned},${p.seconds / 3600}`);

    return [header, ...rows].join('\n');
}

function exportDemoData() {
    const summary = render();
    const blob = new Blob([toCsv(summary)], { type: 'text/csv' });
    const link = document.createElement('a');

    link.href = URL.createObjectURL(blob);
    link.download = `taskflow-productivity-demo-${getRange().start}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);

    showToast(isApiMode() ? 'Report exported as CSV.' : 'Demo data exported as CSV. Not real workspace data.');
}

function openProjectDialog(projectId) {
    const range = getRange();
    const summary = summarize({ tasks, entries, range, projectId });

    byId('tf-dialog-title').textContent = `${projectName(projectId)}: ${summary.completedCount} completed tasks`;
    byId('tf-dialog-list').innerHTML = summary.completed.length
        ? summary.completed.map((task) => `<li>${esc(task.title)}, due ${formatShortDate(task.dueDate)}</li>`).join('')
        : '<li>No completed tasks in this range.</li>';

    byId('tf-report-dialog').showModal();
}

function bindEvents() {
    byId('tf-report-range').addEventListener('change', (event) => {
        state.rangeId = event.target.value;
        render();
    });

    byId('tf-report-project').addEventListener('change', (event) => {
        state.projectId = event.target.value;
        render();
    });

    document.querySelectorAll('[data-metric]').forEach((button) => {
        button.addEventListener('click', () => {
            state.metric = button.dataset.metric;
            document.querySelectorAll('[data-metric]').forEach((other) => {
                other.setAttribute('aria-pressed', String(other === button));
            });
            render();
        });
    });

    byId('tf-report-export').addEventListener('click', exportDemoData);
    byId('tf-dialog-close').addEventListener('click', () => byId('tf-report-dialog').close());

    byId('tf-report-projects').addEventListener('click', (event) => {
        const button = event.target.closest('[data-project]');

        if (button) {
            openProjectDialog(button.dataset.project);
        }
    });
}

function init() {
    renderFilters();
    bindEvents();
    render();
}

init();
