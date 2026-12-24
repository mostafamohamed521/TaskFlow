(function () {
  var nav = document.getElementById('nav'), btn = document.getElementById('menuBtn'), menu = document.getElementById('mobile');
  if (!nav || !btn || !menu) return;
  var ICON_MENU = btn.innerHTML;
  var ICON_CLOSE = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var scrim = document.createElement('div');
  scrim.className = 'mobile-scrim';
  document.body.appendChild(scrim);

  function onScroll() { nav.classList.toggle('is-scrolled', window.scrollY > 12); }
  onScroll(); window.addEventListener('scroll', onScroll, { passive: true });

  function setOpen(o) {
    menu.classList.toggle('open', o);
    scrim.classList.toggle('show', o);
    btn.setAttribute('aria-expanded', o);
    btn.setAttribute('aria-label', o ? 'Close menu' : 'Open menu');
    btn.innerHTML = o ? ICON_CLOSE : ICON_MENU;
  }
  btn.addEventListener('click', function () { setOpen(!menu.classList.contains('open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
  scrim.addEventListener('click', function () { setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
  window.addEventListener('resize', function () { if (window.innerWidth > 1100) setOpen(false); });

  /* gentle reveal-on-scroll for landing/public sections */
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var items = document.querySelectorAll('main .sec > *, main .strip > *, main section h2, main .card, main [class*="feature"], main [class*="step"]');
    if (items.length) {
      document.documentElement.classList.add('tf-reveal-on');
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
      }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
      items.forEach(function (el) { el.classList.add('tf-reveal'); io.observe(el); });
    }
  }
})();
