import {WORKSPACE_ID,listWorkspaceProjects} from '../../services/mock/workspace-projects.js';
import {listTasks} from '../../services/mock/tasks.js';
import {listProjectMilestones} from '../../services/mock/milestones.js';
import {listDependencies} from '../../services/mock/dependencies.js';
import {toCsv} from '../../modules/reports/entry-workload-metrics.js';
import {downloadTextFile} from '../../modules/time-tracking/entries-csv.js';
import {DEMO_TODAY} from '../../modules/dates/date-utils.js';
import {isApiMode} from '../../api/client.js';
import '../../shell/live-identity.js';
const LIVE_GANTT = isApiMode();
/* TaskFlow – Gantt Chart (sample data; task dates come from the canonical task records) */
(function () {
  'use strict';

  var DAY = 86400000;
  function d(s) { var p = s.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  function fmt(t) { var x = new Date(t); return MON[x.getUTCMonth()] + ' ' + x.getUTCDate() + ', ' + x.getUTCFullYear(); }
  function fmtS(t) { var x = new Date(t); return MON[x.getUTCMonth()] + ' ' + x.getUTCDate(); }

  var TODAY = LIVE_GANTT ? d(DEMO_TODAY) : d('2026-11-07'); // demo "today" used by the sample schedule (the real date in API mode)
  var rangeStart = LIVE_GANTT ? TODAY - new Date(TODAY).getUTCDay() * DAY : d('2026-11-08');
  var RANGE_DAYS = 7;
  var scale = 'week';
  var WIDTHS = { day: 110, week: 112, month: 28 };

  var items = [], deps = [], byId = Object.create(null);
  var projectSelect = document.getElementById('projectSelect');
  var available = listWorkspaceProjects(WORKSPACE_ID);
  projectSelect.replaceChildren(...available.map(project => new Option(project.name, project.id)));
  var requested = new URLSearchParams(location.search).get('project');
  projectSelect.value = available.some(project=>project.id===requested) ? requested : (LIVE_GANTT ? (available[0] && available[0].id) : 'prj-oncology');
  function loadProject() {
    const projectId = projectSelect.value;
    const rows = listTasks(projectId).filter(task=>task.dueDate).map(task=>({
      id:task.id,type:'task',title:task.title,start:task.startDate||task.dueDate,end:task.dueDate,
      status:task.status==='done'?'done':task.status==='in_progress'?'prog':'todo',group:task.group
    }));
    const groups = [...new Set(rows.map(task=>task.group).filter(Boolean))];
    items = [...groups.flatMap((title,index)=>{
      const id='group-'+index;
      const children=rows.filter(task=>task.group===title).map(task=>({...task,parent:id}));
      return [{id,type:'group',title,start:children.map(task=>task.start).sort()[0],end:children.map(task=>task.end).sort().at(-1),status:'prog'},...children];
    }),...rows.filter(task=>!task.group),...listProjectMilestones(projectId).map(m=>({id:m.id,type:'milestone',title:m.title,start:m.dueDate,end:m.dueDate,status:'milestone'}))];
    byId = Object.fromEntries(items.map(item=>[item.id,item]));
    deps = listDependencies(projectId).filter(edge=>byId[edge.predecessorTaskId]&&byId[edge.successorTaskId])
      .map(edge=>({pre:edge.predecessorTaskId,suc:edge.successorTaskId,type:edge.type}));
    collapsed = {};
    const first = rows.map(item=>item.start).sort()[0];
    if(first)rangeStart=d(first);
    render();
  }


  var STATUS = {
    done: ['Completed', 'b-done'], prog: ['In Progress', 'b-prog'],
    todo: ['Not Started', 'b-todo'], milestone: ['Milestone', 'b-ms']
  };
  var collapsed = {};


  /* ---- rules ---- */
  function wouldCycle(pre, suc) { // dependency must not create cycles
    var seen = {};
    (function walk(id) {
      if (seen[id]) return; seen[id] = 1;
      deps.forEach(function (e) { if (e.pre === id) walk(e.suc); });
    })(suc);
    return !!seen[pre];
  }
  function violations() {
    var out = [];
    deps.forEach(function (e) {
      var a = byId[e.pre], b = byId[e.suc];
      if (!a || !b) return;
      var ok = e.type === 'FS' ? d(b.start) >= d(a.end) : d(b.start) >= d(a.start);
      if (!ok) out.push(a.title + ' → ' + b.title);
    });
    return out;
  }

  /* ---- icons ---- */
  function icon(name, cls) { return '<svg class="' + (cls || '') + '"><use href="#i-' + name + '"/></svg>'; }
  function leadIcon(i) {
    if (i.type === 'group') return icon('folder', 'gi');
    if (i.type === 'milestone') return icon('diamond', 'dia');
    var map = { check: 'check-c', plus: 'plus', qa: 'qa', doc: 'doc' };
    return icon(map[i.icon] || 'check-c');
  }

  function htmlText(value) {
    return String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  }
  function visible() {
    return items.filter(function (i) { return !(i.parent && collapsed[i.parent]); });
  }

  /* ---- render ---- */
  var leftRows = document.getElementById('leftRows');
  var tBody = document.getElementById('tBody');
  var tHead = document.getElementById('tHead');
  var canvas = document.getElementById('canvas');
  var depsSvg = document.getElementById('deps');
  var rowTops = {};

  function colW() { return WIDTHS[scale]; }
  function xOf(t) { return ((t - rangeStart) / DAY) * colW(); }

  function renderHead() {
    var w = colW(), html = '';
    for (var k = 0; k < RANGE_DAYS; k++) {
      var t = rangeStart + k * DAY, wd = new Date(t).getUTCDay();
      var cls = 'dh' + (wd === 0 || wd === 6 ? ' we' : '') + (t === TODAY ? ' today' : '');
      if (scale === 'month') html += '<div class="' + cls + '" title="' + WD[wd] + ' ' + fmtS(t) + '"><span>' + WD[wd][0] + '</span><small>' + new Date(t).getUTCDate() + '</small></div>';
      else html += '<div class="' + cls + '"><span>' + WD[wd] + '</span><small>' + fmtS(t) + '</small></div>';
    }
    tHead.innerHTML = html;
    var chip = '';
    if (TODAY >= rangeStart && TODAY < rangeStart + RANGE_DAYS * DAY)
      chip = '<span class="today-chip" style="left:' + (xOf(TODAY) + w / 2) + 'px">Today</span>';
    tHead.insertAdjacentHTML('beforeend', chip);
    var end = rangeStart + (RANGE_DAYS - 1) * DAY;
    document.getElementById('rangeLabel').textContent = fmtS(rangeStart) + ' – ' + fmtS(end) + ', ' + new Date(end).getUTCFullYear();
  }

  function render() {
    document.documentElement.style.setProperty('--day', colW() + 'px');
    renderHead();
    var rows = visible(), L = '', T = '', y = 0;
    rowTops = {};
    rows.forEach(function (i) {
      var h = i.type === 'group' ? 44 : 42;
      rowTops[i.id] = { y: y, h: h };
      y += h;
      var st = STATUS[i.status];
      var isG = i.type === 'group';
      var nameCls = 'name' + (i.type === 'task' ? ' child' : '') + (i.type === 'milestone' ? ' msn' : '');
      var toggle = isG ? '<button class="toggle" aria-label="' + (collapsed[i.id] ? 'Expand ' : 'Collapse ') + i.title + '" aria-expanded="' + !collapsed[i.id] + '" data-toggle="' + i.id + '">' + icon('chev-d') + '</button>' : '';
      L += '<div class="row' + (isG ? ' g' : '') + (collapsed[i.id] ? ' collapsed' : '') + '" role="button" tabindex="0" data-id="' + i.id + '" aria-label="' + htmlText(i.title) + ', ' + fmt(d(i.start)) + ' to ' + fmt(d(i.end)) + ', ' + st[0] + '">' +
        '<span class="' + nameCls + '">' + toggle + (isG ? icon('folder', 'gi') : leadIcon(i)) + '<span class="t">' + htmlText(i.title) + '</span></span>' +
        '<span>' + fmt(d(i.start)) + '</span><span>' + fmt(d(i.end)) + '</span>' +
        '<span><span class="badge ' + st[1] + '">' + st[0] + '</span></span></div>';

      var inner = '';
      var s = d(i.start), e = d(i.end);
      if (i.type === 'milestone') {
        inner = '<button class="ms" style="left:' + (xOf(s) + colW() / 2) + 'px" data-id="' + i.id + '" aria-label="Milestone: ' + htmlText(i.title) + ', ' + fmt(s) + '"></button>';
      } else {
        var left = xOf(s), width = (xOf(e) + colW()) - left - 2;
        var tone = i.tone || i.status;
        var cls = 'bar ' + (isG ? 'g ' : '') + tone;
        inner = '<button class="' + cls + '" style="left:' + (left + 1) + 'px;width:' + width + 'px" data-id="' + i.id + '" aria-label="' + htmlText(i.title) + ', ' + fmtS(s) + ' to ' + fmtS(e) + ', ' + st[0] + '" title="' + htmlText(i.title) + ' · ' + fmtS(s) + ' – ' + fmtS(e) + '"></button>';
      }
      T += '<div class="t-row' + (isG ? ' g' : '') + '" data-row="' + i.id + '">' + inner + '</div>';
    });
    leftRows.innerHTML = L;

    var w = RANGE_DAYS * colW();
    canvas.style.width = w + 'px';
    var extras = '<svg class="deps" id="deps" aria-hidden="true"></svg>';
    // weekend shading + today line
    for (var k = 0; k < RANGE_DAYS; k++) {
      var wd = new Date(rangeStart + k * DAY).getUTCDay();
      if (wd === 0 || wd === 6) extras += '<div class="we-col" style="left:' + k * colW() + 'px;width:' + colW() + 'px"></div>';
    }
    if (TODAY >= rangeStart && TODAY < rangeStart + RANGE_DAYS * DAY)
      extras += '<div class="today-line" style="left:' + (xOf(TODAY) + colW() / 2) + 'px"></div>';
    tBody.innerHTML = extras + T;
    depsSvg = document.getElementById('deps');
    tBody.style.height = y + 'px';
    drawDeps(y);
    warnings();
  }

  function drawDeps(total) {
    var W = RANGE_DAYS * colW(), html = '';
    depsSvg.setAttribute('viewBox', '0 0 ' + W + ' ' + total);
    depsSvg.setAttribute('width', W); depsSvg.setAttribute('height', total);
    var bad = violations();
    deps.forEach(function (e) {
      var A = byId[e.pre], B = byId[e.suc];
      var ra = rowTops[e.pre], rb = rowTops[e.suc];
      if (!ra || !rb) return;
      var ya = ra.y + ra.h / 2, yb = rb.y + rb.h / 2;
      var aS = xOf(d(A.start)) + 1, aE = xOf(d(A.end)) + colW() - 1;
      var bS = xOf(d(B.start)) + 1;
      if (B.type === 'milestone') bS = xOf(d(B.start)) + colW() / 2 - 11;
      if (A.type === 'milestone') { aS = aE = xOf(d(A.start)) + colW() / 2 + 11; }
      var isBad = bad.indexOf(A.title + ' → ' + B.title) > -1, p, ax;
      if (e.type === 'FS') {
        var mx = Math.max(aE + 10, bS - 12);
        if (bS - aE >= 22) mx = aE + 10;
        p = 'M' + aE + ' ' + ya + ' H' + mx + ' V' + yb + ' H' + (bS - 6);
      } else {
        var lx = Math.min(aS, bS) - 10;
        p = 'M' + aS + ' ' + ya + ' H' + lx + ' V' + yb + ' H' + (bS - 6);
      }
      ax = bS;
      html += '<path class="' + (isBad ? 'bad' : '') + '" d="' + p + '"/>' +
        '<polygon class="' + (isBad ? 'bad' : '') + '" points="' + (ax - 6) + ',' + (yb - 4) + ' ' + ax + ',' + yb + ' ' + (ax - 6) + ',' + (yb + 4) + '"/>';
    });
    depsSvg.innerHTML = html;
  }

  function warnings() {
    var v = violations(), bar = document.getElementById('warnBar');
    if (v.length) {
      bar.hidden = false;
      document.getElementById('warnText').textContent = 'Dependency conflict: ' + v.join('; ') + '. Successor starts before its predecessor allows.';
    } else bar.hidden = true;
  }

  /* ---- drawer / details ---- */
  var drawer = document.getElementById('drawer'), scrim = document.getElementById('scrim'), lastFocus = null;
  function openDetails(id) {
    var i = byId[id]; if (!i) return;
    lastFocus = document.activeElement;
    document.getElementById('dTitle').textContent = i.title;
    var st = STATUS[i.status];
    var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
    var pre = deps.filter(function (e) { return e.suc === id; }).map(function (e) { return esc(byId[e.pre].title); });
    var suc = deps.filter(function (e) { return e.pre === id; }).map(function (e) { return esc(byId[e.suc].title); });
    var kind = i.type === 'milestone' ? 'Milestone' : i.type === 'group' ? 'Phase' : 'Task';
    var rows = [['Type', kind], [i.type === 'milestone' ? 'Due date' : 'Start', fmt(d(i.start))]];
    if (i.type !== 'milestone') rows.push(['End', fmt(d(i.end))]);
    rows.push(['Status', '<span class="badge ' + st[1] + '">' + st[0] + '</span>']);
    rows.push(['Depends on', pre.join(', ') || '—'], ['Blocks', suc.join(', ') || '—']);
    document.getElementById('dBody').innerHTML = rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('');
    drawer.hidden = false; scrim.hidden = false;
    document.getElementById('dClose').focus();
  }
  function closeDetails() {
    drawer.hidden = true; scrim.hidden = true;
    if (lastFocus) lastFocus.focus();
  }
  document.getElementById('dClose').addEventListener('click', closeDetails);
  scrim.addEventListener('click', closeDetails);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !drawer.hidden) closeDetails(); });

  /* ---- events ---- */
  document.addEventListener('click', function (e) {
    var tg = e.target.closest('[data-toggle]');
    if (tg) { var id = tg.getAttribute('data-toggle'); collapsed[id] = !collapsed[id]; render(); return; }
    var hit = e.target.closest('.bar, .ms, .row');
    if (hit && hit.getAttribute('data-id')) openDetails(hit.getAttribute('data-id'));
  });
  leftRows.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('row')) { e.preventDefault(); openDetails(e.target.getAttribute('data-id')); }
  });
  // row hover sync
  function hov(e, on) {
    var el = e.target.closest('[data-id],[data-row]'); if (!el) return;
    var id = el.getAttribute('data-id') || el.getAttribute('data-row');
    var a = leftRows.querySelector('[data-id="' + id + '"]'), b = tBody.querySelector('[data-row="' + id + '"]');
    if (a) a.classList.toggle('hov', on); if (b) b.classList.toggle('hov', on);
  }
  [leftRows, tBody].forEach(function (n) {
    n.addEventListener('mouseover', function (e) { hov(e, true); });
    n.addEventListener('mouseout', function (e) { hov(e, false); });
  });

  document.getElementById('scale').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    scale = b.getAttribute('data-scale'); RANGE_DAYS = {day:1,week:7,month:30}[scale];
    [].forEach.call(this.children, function (c) { var on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
    render();
  });
  document.getElementById('prev').addEventListener('click', function () { rangeStart -= RANGE_DAYS * DAY; render(); });
  document.getElementById('next').addEventListener('click', function () { rangeStart += RANGE_DAYS * DAY; render(); });

  var menuBtn = document.getElementById('menuBtn'), side = document.getElementById('sidebar');
  menuBtn?.addEventListener('click', function () {
    var o = side.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', o);
  });

  projectSelect.addEventListener('change',loadProject);
  document.getElementById('gantt-export').addEventListener('click',()=>{
      downloadTextFile(toCsv([['Task','Start','Due','Status'],...items.filter(item=>item.type!=='group').map(item=>[item.title,item.start,item.end,STATUS[item.status][0]])]),'taskflow-gantt.csv');
  });
  loadProject();
})();
