/* ========================================
   INVITE LINK HELPERS
   Client accounts exist only through an invitation. These helpers turn what a
   person pastes (a full link or just the code) into a safe same-site path, and
   validate a returnUrl before it is trusted. No token is ever stored.
======================================== */

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,200}$/;
const CLIENT_INVITE_PAGE = "accept-client-invitation.html";
const CLIENT_INVITE_PATH = `/pages/auth/${CLIENT_INVITE_PAGE}`;


/* A same-site path to the client invitation page for this token, or null. */
export function clientInvitationPathFromInput(raw) {
    const text = String(raw ?? "").trim();

    if (!text || text.length > 600) {
        return null;
    }

    if (TOKEN_PATTERN.test(text)) {
        return `${CLIENT_INVITE_PATH}?token=${encodeURIComponent(text)}`;
    }

    try {
        const url = new URL(text, window.location.origin);
        const token = url.searchParams.get("token");

        if (!/^https?:$/.test(url.protocol) || !url.pathname.endsWith(`/${CLIENT_INVITE_PAGE}`)) {
            return null;
        }

        if (!token || !TOKEN_PATTERN.test(token)) {
            return null;
        }

        /* Always rebuild the link on this site: a pasted foreign host is never followed. */
        return `${CLIENT_INVITE_PATH}?token=${encodeURIComponent(token)}`;
    } catch {
        return null;
    }
}


/* The ?returnUrl of the current page, only if it points at a client invitation on this site. */
export function getClientInviteReturnUrl() {
    const raw = new URLSearchParams(window.location.search).get("returnUrl");

    if (!raw) {
        return null;
    }

    try {
        const url = new URL(raw, window.location.origin);

        if (url.origin !== window.location.origin || !url.pathname.endsWith(`/${CLIENT_INVITE_PAGE}`)) {
            return null;
        }

        return url.pathname + url.search;
    } catch {
        return null;
    }
}
