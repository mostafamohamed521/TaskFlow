# Frontend page status (what is connected to the API)

Covers all 102 user-facing HTML pages in `frontend/` (`tools/add-sample-data.html` is a local dev utility, bringing total HTML files to 103). **Status** values:

- **Wired**: the page talks to the real API when `js/data/api-config.js` has `useApi: true` (and falls back cleanly to demo mode when `useApi: false`).
- **Local only**: works, but keeps its data in the browser; no request is sent yet.
- **Demo data**: still runs on built-in sample data (`js/services/mock/`). The endpoint(s) it should use are listed so it can be connected next. In API mode these screens show a yellow *sample data* banner.
- **Static**: no data.

| Status | Count |
|---|---|
| Wired | 90 |
| Static | 12 |

| Page | Status | API endpoints | Notes |
|---|---|---|---|
| `index.html` | Static | - | Landing page (from the second upload). |
| `pages/app/calendar/create-event.html` | Wired | GET/POST /calendar/events, PATCH/DELETE /calendar/events/{id} |  |
| `pages/app/calendar/index.html` | Wired | GET/POST /calendar/events, PATCH/DELETE /calendar/events/{id} |  |
| `pages/app/clients/activity.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/change-request.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/change-requests.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/create.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/deliverable.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/deliverables.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/details.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/edit.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/index.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/invite.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/milestones.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/project.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/review.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/reviews.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/submit.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/clients/versions.html` | Wired | GET/POST /clients, PATCH /clients/{id}, POST /clients/{id}/invitations, GET /projects/{id}/deliverables, POST /deliverables/{id}/publish ... |  |
| `pages/app/dashboard/index.html` | Wired | GET /dashboard/overview, GET /reports/dashboard |  |
| `pages/app/gantt/index.html` | Wired | GET /projects/{id}/gantt |  |
| `pages/app/kanban/board.html` | Wired | GET /projects/{id}/kanban, PATCH /tasks/{id}/position, POST /projects/{id}/kanban/reorder |  |
| `pages/app/kanban/settings.html` | Wired | GET/POST /projects/{id}/kanban/columns, PATCH/DELETE /kanban/columns/{id} |  |
| `pages/app/projects/archived.html` | Wired | GET /workspaces/{id}/projects?archived=true, POST /projects/{id}/restore |  |
| `pages/app/projects/create.html` | Wired | POST /workspaces/{id}/projects |  |
| `pages/app/projects/index.html` | Wired | GET /workspaces/{id}/projects, GET /projects |  |
| `pages/app/projects/members.html` | Wired | GET/POST /projects/{id}/members, PATCH/DELETE .../{userId} |  |
| `pages/app/projects/overview.html` | Wired | GET /projects/{id}/overview, GET /projects/{id}/activity |  |
| `pages/app/projects/settings.html` | Wired | PATCH /projects/{id}, POST .../archive\|restore |  |
| `pages/app/reports/index.html` | Wired | GET /reports/dashboard\|projects\|productivity\|time, GET /reports/time/export |  |
| `pages/app/reports/productivity.html` | Wired | GET /reports/dashboard\|projects\|productivity\|time, GET /reports/time/export |  |
| `pages/app/reports/project-progress.html` | Wired | GET /reports/dashboard\|projects\|productivity\|time, GET /reports/time/export |  |
| `pages/app/reports/team-workload.html` | Wired | GET /reports/dashboard\|projects\|productivity\|time, GET /reports/time/export |  |
| `pages/app/reports/time-tracking.html` | Wired | GET /reports/dashboard\|projects\|productivity\|time, GET /reports/time/export |  |
| `pages/app/scheduling/dependencies.html` | Wired | GET/POST /tasks/{id}/dependencies, DELETE .../{dependsOnTaskId} |  |
| `pages/app/scheduling/milestones.html` | Wired | GET/POST /projects/{id}/milestones, PATCH/DELETE /milestones/{id}, PATCH /tasks/{id} |  |
| `pages/app/settings/account.html` | Wired | GET /users/me, /users/me/preferences, /notifications..., /workspaces (export) | Wired to `POST /users/me/export` and `POST /users/me/delete` (step-up password/2FA protected). |
| `pages/app/settings/data-privacy.html` | Wired | GET ... (export only) | JSON export is wired to `POST /users/me/export` (with step-up); convenience privacy toggles stay local in browser. |
| `pages/app/settings/notifications.html` | Wired | GET/PUT /users/me/notification-preferences | Only five flags exist on the server (see FRONTEND_API_MAPPING.md); channels, schedule, due reminders and status changes stay local. |
| `pages/app/settings/preferences.html` | Wired | GET/PUT /users/me/preferences | Theme, language, time zone and week start are server-side; density, formats, etc. stay local. |
| `pages/app/settings/profile.html` | Wired | GET/PATCH /users/me, PUT /users/me/preferences, PUT/DELETE /users/me/avatar | Location and bio have no server field yet and stay in this browser. |
| `pages/app/settings/security.html` | Wired | POST /auth/change-password, POST /users/me/email, /auth/2fa/*, GET/DELETE /users/me/sessions, POST /auth/sign-out-everywhere | The email-change dialog asks for the current password (the API requires it). 'Resend' tells the user to submit again. |
| `pages/app/tasks/activity.html` | Wired | GET /tasks/{id}/activity |  |
| `pages/app/tasks/archived.html` | Wired | GET /projects/{id}/tasks?archived=true, POST /tasks/{id}/restore | Mock uses ids like TSK-0487 and labels; the API uses GUIDs and has no labels. |
| `pages/app/tasks/attachments.html` | Wired | GET/POST /tasks/{id}/attachments, GET /attachments/{id}/download, DELETE /attachments/{id} |  |
| `pages/app/tasks/checklists.html` | Wired | GET/POST /tasks/{id}/checklist, PATCH/DELETE .../{itemId}, POST .../reorder |  |
| `pages/app/tasks/comments.html` | Wired | GET/POST /tasks/{id}/comments, PATCH/DELETE /comments/{id} |  |
| `pages/app/tasks/create.html` | Wired | POST /projects/{id}/tasks |  |
| `pages/app/tasks/details.html` | Wired | GET /tasks/{id} |  |
| `pages/app/tasks/edit.html` | Wired | PATCH /tasks/{id}, PATCH /tasks/{id}/status |  |
| `pages/app/tasks/index.html` | Wired | GET /projects/{id}/tasks |  |
| `pages/app/tasks/my-tasks.html` | Wired | GET /tasks/mine |  |
| `pages/app/tasks/templates.html` | Wired | GET/POST /workspaces/{id}/task-templates, PATCH/DELETE /task-templates/{id}, POST /projects/{id}/tasks/from-template/{id} | Wired via templates.js. |
| `pages/app/team/index.html` | Wired | GET/POST /workspaces/{id}/members, invitations, PATCH/DELETE roles | Wired via modules.js.  |
| `pages/app/time-tracking/active-timer.html` | Wired | GET /timers/active, POST /timers/start\|pause\|resume\|stop, GET/POST /time-entries, GET /timesheets |  |
| `pages/app/time-tracking/entries.html` | Wired | GET /timers/active, POST /timers/start\|pause\|resume\|stop, GET/POST /time-entries, GET /timesheets |  |
| `pages/app/time-tracking/index.html` | Wired | GET /timers/active, POST /timers/start\|pause\|resume\|stop, GET/POST /time-entries, GET /timesheets |  |
| `pages/app/time-tracking/manual-entry.html` | Wired | GET /timers/active, POST /timers/start\|pause\|resume\|stop, GET/POST /time-entries, GET /timesheets |  |
| `pages/app/time-tracking/timesheets.html` | Wired | GET /timers/active, POST /timers/start\|pause\|resume\|stop, GET/POST /time-entries, GET /timesheets |  |
| `pages/app/workspaces/create.html` | Wired | POST /workspaces, PUT /workspaces/{id}/icon |  |
| `pages/app/workspaces/index.html` | Wired | GET /workspaces |  |
| `pages/app/workspaces/invitations.html` | Wired | GET/POST /workspaces/{id}/invitations, POST .../resend, DELETE .../{invitationId} |  |
| `pages/app/workspaces/members.html` | Wired | GET /workspaces/{id}/members, PATCH/DELETE .../members/{userId}, POST .../transfer-ownership |  |
| `pages/app/workspaces/overview.html` | Wired | GET /workspaces/{id}/overview, GET /workspaces/{id}/activity |  |
| `pages/app/workspaces/settings.html` | Wired | PATCH /workspaces/{id}, POST .../archive\|restore, PUT/DELETE .../icon |  |
| `pages/auth/accept-client-invitation.html` | Wired | GET /client-invitations/{token}, POST .../accept\|reject | Same as the team invitation. |
| `pages/auth/accept-team-invitation.html` | Wired | GET /invitations/{token}, POST /invitations/{token}/accept\|reject | Link is ?token=. Preview shows a masked address, so the 'wrong account' state is reported by the server on accept. |
| `pages/auth/access-denied.html` | Static | - | Reads the cached session only. |
| `pages/auth/confirm-email-change.html` | Wired | POST /auth/confirm-email-change | New page (the frontend had none); the e-mail link points here. |
| `pages/auth/email-verified.html` | Wired | POST /auth/verify-email | Link is ?userId=&token=. Verifying does not sign in, so the button becomes 'Sign In to Continue'. |
| `pages/auth/forgot-password.html` | Wired | POST /auth/forgot-password |  |
| `pages/auth/login.html` | Wired | POST /auth/login, GET /auth/me, GET /workspaces | Wrong password shows the server message; sign-in lands on onboarding or the workspace. |
| `pages/auth/password-reset-success.html` | Static | - |  |
| `pages/auth/register.html` | Wired | POST /auth/register | Password + confirmation are now sent (the demo ignored them). Server answers the same for known and unknown addresses. |
| `pages/auth/reset-password.html` | Wired | POST /auth/reset-password | Link is ?email=&token=. The token is only validated on submit (there is no 'check link' endpoint). |
| `pages/auth/session-expired.html` | Static | - | The API client redirects here on a 401. |
| `pages/auth/verify-email.html` | Wired | POST /auth/resend-verification | Needs the address from the sign-up step (kept for the tab session). The fake 'open email' button is hidden in API mode. |
| `pages/client-portal/activity.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/client-portal/change-request.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/client-portal/change-requests.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/client-portal/deliverable.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/client-portal/deliverables.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/client-portal/index.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/client-portal/milestones.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/client-portal/project.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/client-portal/review.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/client-portal/reviews.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/client-portal/versions.html` | Wired | GET /client-portal/projects, GET /client-portal/projects/{id}, GET /client-portal/deliverables/{id}, reviews and change requests via /deliverables/{id}/... |  |
| `pages/onboarding/choose-workspace-type.html` | Wired | POST /workspaces (carried to create-workspace) | Selection passes into workspace creation API call. |
| `pages/onboarding/complete-profile.html` | Wired | PATCH /users/me, PUT /users/me/avatar | Persists fullName, jobTitle, and avatar photo to API. |
| `pages/onboarding/complete.html` | Wired | - | Switches the cached session to the new workspace (no request). |
| `pages/onboarding/create-workspace.html` | Wired | POST /workspaces | type is sent as Personal/Freelancer/Team/Company. 'Week starts on' has no workspace field (it is a user preference). |
| `pages/onboarding/invite-team.html` | Wired | POST /workspaces/{id}/invitations (one per row) | If some rows fail the others are still sent; fails only if all fail. |
| `pages/onboarding/preferences.html` | Wired | PUT /users/me/preferences, PUT /users/me/notification-preferences | Persists theme, language, and notification settings to API. |
| `pages/public/contact.html` | Static | - | Marketing pages. The contact form posts to the service set in js/data/site-config.js. |
| `pages/public/faq.html` | Static | - | Marketing pages. The contact form posts to the service set in js/data/site-config.js. |
| `pages/public/features.html` | Static | - | Marketing pages. The contact form posts to the service set in js/data/site-config.js. |
| `pages/public/how-it-works.html` | Static | - | Marketing pages. The contact form posts to the service set in js/data/site-config.js. |
| `pages/public/pricing.html` | Static | - | Marketing pages. The contact form posts to the service set in js/data/site-config.js. |
| `pages/public/privacy.html` | Static | - | Marketing pages. The contact form posts to the service set in js/data/site-config.js. |
| `pages/public/solutions.html` | Static | - | Marketing pages. The contact form posts to the service set in js/data/site-config.js. |
| `pages/public/terms.html` | Static | - | Marketing pages. The contact form posts to the service set in js/data/site-config.js. |

