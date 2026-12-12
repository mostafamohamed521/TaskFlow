
/* Shared renderer for the Workspace page templates. */
const workspaceIcons = {
    layers:'<path d="m12 2 10 5-10 5L2 7zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
    folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    users:'<circle cx="9" cy="7" r="3"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M16 4a3 3 0 0 1 0 6m2 4c3 1 4 3 4 7"/>',
    user:'<circle cx="12" cy="7" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/>',
    userplus:'<circle cx="8" cy="7" r="4"/><path d="M1 22v-2a7 7 0 0 1 14 0v2m3-17v8m-4-4h8"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    play:'<circle cx="12" cy="12" r="10"/><path d="m10 7 6 5-6 5Z"/>',
    cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18"/>',
    home:'<path d="m2 11 10-9 10 9M5 9v12h5v-7h4v7h5V9"/>',
    plus:'<path d="M12 3v18M3 12h18"/>',
    x:'<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
    check:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 12 3 3 7-7"/>',
    ok:'<circle cx="12" cy="12" r="9"/><path d="m7 12 3 3 7-7"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
    arrow:'<path d="M3 12h18m-7-7 7 7-7 7"/>',
    back:'<path d="M21 12H3m7-7-7 7 7 7"/>',
    rt:'<path d="m9 5 7 7-7 7"/>',
    eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    crown:'<path d="m2 6 5 4 5-6 5 6 5-4-3 13H5Z"/>',
    shield:'<path d="m12 2 9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6Z"/><path d="M12 8v7"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M10 2h4l1 4 3-1 3 3-2 3v2l2 3-3 3-3-1-1 4h-4l-1-4-3 1-3-3 2-3v-2L3 8l3-3 3 1Z"/>',
    mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>',
    doc:'<path d="M5 2h9l5 5v15H5ZM14 2v6h5M8 12h8m-8 4h8"/>',
    send:'<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>',
    monitor:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v5m-5 0h10"/>',
    code:'<path d="m7 6-6 6 6 6m10-12 6 6-6 6m-3-15-4 18"/>',
    brush:'<path d="m10 15 8-11c2-2 5 0 3 3l-9 9m-2-1c-6-2-5 4-8 6 6 2 12-2 8-6Z"/>',
    pulse:'<path d="M1 12h5l3-9 5 18 3-9h6"/>',
    bolt:'<path d="m14 2-11 12h8l-1 8 11-12h-8Z"/>',
    search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
    grid:'<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',
    list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h1m-1 7h1m-1 7h1"/>',
    tt:'<path d="M5 4h14M12 4v16m-4 0h8"/>',
    tgt:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 9-9"/>'
};
workspaceIcons.timer = workspaceIcons.clock;
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));
const ic = name => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">'+(workspaceIcons[name] || workspaceIcons.layers)+'</svg>';
const btn = (label, url, style = '', icon = '') => '<a class="btn '+style+'" href="'+esc(url)+'">'+(icon ? ic(icon) : '')+esc(label)+'</a>';
const pill = (content, style = '') => '<span class="pill '+style+'">'+content+'</span>';
const lnk = (label, url) => '<a class="lnk" href="'+esc(url)+'">'+esc(label)+ic('arrow')+'</a>';
const secT = (icon, title, action = '') => '<div class="row sp"><h3 class="sec">'+ic(icon)+esc(title)+'</h3>'+action+'</div>';
const info = text => '<div class="info">'+ic('info')+esc(text)+'</div>';
const bar = value => '<span class="prog"><i style="width:'+Math.max(0, Math.min(100, Number(value)))+'%"></i></span>';
const av = (name, size = '') => '<span class="av '+size+'" style="background:#12582f">'+esc(name)+'</span>';
const stat = (count, label, icon, color = 'l', trend = '') =>
    '<div class="card stat"><span class="ico '+color+'">'+ic(icon)+'</span><div><b>'+esc(count)+'</b><span>'+esc(label)+'</span></div>'+
    (trend ? '<span class="tr">↑ '+esc(trend)+'</span>' : '')+'</div>';
const fld = (label, id, value, required = false, type = 'text', icon = '') =>
    '<label class="lb" for="'+id+'">'+esc(label)+(required ? ' <span class="rq">*</span>' : '')+'</label><div class="workspace-field">'+
    (icon ? ic(icon) : '')+'<input class="inp" id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+(required ? 'required' : '')+'></div>';
const opts = (name, items, selected) => '<div class="opts">'+items.map(([value, title, hint], index) =>
    '<label class="opt '+(value === selected ? 'on' : '')+'">'+ic(['user','monitor','users','layers'][index])+
    '<input type="radio" name="'+name+'" value="'+esc(value)+'" '+(value === selected ? 'checked' : '')+
    '><strong>'+esc(title)+'</strong><small>'+esc(hint)+'</small></label>').join('')+'</div>';
const head = (crumbs, title, subtitle, actions = '') => '<nav class="crumb" aria-label="Breadcrumb">'+ic('home')+
    crumbs.map(([label, url], index) => (index ? '<span>/</span>' : '')+
    (url ? '<a href="'+esc(index ? url : '../projects/index.html')+'">'+esc(index ? label : 'Projects')+'</a>' :
    '<b aria-current="page">'+esc(label)+'</b>')).join('')+'</nav><header class="head"><div><h1>'+esc(title)+
    '</h1><p class="sub">'+esc(subtitle)+'</p></div>'+(actions ? '<div class="acts">'+actions+'</div>' : '')+'</header>';
const filterChoices = {
    'All Workspaces':['Personal','Freelancer','Team','Company'],
    'Recently Updated':['Name A–Z'],
    'Recently Sent':['Oldest First'],
    'All Roles':['Owner','Admin','Member','Viewer'],
    'Role: All Roles':['Owner','Admin','Member','Viewer'],
    'All Statuses':['Active','Inactive'],
    'Status: All Invitations':['Pending','Accepted','Expired']
};
const tools = (placeholder, ...labels) => '<div class="tools"><label class="search">'+ic('search')+
    '<input type="search" aria-label="'+esc(placeholder)+'" placeholder="'+esc(placeholder)+'" data-workspace-search></label>'+
    labels.map(label => '<select class="sel" aria-label="'+esc(label)+'" data-workspace-filter="'+esc(label)+'"><option value="">'+
    esc(label)+'</option>'+(filterChoices[label] || []).map(option => '<option>'+esc(option)+'</option>').join('')+'</select>').join('')+'</div>';
const tools2 = (placeholder, labels, view = true) => !view ? tools(placeholder, ...labels) : tools(placeholder, ...labels).replace(/<\/div>$/,
    '<div class="vt"><button type="button" data-workspace-view="grid" aria-label="Grid view" aria-pressed="true">'+ic('grid')+
    '</button><button type="button" data-workspace-view="list" aria-label="List view" aria-pressed="false">'+ic('list')+'</button></div></div>');
const go = url => location.assign(url);

function mountPage(renderPage) {
    const workspaceRoot = document.getElementById('page-root');
    const render = () => { workspaceRoot.innerHTML = renderPage(); };
    function filter() {
        const query = workspaceRoot.querySelector('[data-workspace-search]').value.trim().toLowerCase();
        const filters = Array.from(workspaceRoot.querySelectorAll('[data-workspace-filter]'));
        const rows = Array.from(workspaceRoot.querySelectorAll('.ws, .proj, .split .tbl tr:has(td)'));
        for (const row of rows) {
            const text = row.textContent.toLowerCase();
            row.hidden = !text.includes(query) || filters.some(({value}) =>
                value && !['Name A–Z','Oldest First'].includes(value) &&
                !(row.dataset[value === 'November 2026' ? 'archiveMonth' : 'filterValue'] === value ||
                    Array.from(row.querySelectorAll('.pill')).some(badge => badge.textContent.trim() === value)));
        }
        const original = rows.slice().sort((a,b) => Number(a.dataset.order) - Number(b.dataset.order));
        const sort = filters.find(control => control.matches('[data-workspace-filter="Recently Updated"], [data-workspace-filter="Recently Sent"], [data-workspace-filter="Recently Archived"], [data-workspace-filter="Sort by: Last Updated"]'));
        const sorted = sort?.value === 'Name A–Z' ? original.sort((a,b) => a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent))
            : sort?.value === 'Oldest First' ? original.reverse() : original;
        sorted.forEach(row => row.parentElement.append(row));
    }
    const mount = () => {
        render();
        workspaceRoot.querySelectorAll('.ws, .proj, .split .tbl tr:has(td)').forEach((row,index) => { row.dataset.order = index; });
    };
    workspaceRoot.addEventListener('input', event => {
        if (event.target.matches('[data-workspace-search], [data-workspace-filter]')) filter();
    });
    workspaceRoot.addEventListener('click', event => {
        const control = event.target.closest('[data-workspace-view]');
        if (control) {
            workspaceRoot.querySelectorAll('[data-workspace-view]').forEach(button => button.setAttribute('aria-pressed', button === control));
            workspaceRoot.querySelector('.grid:has(>.ws, >.proj)')?.classList.toggle('workspace-list', control.dataset.workspaceView === 'list');
        }
    });
    mount();
    return mount;
}


function showWorkspaceIcon(source) {
    if (!source || !/^data:image\/(?:png|jpeg);base64,/.test(source)) return;
    for (const preview of document.querySelectorAll('[data-icon-preview]')) {
        const icon = document.createElement('img');
        icon.src = source;
        icon.alt = '';
        preview.replaceChildren(icon);
    }
}

document.addEventListener('change', event => {
    if (event.target.id !== 'workspace-icon') return;
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    if (!['image/png','image/jpeg'].includes(file.type) || file.size > 2*1024*1024) {
        document.getElementById('workspace-icon-hint').textContent = 'Choose a PNG or JPG up to 2 MB.';
        input.value = '';
        return;
    }
    const reader = new FileReader();
    reader.addEventListener('load', () => {
        input.dataset.image = reader.result;
        document.getElementById('workspace-icon-hint').textContent = 'PNG or JPG, max 2MB.';
        showWorkspaceIcon(reader.result);
    }, {once:true});
    reader.readAsDataURL(file);
});
