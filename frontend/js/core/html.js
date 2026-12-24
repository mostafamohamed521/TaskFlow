// Shared HTML-escaping helper. Use it for EVERY value that comes from the API,
// the URL or user input before it is interpolated into an innerHTML template.
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

export function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"'`]/g, (char) => ESCAPES[char]);
}

export const esc = escapeHtml;
