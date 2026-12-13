/** AI assistant cards are appended without modifying existing page renderer or mock/live logic. */
import { getApi, isApiMode, toUserError } from '../../../api/client.js';

const svg = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  spark: svg('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  tasks: svg('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>'),
  pulse: svg('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
  warn: svg('<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'),
  check: svg('<path d="M20 6L9 17l-5-5"/>')
};
const HEALTH = { 'On Track': 'good', 'Attention Needed': 'warn', 'At Risk': 'bad' };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const projectId = new URLSearchParams(location.search).get('project');
if (isApiMode() && projectId && uuid.test(projectId)) {
  const root = document.querySelector('#page-root');
  if (root) {
    const init = () => {
      if (root.querySelector('.tf-ai-tools') || !root.querySelector('.card')) return false;
      const area = document.createElement('section');
      area.className = 'tf-ai-tools';
      area.setAttribute('aria-label', 'TaskFlow AI tools');
      area.innerHTML = `
        <header class="tf-ai-head">
          <span class="tf-ai-head__icon" aria-hidden="true">${ICON.spark}</span>
          <div><h2 class="tf-ai-head__title">AI Assistant <span class="tf-ai-badge">Beta</span></h2>
          <p class="tf-ai-head__sub">Plan faster and spot risks early. Nothing is saved until you review and confirm it.</p></div>
        </header>
        <div class="tf-ai-grid">
        <article class="tf-ai-card">
          <div class="tf-ai-card__top"><span class="tf-ai-card__icon">${ICON.tasks}</span><div><h3>AI Task Generator</h3>
          <p>Turn a project description into a clear task plan.</p></div></div>
          <label for="tf-ai-description">What needs to be built?</label>
          <textarea id="tf-ai-description" maxlength="2500" placeholder="Example: Build a responsive website for a restaurant with a menu, photo gallery and online reservations."></textarea>
          <div class="tf-ai-counter"><span id="tf-ai-count">0</span> / 2500 &middot; at least 10 characters</div>
          <div class="tf-ai-actions"><button type="button" class="tf-ai-button" id="tf-ai-generate">${ICON.spark}<span>Generate suggestions</span></button></div>
          <div class="tf-ai-state" id="tf-ai-generate-state" aria-live="polite"></div>
          <div class="tf-ai-selectbar" id="tf-ai-selectbar" hidden>
            <label class="tf-ai-selectall"><input type="checkbox" id="tf-ai-selectall" checked> <span id="tf-ai-selected-label">All selected</span></label>
          </div>
          <ul class="tf-ai-suggestions" id="tf-ai-suggestions" aria-label="Review suggested tasks"></ul>
          <div class="tf-ai-actions"><button type="button" class="tf-ai-button tf-ai-button--save" id="tf-ai-apply" hidden>Save selected tasks</button></div>
          <div class="tf-ai-note">AI suggestions may be inaccurate. Only the tasks you select are saved.</div>
        </article>
        <article class="tf-ai-card">
          <div class="tf-ai-card__top"><span class="tf-ai-card__icon tf-ai-card__icon--blue">${ICON.pulse}</span><div><h3>AI Project Summary &amp; Risks</h3>
          <p>Progress, overdue work and next steps from your project's real data.</p></div></div>
          <div class="tf-ai-actions"><button type="button" class="tf-ai-button" id="tf-ai-analyze">${ICON.pulse}<span>Analyze project</span></button></div>
          <div class="tf-ai-state" id="tf-ai-summary-state" aria-live="polite"></div>
          <div class="tf-ai-empty" id="tf-ai-empty">${ICON.pulse}<p>Run the analysis to see the project's health, risks and recommended next actions.</p></div>
          <div id="tf-ai-analysis" aria-live="polite"></div>
          <div class="tf-ai-note">The assessment is informational. Confirm risks with your team.</div>
        </article>
        </div>`;
      root.append(area);
      wire(area);
      return true;
    };
    if (!init()) {
      const observer = new MutationObserver(() => { if (init()) observer.disconnect(); });
      observer.observe(root, { childList: true });
    }
  }
}

function wire(area) {
  const find = id => area.querySelector('#' + id);
  const generate = find('tf-ai-generate');
  const apply = find('tf-ai-apply');
  const analyze = find('tf-ai-analyze');
  const suggestions = find('tf-ai-suggestions');
  const generationStatus = find('tf-ai-generate-state');
  const summaryStatus = find('tf-ai-summary-state');
  let latest = [];
  const selectbar = find('tf-ai-selectbar');
  const selectAll = find('tf-ai-selectall');
  const selectedLabel = find('tf-ai-selected-label');
  const description = find('tf-ai-description');
  const counter = find('tf-ai-count');
  const ok = (node, text) => { node.removeAttribute('role'); node.className = 'tf-ai-state tf-ai-state--ok'; node.textContent = text; };
  description.addEventListener('input', () => { counter.textContent = String(description.value.length); });
  const boxes = () => [...suggestions.querySelectorAll('input[type=checkbox]')];
  const refreshSelection = () => {
    const all = boxes(); const n = all.filter(x => x.checked).length;
    selectedLabel.textContent = n === all.length ? `All ${n} selected` : `${n} of ${all.length} selected`;
    selectAll.checked = n === all.length; selectAll.indeterminate = n > 0 && n < all.length;
    apply.disabled = n === 0;
    apply.textContent = n ? `Save ${n} selected task${n === 1 ? '' : 's'}` : 'Select tasks to save';
  };
  selectAll.addEventListener('change', () => { boxes().forEach(x => { x.checked = selectAll.checked; }); refreshSelection(); });
  suggestions.addEventListener('change', refreshSelection);

  const busy = async (button, statusNode, fn) => {
    button.disabled = true;
    button.classList.add('is-loading');
    statusNode.removeAttribute('role');
    statusNode.className = 'tf-ai-state tf-ai-state--info';
    statusNode.textContent = 'Working… this can take up to 30 seconds.';
    try { await fn(); }
    catch (error) {
      statusNode.setAttribute('role', 'alert');
      statusNode.className = 'tf-ai-state tf-ai-state--error';
      statusNode.textContent = toUserError(error).message;
    }
    finally { button.disabled = false; button.classList.remove('is-loading'); }
  };

  generate.addEventListener('click', () => busy(generate, generationStatus, async () => {
    const text = description.value.trim();
    if (text.length < 10) throw new Error('Please enter at least 10 characters.');
    const response = await getApi().ai.generateTasks(projectId, text);
    latest = response.tasks ?? [];
    suggestions.replaceChildren();
    for (const [index, item] of latest.entries()) {
      const li = document.createElement('li');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox'; checkbox.checked = true; checkbox.value = String(index);
      checkbox.setAttribute('aria-label', `Select ${item.title}`);
      const content = document.createElement('div'); content.className = 'tf-ai-task-body';
      const title = document.createElement('div'); title.className = 'tf-ai-task-title'; title.textContent = item.title;
      const meta = document.createElement('div'); meta.className = 'tf-ai-task-meta';
      const pr = document.createElement('span'); pr.className = 'tf-ai-chip tf-ai-chip--' + String(item.priority).toLowerCase(); pr.textContent = item.priority;
      const hrs = document.createElement('span'); hrs.className = 'tf-ai-chip tf-ai-chip--hours'; hrs.textContent = `${item.estimatedHours} h`;
      meta.append(pr, hrs);
      content.append(title, meta);
      if (item.description) { const d = document.createElement('div'); d.className = 'tf-ai-task-description'; d.textContent = item.description; content.append(d); }
      li.append(checkbox, content); suggestions.append(li);
    }
    selectbar.hidden = latest.length === 0;
    apply.hidden = latest.length === 0;
    refreshSelection();
    if (latest.length) ok(generationStatus, `${latest.length} suggestions ready. Review them and keep only what you want.`);
    else ok(generationStatus, 'No suggestions returned. Try describing the project in more detail.');
  }));

  apply.addEventListener('click', () => busy(apply, generationStatus, async () => {
    const selection = boxes().filter(x => x.checked).map(x => latest[Number(x.value)]);
    if (!selection.length) throw new Error('Select at least one task.');
    const created = await getApi().ai.applyTasks(projectId, selection);
    ok(generationStatus, `${created.length} task${created.length === 1 ? '' : 's'} saved to the project. Refresh the page to update the project numbers.`);
    apply.hidden = true; selectbar.hidden = true; suggestions.replaceChildren();
    latest = [];
  }));

  analyze.addEventListener('click', () => busy(analyze, summaryStatus, async () => {
    const result = await getApi().ai.projectSummary(projectId);
    const resultBox = find('tf-ai-analysis');
    find('tf-ai-empty').hidden = true;
    resultBox.replaceChildren();
    const health = document.createElement('div');
    health.className = 'tf-ai-health tf-ai-health--' + (HEALTH[result.health] || 'warn');
    health.textContent = result.health;
    const summary = document.createElement('p'); summary.className = 'tf-ai-summary-text'; summary.textContent = result.summary;
    resultBox.append(health, summary);
    for (const [heading, entries, kind] of [['Risks', result.risks, 'warn'], ['Next actions', result.nextActions, 'check']]) {
      if (!entries?.length) continue;
      const title = document.createElement('div'); title.className = 'tf-ai-subtitle'; title.textContent = heading;
      const list = document.createElement('ul'); list.className = 'tf-ai-list tf-ai-list--' + kind;
      for (const text of entries) {
        const li = document.createElement('li');
        const ic = document.createElement('span'); ic.className = 'tf-ai-list__icon'; ic.innerHTML = ICON[kind];
        const tx = document.createElement('span'); tx.textContent = text;
        li.append(ic, tx); list.append(li);
      }
      resultBox.append(title, list);
    }
    summaryStatus.className = 'tf-ai-state'; summaryStatus.textContent = '';
  }));
}
