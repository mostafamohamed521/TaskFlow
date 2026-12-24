/* Shared switcher for the scheduling views: Calendar · Gantt · Milestones · Dependencies */
(function () {
  var main = document.querySelector('main');
  if (!main || document.querySelector('.tf-sched-tabs')) return;
  var root = document.currentScript.src.replace(/js\/components\/schedule-tabs\.js.*$/, '');
  var tabs = [
    ['Calendar', 'pages/app/calendar/index.html'],
    ['Gantt', 'pages/app/gantt/index.html'],
    ['Milestones', 'pages/app/scheduling/milestones.html'],
    ['Dependencies', 'pages/app/scheduling/dependencies.html']
  ];
  var here = location.pathname;
  var nav = document.createElement('nav');
  nav.className = 'tf-sched-tabs';
  nav.setAttribute('aria-label', 'Scheduling views');
  tabs.forEach(function (t) {
    var a = document.createElement('a');
    a.href = root + t[1];
    a.textContent = t[0];
    if (here.indexOf(t[1].replace('pages/app/', '/pages/app/')) !== -1) { a.className = 'is-active'; a.setAttribute('aria-current', 'page'); }
    nav.appendChild(a);
  });
  main.insertBefore(nav, main.firstChild);
})();
