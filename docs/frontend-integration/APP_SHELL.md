
## Sign-in behaviour on the public side (added)

- The sidebar logo on every `pages/app/**` page now goes to **Overview** (`../dashboard/index.html`), not to the landing page.
- `js/shell/landing-session.js` (loaded by `index.html`, `pages/public/*`, login and register): asks the server who is signed in (HttpOnly cookie). If someone is signed in, "Log In" / "Get Started" become **Go to Overview** (or the client portal for a client account), and the login / register pages redirect to their home. Opening the landing page never signs anyone out; only **Sign out** does (it clears the cache and calls `/auth/logout`).
- `restoreSession()` (in `api-auth-service.js`) rebuilds the UI session cache from the cookie when it is missing (new tab, browser restart with "Remember me").

## Session-expired redirect fix
`js/shell/account-context.js` and the client pages (`workflow.js`) now (1) rebuild the UI session from the sign-in cookie before the guard runs, and (2) redirect to an absolute `.../pages/auth/session-expired.html` (a relative path produced `/auth/session-expired.html` = 404 on Live Server). Open the site on **localhost** consistently; `127.0.0.1` is a different origin for cookies and storage.
