/* Keep the active tab visible inside horizontally scrollable tab strips (phones). */
(function () {
  function reveal() {
    document.querySelectorAll('nav [aria-current="page"], [role="tablist"] [aria-selected="true"], .tf-task-tabs .is-active').forEach(function (el) {
      var box = el.parentElement;
      if (!box || box.scrollWidth <= box.clientWidth + 2) return;
      box.scrollLeft = Math.max(0, el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reveal); else reveal();
  window.addEventListener('load', reveal);
})();
