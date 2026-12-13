// Shared bootstrap for the example pages (illustrative wiring, not the production TaskFlow UI).
import { createTaskFlowSdk, describeError, guardSubmit, showFieldErrors } from '../js/index.js';

const config = window.TASKFLOW_CONFIG ?? { apiBaseUrl: '', loginPage: 'auth.html' };

export const api = createTaskFlowSdk({
  baseUrl: config.apiBaseUrl,
  onUnauthorized: () => {
    if (!location.pathname.endsWith(config.loginPage)) location.assign(`${config.loginPage}?returnUrl=${encodeURIComponent(location.pathname)}`);
  },
  onLoadingChange: (loading) => document.body.toggleAttribute('aria-busy', loading),
});

export { describeError, guardSubmit, showFieldErrors };

/** Reads a form into a plain object; empty strings become undefined so PATCH/optional fields are omitted. */
export function formData(form) {
  const out = {};
  for (const [k, v] of new FormData(form).entries()) if (typeof v === 'string') out[k] = v.trim() === '' ? undefined : v.trim();
  form.querySelectorAll('input[type=checkbox][name]').forEach((cb) => { out[cb.name] = cb.checked; });
  return out;
}

export function setStatus(el, message, isError = false) {
  el.textContent = message ?? '';
  el.classList.toggle('error', isError);
}

/** Standard submit wiring: duplicate-submit guard, field errors, status line. */
export function bindForm(form, statusEl, action, onSuccess) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    guardSubmit(form, async () => {
      setStatus(statusEl, 'Working…');
      try {
        const result = await action(formData(form));
        showFieldErrors(form, null);
        setStatus(statusEl, 'Saved.');
        await onSuccess?.(result);
      } catch (err) {
        const fieldErrors = showFieldErrors(form, err);
        setStatus(statusEl, fieldErrors ? 'Please fix the highlighted fields.' : describeError(err), true);
      }
    });
  });
}

export const qs = (name) => new URLSearchParams(location.search).get(name);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
