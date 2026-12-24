/**
 * TaskFlow API client (Vanilla JS, ES module, no dependencies).
 *
 * - Cookie authentication: every request uses `credentials: 'include'`; no tokens in localStorage.
 * - CSRF: fetches a token from GET /api/v1/auth/csrf-token and sends it as `X-XSRF-TOKEN` on POST/PUT/PATCH/DELETE.
 *   A `csrf_invalid` response triggers one automatic token refresh + retry.
 * - Errors: every non-2xx response is thrown as ApiError { status, code, message, errors, traceId }.
 * - AbortController: pass `signal`; every request also has a timeout.
 *
 * Used by the TaskFlow frontend through frontend/js/api/client.js (a copy of this folder lives in frontend/js/api/sdk;
 * run backend/scripts/sync-frontend-sdk.sh after changing it). See docs/frontend-integration/.
 */

export const CONTRACT_VERSION = 'v1';
const API_PREFIX = '/api/v1';
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export class ApiError extends Error {
  constructor({ status, code, message, errors = null, traceId = null, body = null }) {
    super(message || `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code || 'error';
    this.errors = errors;       // { fieldName: ["message", ...] } for 400 validation errors
    this.traceId = traceId;     // quote this when reporting problems (matches server logs)
    this.body = body;
  }

  get isValidation() { return this.status === 400 && this.code === 'validation_failed'; }
  get isUnauthorized() { return this.status === 401; }
  get isForbidden() { return this.status === 403; }
  get isNotFound() { return this.status === 404; }
  get isConflict() { return this.status === 409; }
  get isRateLimited() { return this.status === 429; }
  get isNetwork() { return this.status === 0; }

  /** First error message for a form field (camelCase name), or null. */
  fieldError(field) { return this.errors?.[field]?.[0] ?? null; }
}

/**
 * @param {object} [options]
 * @param {string} [options.baseUrl] '' for same-origin (recommended) or e.g. 'http://localhost:5080'.
 * @param {number} [options.timeoutMs]
 * @param {(err: ApiError) => void} [options.onUnauthorized] e.g. redirect to login.html
 * @param {(err: ApiError) => void} [options.onForbidden] e.g. show access-denied view
 * @param {(loading: boolean, pendingCount: number) => void} [options.onLoadingChange] global spinner hook
 */
export function createApiClient(options = {}) {
  const baseUrl = (options.baseUrl ?? '').replace(/\/$/, '');
  const timeoutMs = options.timeoutMs ?? 30000;
  let csrfToken = null;
  let csrfPromise = null;
  let pending = 0;

  const setLoading = (delta) => {
    pending = Math.max(0, pending + delta);
    options.onLoadingChange?.(pending > 0, pending);
  };

  function buildUrl(path, query) {
    const full = path.startsWith('http') ? path : `${baseUrl}${path.startsWith(API_PREFIX) ? path : API_PREFIX + path}`;
    if (!query) return full;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) params.set(key, value.join(','));
      else params.set(key, value instanceof Date ? value.toISOString() : String(value));
    }
    const qs = params.toString();
    return qs ? `${full}?${qs}` : full;
  }

  function combineSignals(signal) {
    const timeout = AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : null;
    if (!signal) return timeout ?? undefined;
    if (!timeout) return signal;
    return AbortSignal.any ? AbortSignal.any([signal, timeout]) : signal;
  }

  async function refreshCsrf() {
    if (!csrfPromise) {
      csrfPromise = (async () => {
        const res = await fetch(buildUrl('/auth/csrf-token'), { method: 'GET', credentials: 'include', headers: { Accept: 'application/json' } });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.data?.token) throw toError(res, body);
        csrfToken = body.data.token;
        return csrfToken;
      })().finally(() => { csrfPromise = null; });
    }
    return csrfPromise;
  }

  function toError(res, body) {
    return new ApiError({
      status: res?.status ?? 0,
      code: body?.code,
      message: body?.message || res?.statusText || 'Network error',
      errors: body?.errors ?? null,
      traceId: body?.traceId ?? res?.headers?.get?.('X-Correlation-Id') ?? null,
      body,
    });
  }

  /**
   * Core request.
   * @param {string} method
   * @param {string} path e.g. '/workspaces' or '/api/v1/workspaces'
   * @param {{query?:object, body?:any, form?:FormData, signal?:AbortSignal, envelope?:boolean, blob?:boolean, retry?:boolean}} [opts]
   * @returns {Promise<any>} `data` of the envelope (or the whole envelope with envelope:true, or {blob, fileName} with blob:true)
   */
  async function request(method, path, opts = {}) {
    const upper = method.toUpperCase();
    const headers = { Accept: 'application/json' };
    let body;
    if (opts.form) body = opts.form; // browser sets multipart boundary
    else if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.body); }
    if (UNSAFE.has(upper)) headers['X-XSRF-TOKEN'] = csrfToken ?? await refreshCsrf();

    setLoading(+1);
    let res;
    try {
      res = await fetch(buildUrl(path, opts.query), { method: upper, headers, body, credentials: 'include', signal: combineSignals(opts.signal) });
    } catch (e) {
      if (e?.name === 'AbortError' || e?.name === 'TimeoutError') throw e;
      throw new ApiError({ status: 0, code: 'network_error', message: 'Cannot reach the TaskFlow server. Check your connection.' });
    } finally {
      setLoading(-1);
    }

    if (opts.blob && res.ok) {
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
      return { blob: await res.blob(), fileName: match ? decodeURIComponent(match[1]) : null, contentType: res.headers.get('Content-Type') };
    }

    if (res.status === 204) return null;
    const isJson = (res.headers.get('Content-Type') || '').includes('json');
    const payload = isJson ? await res.json().catch(() => null) : null;

    if (!res.ok) {
      const err = toError(res, payload);
      if (err.code === 'csrf_invalid' && opts.retry !== false) {
        await refreshCsrf();
        return request(method, path, { ...opts, retry: false });
      }
      if (err.status === 401) options.onUnauthorized?.(err);
      if (err.status === 403) options.onForbidden?.(err);
      throw err;
    }
    return opts.envelope ? payload : payload?.data ?? null;
  }

  const client = {
    request,
    get: (path, query, opts = {}) => request('GET', path, { ...opts, query }),
    post: (path, body, opts = {}) => request('POST', path, { ...opts, body }),
    put: (path, body, opts = {}) => request('PUT', path, { ...opts, body }),
    patch: (path, body, opts = {}) => request('PATCH', path, { ...opts, body }),
    del: (path, opts = {}) => request('DELETE', path, opts),
    /** Multipart upload. `fields` are extra form fields. Method defaults to POST. */
    upload: (path, file, { fields = {}, method = 'POST', fieldName = 'file', ...opts } = {}) => {
      const form = new FormData();
      form.append(fieldName, file);
      for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null) form.append(k, v);
      return request(method, path, { ...opts, form });
    },
    /** Authorized file download (cookies are sent). Returns { blob, fileName, contentType }. */
    download: (path, opts = {}) => request('GET', path, { ...opts, blob: true }),
    /** Use the returned URL for <img src> (avatars/icons) – the cookie authorizes the request on same-origin/credentialed setups. */
    url: (path, query) => buildUrl(path, query),
    setCsrfToken: (token) => { csrfToken = token; },
    clearCsrfToken: () => { csrfToken = null; },
    refreshCsrf,
    get pendingRequests() { return pending; },
  };
  return client;
}

/**
 * Prevents duplicate submits: disables the button/form controls while `action` runs.
 * Usage: form.addEventListener('submit', e => { e.preventDefault(); guardSubmit(form, () => api.workspaces.create(data)); });
 */
export async function guardSubmit(element, action) {
  if (element.dataset.busy === 'true') return undefined;
  element.dataset.busy = 'true';
  const controls = element.matches?.('form') ? [...element.elements] : [element];
  controls.forEach((c) => { c.dataset.wasDisabled = c.disabled; c.disabled = true; });
  element.setAttribute('aria-busy', 'true');
  try {
    return await action();
  } finally {
    controls.forEach((c) => { c.disabled = c.dataset.wasDisabled === 'true'; delete c.dataset.wasDisabled; });
    element.removeAttribute('aria-busy');
    element.dataset.busy = 'false';
  }
}

/**
 * Writes ApiError validation messages next to inputs: <input name="email"> + <small data-error-for="email">.
 * Returns true if at least one field error was shown.
 */
export function showFieldErrors(form, error) {
  form.querySelectorAll('[data-error-for]').forEach((el) => { el.textContent = ''; });
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  if (!(error instanceof ApiError) || !error.errors) return false;
  let shown = false;
  for (const [field, messages] of Object.entries(error.errors)) {
    const slot = form.querySelector(`[data-error-for="${CSS.escape(field)}"]`);
    const input = form.querySelector(`[name="${CSS.escape(field)}"]`);
    if (slot) { slot.textContent = messages[0]; shown = true; }
    if (input) input.setAttribute('aria-invalid', 'true');
  }
  return shown;
}

/** Friendly default message per status/code; UI may override per screen. */
export function describeError(error) {
  if (!(error instanceof ApiError)) return 'Something went wrong.';
  switch (error.status) {
    case 0: return error.message;
    case 400: return error.code === 'csrf_invalid' ? 'Your session security token expired. Please retry.' : error.message;
    case 401: return 'Please sign in to continue.';
    case 403: return error.message || 'You do not have access to this.';
    case 404: return 'Not found, or you no longer have access.';
    case 409: return error.message || 'This was changed by someone else. Reload and try again.';
    case 422: return error.message;
    case 429: return 'Too many requests. Please wait a moment.';
    case 502: case 503: case 504: return `${error.message || 'The service is temporarily unavailable.'} (Reference: ${error.traceId ?? 'n/a'})`;
    default: return `Server error. Reference: ${error.traceId ?? 'n/a'}`;
  }
}
