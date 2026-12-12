# API endpoints and contracts — v1

Base path: `/api/v1`. JSON uses camelCase, enums are **strings**, timestamps are ISO-8601 **UTC** (`2026-12-10T08:30:00Z`),
dates are `YYYY-MM-DD`, ids are canonical GUID strings. Contract version: `v1` (`CONTRACT_VERSION` in the SDK).
The machine-readable OpenAPI document is served at `/openapi/v1.json` (Development, or `OpenApi:Enabled=true`).
Export it with `backend/scripts/export-openapi.sh`.

## Authentication and headers

| Header / cookie | When |
|---|---|
| Cookie `TaskFlow.Auth` (HttpOnly) | Set by `POST /auth/login`; sent automatically with `credentials: 'include'` |
| Cookie `TaskFlow.Antiforgery` (HttpOnly) | Set by `GET /auth/csrf-token` |
| `X-XSRF-TOKEN: <token>` | **Required on every POST/PUT/PATCH/DELETE**, including login and register. Missing or invalid → `400 csrf_invalid` |
| `X-Correlation-Id` | Optional on requests; always echoed on responses and present in logs |

The token returned by `GET /auth/csrf-token` is bound to the current identity. After login, use `data.csrfToken` from the
login response. After logout, fetch a new token.

## Envelope

```json
{ "success": true, "message": "Workspace created.", "code": null, "data": { "...": "..." }, "errors": null, "traceId": null }
```
```json
{ "success": false, "message": "One or more validation errors occurred.", "code": "validation_failed",
  "data": null, "errors": { "email": ["The Email field is not a valid e-mail address."], "confirmPassword": ["Passwords do not match."] },
  "traceId": "8f2c0b0d6d1e4d8f9a7b1e2f3a4b5c6d" }
```

- `201 Created` responses include a `Location` header and the created resource in `data`.
- `204 No Content` responses (DELETE) have an empty body.
- Downloads (`/download`, `/avatar`, `/icon`, `/reports/time/export`) return the file stream, not the envelope.

## Pagination

Query: `page` (≥1, default 1), `pageSize` (1–100, default 20; >100 → 400), `search`, `sortBy`, `sortDir` (`asc`|`desc`).
Sorting is deterministic: an id tie-breaker is always applied.

```json
{ "items": [], "page": 1, "pageSize": 20, "totalCount": 0, "totalPages": 0, "hasNextPage": false, "hasPreviousPage": false }
```

## Status codes and error codes

| HTTP | `code` values | Meaning |
|---|---|---|
| 400 | `validation_failed`, `csrf_invalid`, `bad_request` | Field errors in `errors` (camelCase keys) |
| 401 | `unauthenticated`, `invalid_credentials`, `account_locked` | Not signed in, wrong credentials (same message for unknown e-mail), lockout |
| 403 | `forbidden`, `email_not_confirmed`, `invitation_email_mismatch` | Visible resource, insufficient right |
| 404 | `not_found` | Missing **or not visible to you** (no cross-tenant existence leak) |
| 409 | `concurrency_conflict`, `duplicate`, `already_member`, `invitation_pending`, `invitation_used`, `invitation_revoked`, `invitation_expired`, `invitation_not_pending`, `workspace_archived`, `project_archived`, `task_archived`, `already_archived`, `not_archived`, `already_assigned`, `stale_board`, `duplicate_column`, `timer_already_running`, `timer_already_paused`, `no_active_timer`, `time_entry_overlap`, `already_granted`, `client_archived`, `already_client_user`, `already_published`, `not_current_version`, `invalid_transition`, `already_reviewed`, `deliverable_archived`, `dependency_exists` | State conflict |
| 413 | `payload_too_large` | Body over the limit |
| 415 | `unsupported_media_type` | Wrong content type |
| 422 | `last_owner`, `not_workspace_member`, `viewer_cannot_edit`, `assignee_not_eligible`, `invalid_column`, `invalid_task`, `cross_workspace`, `dependency_self`, `dependency_cycle`, `dependency_cross_project`, `default_column_required`, `last_column`, `too_many_*` | Well-formed but violates a business rule |
| 429 | `rate_limited` | `Retry-After` header set |
| 500 | `server_error` | Generic message + `traceId`; no stack trace |

## Enumerations

| Enum | Values |
|---|---|
| WorkspaceType | `Personal`, `Freelancer`, `Team`, `Company` |
| WorkspaceRole | `Owner`, `Admin`, `Member`, `Viewer` |
| InvitationStatus | `Pending`, `Accepted`, `Rejected`, `Revoked`, `Expired` |
| ProjectStatus | `Planning`, `Active`, `OnHold`, `Completed`, `Cancelled` |
| Priority | `Low`, `Medium`, `High`, `Urgent` |
| ProjectVisibility | `Workspace`, `Private` |
| ProjectAccessLevel | `Manager`, `Editor`, `Viewer` |
| ProjectPermission (computed) | `None`, `View`, `Edit`, `Manage` |
| TaskItemStatus | `Todo`, `InProgress`, `InReview`, `Done`, `Cancelled` |
| TimerStatus | `Running`, `Paused` |
| TimeEntrySource | `Manual`, `Timer` |
| CalendarEventVisibility | `Workspace`, `Private` |
| CalendarItemSource | `TaskDue`, `ProjectDue`, `Event` |
| ClientStatus | `Active`, `Archived` |
| ClientAccessStatus | `Active`, `Revoked` |
| DeliverableStatus | `Draft`, `InReview`, `ChangesRequested`, `Approved`, `Archived` |
| ReviewDecision | `Approved`, `ChangesRequested` |
| ChangeRequestStatus | `Open`, `InProgress`, `Resolved`, `Rejected` |
| NotificationType | `WorkspaceInvitation`, `WorkspaceMembership`, `ProjectMembership`, `TaskAssigned`, `TaskComment`, `ClientInvitation`, `DeliverablePublished`, `DeliverableReviewed`, `ChangeRequestOpened`, `ChangeRequestUpdated`, `OwnershipTransferred` |
| ThemePreference | `System`, `Light`, `Dark` |
| SearchResultType | `Workspace`, `Project`, `Task`, `Client`, `Deliverable` |
| ReportScope | `Self`, `Team` |

### State machines

- **Deliverable:** `Draft` → publish(v) → `InReview` → client review → `Approved` | `ChangesRequested` → publish(new version) → `InReview`. Publishing the version that is already current while `InReview`/`Approved` → `409 already_published`. Reviews are accepted only in `InReview`, only on the current published version, and once per reviewer per version. `Archived` is terminal for publishing and uploads.
- **Change request:** `Open` ↔ `InProgress`; `Open`/`InProgress` → `Resolved`|`Rejected`; `Resolved`/`Rejected` → `Open` (reopen). Any other transition → `409 invalid_transition`.
- **Invitation:** `Pending` → `Accepted` | `Rejected` | `Revoked` | `Expired` (single use; a resend rotates the token and keeps the row `Pending`).
- **Timer:** none → start → `Running` ⇄ `Paused` → stop (creates a `TimeEntry`) or discard. A repeated stop returns `409 no_active_timer`.

## Representative payloads

**Register** `POST /auth/register` → `202`
```json
{ "fullName": "Mona Member", "email": "mona@example.com", "password": "Str0ngPassw0rd", "confirmPassword": "Str0ngPassw0rd" }
```
**Login** `POST /auth/login` → `200 data`
```json
{ "user": { "id": "0193…", "email": "mona@example.com", "fullName": "Mona Member", "emailConfirmed": true, "jobTitle": null,
            "avatarUrl": null, "createdAt": "2026-12-01T09:00:00Z", "lastLoginAt": "2026-12-10T08:00:00Z" },
  "csrfToken": "CfDJ8…" }
```
**Session** `GET /auth/me` → `{ user, workspaceCount, pendingInvitationCount, isClientUser, needsOnboarding }`

**Create workspace** `POST /workspaces` → `201`
```json
{ "name": "Acme Studio", "type": "Company", "description": "Brand work", "timeZone": "Africa/Cairo", "currency": "EGP" }
```
`data`: `{ id, name, slug, type, description, iconUrl, timeZone, currency, isArchived, archivedAt, ownerId, ownerName, myRole, permittedActions: ["View","EditSettings",…], createdAt, updatedAt, rowVersion }`

**Invite** `POST /workspaces/{id}/invitations` `{ "email": "new@example.com", "role": "Member" }` → `201`
`{ id, email, role, status, expiresAt, createdAt, invitedByName, lastSentAt, sendCount }`

**Create project** `POST /workspaces/{workspaceId}/projects`
```json
{ "name": "Website Redesign", "description": "…", "status": "Active", "priority": "High", "visibility": "Private",
  "startDate": "2026-12-01", "dueDate": "2027-01-31", "budgetAmount": 150000.00, "memberIds": ["0193…"] }
```

**Create task** `POST /projects/{projectId}/tasks`
```json
{ "title": "Wireframe home page", "priority": "High", "dueDate": "2026-12-20", "assigneeIds": ["0193…"], "columnId": null, "status": null }
```
`data` (TaskDetail): `{ id, projectId, projectName, workspaceId, columnId, columnName, title, description, priority, status, startDate, dueDate, position,
estimateMinutes, isArchived, archivedAt, completedAt, isOverdue, progressPercent, createdBy:{id,fullName,avatarUrl}, assignees:[…],
checklist:[{id,title,isCompleted,position,completedAt}], dependsOn:[{taskId,title,status}], blocks:[…], commentCount, attachmentCount,
trackedSeconds, canEdit, canDelete, createdAt, updatedAt, rowVersion }`

**Move card** `PATCH /tasks/{id}/position` `{ "columnId": "…", "position": 0, "rowVersion": "AAAAAAAAB9E=" }`

**Board save** `POST /projects/{projectId}/kanban/reorder`
```json
{ "columnOrder": ["col-todo", "col-doing", "col-review", "col-done"],
  "columns": [ { "columnId": "col-todo", "taskIds": ["t3", "t1"] }, { "columnId": "col-doing", "taskIds": ["t2"] } ] }
```

**Timer** `POST /timers/start` `{ "projectId": "…", "taskId": "…", "description": "focus", "isBillable": true }` →
`{ projectId, projectName, taskId, taskTitle, description, isBillable, status, startedAt, runningSince, accumulatedSeconds, elapsedSeconds, serverNow }`

**Manual entry** `POST /time-entries` `{ "projectId": "…", "startedAt": "2026-12-09T09:00:00Z", "endedAt": "2026-12-09T10:30:00Z", "isBillable": false }`

**Timesheet** `GET /timesheets?from=2026-12-06&to=2026-12-12&timeZone=Africa/Cairo` →
`{ from, to, timeZone, userId, userName, totalSeconds, billableSeconds, days:[{date,totalSeconds,billableSeconds,entryCount}], byProject:[{id,name,totalSeconds,billableSeconds}], byTask:[…] }`

**Chart DTO** (all reports): `{ "labels": ["2026-12-01", "2026-12-02"], "series": [ { "name": "Completed", "data": [0, 3] } ] }`

**Calendar** `GET /calendar/events?from=2026-12-01T00:00:00Z&to=2027-01-01T00:00:00Z&workspaceId=…` →
`[ { id:"task:…", source:"TaskDue", sourceId, title, start, end, allDay:true, workspaceId, projectId, projectName, taskStatus, priority, visibility:null, canEdit:false } ]`

**Client** `POST /clients` `{ "workspaceId": "…", "displayName": "Nile Coffee Co.", "contactEmail": "ops@nile.example" }`;
grant `POST /clients/{id}/projects/{projectId}/access` → `201 { id, projectId, projectName, status:"Active", grantedAt, grantedByName, revokedAt:null }`

**Deliverable version** `POST /deliverables/{id}/versions` (multipart: `file`, optional `notes`) →
`{ id, versionNumber, originalName, contentType, size, notes, uploadedByName, createdAt, publishedAt:null, isCurrentPublished:false, downloadUrl }`

**Publish** `POST /deliverables/{id}/publish` `{ "versionId": "…" }`
**Review (client)** `POST /deliverables/{id}/reviews` `{ "versionId": "…", "decision": "ChangesRequested", "comment": "Bigger logo" }`

**Notifications** `GET /notifications?unreadOnly=true` → paged `{ id, type, title, body, resourceType, resourceId, isRead, createdAt, readAt }`;
`GET /notifications/unread-count` → `{ "unreadCount": 3 }`

## Endpoint catalog

Generated from the controllers by `backend/scripts/route_inventory.py`. "Integration tests" lists the test classes whose source
calls the route. Those tests are written and compiled; whether they have been executed is recorded in
[TEST_RESULTS.md](../testing/TEST_RESULTS.md).
<!-- generated by backend/scripts/route_inventory.py: 159 routes, 159 referenced by integration tests -->

### Auth

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/change-password` | cookie | Auth.ChangePassword | AuthTests |  |
| POST | `/api/v1/auth/confirm-email-change` | anonymous | Auth.ConfirmEmailChange | SecondaryEndpointTests |  |
| GET | `/api/v1/auth/csrf-token` | anonymous | Auth.CsrfToken | TestApi | Issues a CSRF request token (and sets the antiforgery cookie). Call once on page load and again after login/logout; send the value in the X-XSRF-TOKEN header on every POST/PUT/PATCH/DELETE. |
| POST | `/api/v1/auth/csrf-token` | anonymous | Auth.CsrfToken | SecondaryEndpointTests | Issues a CSRF request token (and sets the antiforgery cookie). Call once on page load and again after login/logout; send the value in the X-XSRF-TOKEN header on every POST/PUT/PATCH/DELETE. |
| POST | `/api/v1/auth/forgot-password` | anonymous | Auth.ForgotPassword | AuthTests |  |
| POST | `/api/v1/auth/login` | anonymous | Auth.Login | AuthTests, TestApi | Cookie sign-in. Returns the user summary and a fresh CSRF token bound to the new session. |
| POST | `/api/v1/auth/logout` | cookie | Auth.Logout | AuthTests |  |
| GET | `/api/v1/auth/me` | cookie | Auth.Me | AuthTests, ClientPortalTests, SecondaryEndpointTests | Session check used on page load. 401 JSON when not signed in. |
| POST | `/api/v1/auth/register` | anonymous | Auth.Register | AuthTests, TestApi | Creates an account and e-mails a confirmation link. Same 202 response whether or not the e-mail exists. |
| POST | `/api/v1/auth/resend-verification` | anonymous | Auth.ResendVerification | SecondaryEndpointTests |  |
| POST | `/api/v1/auth/reset-password` | anonymous | Auth.ResetPassword | AuthTests |  |
| POST | `/api/v1/auth/sign-out-everywhere` | cookie | Auth.SignOutEverywhere | SecondaryEndpointTests | Rotates the security stamp: every other session is invalidated at its next validation. |
| POST | `/api/v1/auth/verify-email` | anonymous | Auth.VerifyEmail | TestApi |  |

### Calendar

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/calendar/events` | cookie | Calendar.Items | TimeAndReportTests | Unified feed: task due dates, project due dates and calendar events the caller may see (deduplicated by source). |
| POST | `/api/v1/calendar/events` | cookie | Calendar.Create | SecondaryEndpointTests, TimeAndReportTests |  |
| DELETE | `/api/v1/calendar/events/{id:guid}` | cookie | Calendar.Delete | SecondaryEndpointTests |  |
| GET | `/api/v1/calendar/events/{id:guid}` | cookie | Calendar.Get | SecondaryEndpointTests |  |
| PATCH | `/api/v1/calendar/events/{id:guid}` | cookie | Calendar.Update | SecondaryEndpointTests |  |

### ClientPortal

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/client-portal/deliverables/{deliverableId:guid}` | cookie | ClientPortal.Deliverable | SecondaryEndpointTests | Same as GET /deliverables/{id}; for a client caller only published data is returned. |
| GET | `/api/v1/client-portal/projects` | cookie | ClientPortal.Projects | ClientPortalTests |  |
| GET | `/api/v1/client-portal/projects/{projectId:guid}` | cookie | ClientPortal.Project | ClientPortalTests |  |

### Clients

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/client-invitations/{token}` | anonymous | Clients.PreviewInvitation | SecondaryEndpointTests |  |
| POST | `/api/v1/client-invitations/{token}/accept` | cookie | Clients.AcceptInvitation | ClientPortalTests, SecondaryEndpointTests |  |
| POST | `/api/v1/client-invitations/{token}/reject` | cookie | Clients.RejectInvitation | SecondaryEndpointTests |  |
| GET | `/api/v1/clients` | cookie | Clients.List | ClientPortalTests |  |
| POST | `/api/v1/clients` | cookie | Clients.Create | ClientPortalTests, SecondaryEndpointTests |  |
| GET | `/api/v1/clients/{id:guid}` | cookie | Clients.Get | SecondaryEndpointTests |  |
| PATCH | `/api/v1/clients/{id:guid}` | cookie | Clients.Update | ClientPortalTests | Edit details; status: "Archived" immediately hides the portal from this client's users. |
| POST | `/api/v1/clients/{id:guid}/contacts` | cookie | Clients.AddContact | SecondaryEndpointTests |  |
| DELETE | `/api/v1/clients/{id:guid}/contacts/{contactId:guid}` | cookie | Clients.DeleteContact | SecondaryEndpointTests |  |
| PUT | `/api/v1/clients/{id:guid}/contacts/{contactId:guid}` | cookie | Clients.UpdateContact | SecondaryEndpointTests |  |
| POST | `/api/v1/clients/{id:guid}/invitations` | cookie | Clients.Invite | ClientPortalTests, SecondaryEndpointTests | Invite a person to the client portal (hashed, expiring, single-use token). Re-inviting revokes the previous link. |
| DELETE | `/api/v1/clients/{id:guid}/invitations/{invitationId:guid}` | cookie | Clients.RevokeInvitation | SecondaryEndpointTests |  |
| GET | `/api/v1/clients/{id:guid}/projects` | cookie | Clients.ProjectAccess | SecondaryEndpointTests |  |
| DELETE | `/api/v1/clients/{id:guid}/projects/{projectId:guid}/access` | cookie | Clients.Revoke | ClientPortalTests |  |
| POST | `/api/v1/clients/{id:guid}/projects/{projectId:guid}/access` | cookie | Clients.Grant | ClientPortalTests, SecondaryEndpointTests | Explicitly share a project of the same workspace with this client. |
| DELETE | `/api/v1/clients/{id:guid}/users/{userId:guid}` | cookie | Clients.RemovePortalUser | SecondaryEndpointTests | Removes a person's portal access for this client (immediate). |

### Dashboard

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/dashboard/overview` | cookie | Dashboard.Overview | TimeAndReportTests | Home dashboard cards, status chart, upcoming tasks and recent activity (optionally for one workspace). |

### Deliverables

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| PATCH | `/api/v1/change-requests/{changeRequestId:guid}` | cookie | Deliverables.UpdateChangeRequest | ClientPortalTests |  |
| GET | `/api/v1/deliverables/{id:guid}` | cookie | Deliverables.Get | ClientPortalTests, SecondaryEndpointTests | Internal members get the full history; client users get the published-only view. |
| PATCH | `/api/v1/deliverables/{id:guid}` | cookie | Deliverables.Update | ClientPortalTests |  |
| POST | `/api/v1/deliverables/{id:guid}/archive` | cookie | Deliverables.Archive | SecondaryEndpointTests |  |
| GET | `/api/v1/deliverables/{id:guid}/change-requests` | cookie | Deliverables.ChangeRequests | SecondaryEndpointTests |  |
| POST | `/api/v1/deliverables/{id:guid}/change-requests` | cookie | Deliverables.CreateChangeRequest | SecondaryEndpointTests |  |
| POST | `/api/v1/deliverables/{id:guid}/publish` | cookie | Deliverables.Publish | ClientPortalTests, SecondaryEndpointTests | Publishes the selected version to clients (status → InReview). |
| GET | `/api/v1/deliverables/{id:guid}/reviews` | cookie | Deliverables.Reviews | SecondaryEndpointTests |  |
| POST | `/api/v1/deliverables/{id:guid}/reviews` | cookie | Deliverables.Review | ClientPortalTests | Client approval or change request on the CURRENT published version. 409 for invalid state/duplicates. |
| GET | `/api/v1/deliverables/{id:guid}/versions` | cookie | Deliverables.Versions | SecondaryEndpointTests |  |
| POST | `/api/v1/deliverables/{id:guid}/versions` | cookie | Deliverables.UploadVersion | ClientPortalTests, SecondaryEndpointTests | Multipart: file (+ optional notes). Creates the next version number atomically. |
| GET | `/api/v1/deliverables/{id:guid}/versions/{versionId:guid}/download` | cookie | Deliverables.Download | ClientPortalTests | Authorized download. Clients receive 404 for unpublished versions. |
| GET | `/api/v1/projects/{projectId:guid}/deliverables` | cookie | Deliverables.List | SecondaryEndpointTests |  |
| POST | `/api/v1/projects/{projectId:guid}/deliverables` | cookie | Deliverables.Create | ClientPortalTests, SecondaryEndpointTests |  |

### Gantt

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/projects/{projectId:guid}/gantt` | cookie | Gantt.Get | TimeAndReportTests | Timeline of scheduled tasks with progress, finish-to-start links and detected date conflicts. |
| GET | `/api/v1/tasks/{taskId:guid}/dependencies` | cookie | Gantt.List | SecondaryEndpointTests |  |
| POST | `/api/v1/tasks/{taskId:guid}/dependencies` | cookie | Gantt.Add | SecondaryEndpointTests, TimeAndReportTests | Adds "task depends on dependsOnTaskId". 422 for self/cross-project/cycles, 409 for duplicates. |
| DELETE | `/api/v1/tasks/{taskId:guid}/dependencies/{dependsOnTaskId:guid}` | cookie | Gantt.Remove | SecondaryEndpointTests |  |

### Kanban

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| DELETE | `/api/v1/kanban/columns/{columnId:guid}` | cookie | Kanban.DeleteColumn | SecondaryEndpointTests | Deletes a column; its cards move to moveTasksTo (or the default column). |
| PATCH | `/api/v1/kanban/columns/{columnId:guid}` | cookie | Kanban.UpdateColumn | SecondaryEndpointTests |  |
| GET | `/api/v1/projects/{projectId:guid}/kanban` | cookie | Kanban.Board | ProjectTaskTests | Full board: ordered columns with ordered cards (non-archived tasks). |
| GET | `/api/v1/projects/{projectId:guid}/kanban/columns` | cookie | Kanban.Columns | ProjectTaskTests, SecondaryEndpointTests |  |
| POST | `/api/v1/projects/{projectId:guid}/kanban/columns` | cookie | Kanban.CreateColumn | SecondaryEndpointTests |  |
| POST | `/api/v1/projects/{projectId:guid}/kanban/reorder` | cookie | Kanban.Reorder | ProjectTaskTests | Atomic board save (column order and/or complete card order per column). |

### Notifications

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/notifications` | cookie | Notifications.List | ClientPortalTests, ProjectTaskTests, SecondaryEndpointTests | Current user's notifications, newest first. |
| POST | `/api/v1/notifications/mark-all-read` | cookie | Notifications.MarkAllRead | ClientPortalTests |  |
| GET | `/api/v1/notifications/unread-count` | cookie | Notifications.UnreadCount | ClientPortalTests, ProjectTaskTests | Badge count for the notification bell. |
| DELETE | `/api/v1/notifications/{id:guid}` | cookie | Notifications.Delete | SecondaryEndpointTests |  |
| PATCH | `/api/v1/notifications/{id:guid}/read` | cookie | Notifications.MarkRead | ClientPortalTests |  |
| GET | `/api/v1/users/me/notification-preferences` | cookie | Notifications.GetPreferences | SecondaryEndpointTests |  |
| PUT | `/api/v1/users/me/notification-preferences` | cookie | Notifications.UpdatePreferences | ClientPortalTests |  |

### Projects

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/projects` | cookie | Projects.ListAll | SecondaryEndpointTests | All Projects across the caller's workspaces (filter with workspaceId, archived, status, search, sort). |
| GET | `/api/v1/projects/{id:guid}` | cookie | Projects.Get | ClientPortalTests, ProjectTaskTests |  |
| PATCH | `/api/v1/projects/{id:guid}` | cookie | Projects.Update | ProjectTaskTests |  |
| GET | `/api/v1/projects/{id:guid}/activity` | cookie | Projects.Activity | SecondaryEndpointTests |  |
| POST | `/api/v1/projects/{id:guid}/archive` | cookie | Projects.Archive | ProjectTaskTests |  |
| GET | `/api/v1/projects/{id:guid}/members` | cookie | Projects.Members | ProjectTaskTests |  |
| POST | `/api/v1/projects/{id:guid}/members` | cookie | Projects.AddMember | ProjectTaskTests |  |
| DELETE | `/api/v1/projects/{id:guid}/members/{userId:guid}` | cookie | Projects.RemoveMember | SecondaryEndpointTests |  |
| PATCH | `/api/v1/projects/{id:guid}/members/{userId:guid}` | cookie | Projects.UpdateMember | SecondaryEndpointTests |  |
| GET | `/api/v1/projects/{id:guid}/overview` | cookie | Projects.Overview | ProjectTaskTests |  |
| POST | `/api/v1/projects/{id:guid}/restore` | cookie | Projects.Restore | ProjectTaskTests |  |
| GET | `/api/v1/workspaces/{workspaceId:guid}/projects` | cookie | Projects.List | ProjectTaskTests |  |
| POST | `/api/v1/workspaces/{workspaceId:guid}/projects` | cookie | Projects.Create | ProjectTaskTests, TestApi, WorkspaceTests | Creates the project, the creator's Manager membership and the default Kanban columns atomically. |

### Reports

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/reports/dashboard` | cookie | Reports.Dashboard | TimeAndReportTests |  |
| GET | `/api/v1/reports/productivity` | cookie | Reports.Productivity | TimeAndReportTests |  |
| GET | `/api/v1/reports/projects` | cookie | Reports.Projects | TimeAndReportTests |  |
| GET | `/api/v1/reports/time` | cookie | Reports.Time | TimeAndReportTests |  |
| GET | `/api/v1/reports/time/export` | cookie | Reports.TimeCsv | TimeAndReportTests | CSV export of the time entries behind /reports/time (same filters and permissions). |

### Search

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/search` | cookie | Search.Search | ClientPortalTests, ProjectTaskTests | Global search (min 2 chars). Results only include resources the caller can open. |

### Tasks

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| DELETE | `/api/v1/attachments/{attachmentId:guid}` | cookie | TaskCollaboration.DeleteAttachment | SecondaryEndpointTests |  |
| GET | `/api/v1/attachments/{attachmentId:guid}/download` | cookie | TaskCollaboration.Download | SecondaryEndpointTests |  |
| DELETE | `/api/v1/comments/{commentId:guid}` | cookie | TaskCollaboration.DeleteComment | ProjectTaskTests | Author or project manager. |
| PATCH | `/api/v1/comments/{commentId:guid}` | cookie | TaskCollaboration.EditComment | ProjectTaskTests | Author only. |
| GET | `/api/v1/projects/{projectId:guid}/tasks` | cookie | Tasks.List | ClientPortalTests, ProjectTaskTests, WorkspaceTests |  |
| POST | `/api/v1/projects/{projectId:guid}/tasks` | cookie | Tasks.Create | ProjectTaskTests, SecondaryEndpointTests, TestApi, WorkspaceTests |  |
| GET | `/api/v1/tasks/mine` | cookie | Tasks.Mine | ProjectTaskTests | My Tasks: tasks assigned to the caller in projects they can see (server-side filtered). |
| DELETE | `/api/v1/tasks/{id:guid}` | cookie | Tasks.Delete | ProjectTaskTests | Soft delete (task creator or project manager). |
| GET | `/api/v1/tasks/{id:guid}` | cookie | Tasks.Get | ClientPortalTests, ProjectTaskTests, SecondaryEndpointTests |  |
| PATCH | `/api/v1/tasks/{id:guid}` | cookie | Tasks.Update | ProjectTaskTests, SecondaryEndpointTests |  |
| POST | `/api/v1/tasks/{id:guid}/archive` | cookie | Tasks.Archive | SecondaryEndpointTests |  |
| PATCH | `/api/v1/tasks/{id:guid}/position` | cookie | Tasks.Move | ProjectTaskTests | Drag-and-drop: move to a column at a 0-based index. Both columns are renumbered in one transaction. |
| POST | `/api/v1/tasks/{id:guid}/restore` | cookie | Tasks.Restore | SecondaryEndpointTests |  |
| PATCH | `/api/v1/tasks/{id:guid}/status` | cookie | Tasks.ChangeStatus | ProjectTaskTests, TimeAndReportTests | Changes status; the card moves to the first column mapped to that status (see Kanban model). |
| GET | `/api/v1/tasks/{taskId:guid}/activity` | cookie | TaskCollaboration.Activity | SecondaryEndpointTests |  |
| POST | `/api/v1/tasks/{taskId:guid}/assignees` | cookie | TaskCollaboration.AddAssignee | ProjectTaskTests, TimeAndReportTests |  |
| DELETE | `/api/v1/tasks/{taskId:guid}/assignees/{userId:guid}` | cookie | TaskCollaboration.RemoveAssignee | SecondaryEndpointTests |  |
| GET | `/api/v1/tasks/{taskId:guid}/attachments` | cookie | TaskCollaboration.Attachments | SecondaryEndpointTests |  |
| POST | `/api/v1/tasks/{taskId:guid}/attachments` | cookie | TaskCollaboration.Upload | ProjectTaskTests, SecondaryEndpointTests | Multipart upload (field file), max 20 MB by default; allow-listed types with content sniffing. |
| GET | `/api/v1/tasks/{taskId:guid}/checklist` | cookie | TaskCollaboration.Checklist | ProjectTaskTests |  |
| POST | `/api/v1/tasks/{taskId:guid}/checklist` | cookie | TaskCollaboration.AddChecklistItem | ProjectTaskTests, SecondaryEndpointTests |  |
| POST | `/api/v1/tasks/{taskId:guid}/checklist/reorder` | cookie | TaskCollaboration.ReorderChecklist | SecondaryEndpointTests |  |
| DELETE | `/api/v1/tasks/{taskId:guid}/checklist/{itemId:guid}` | cookie | TaskCollaboration.DeleteChecklistItem | ProjectTaskTests |  |
| PATCH | `/api/v1/tasks/{taskId:guid}/checklist/{itemId:guid}` | cookie | TaskCollaboration.UpdateChecklistItem | ProjectTaskTests |  |
| GET | `/api/v1/tasks/{taskId:guid}/comments` | cookie | TaskCollaboration.Comments | ClientPortalTests, ProjectTaskTests |  |
| POST | `/api/v1/tasks/{taskId:guid}/comments` | cookie | TaskCollaboration.AddComment | ClientPortalTests, ProjectTaskTests |  |

### TimeTracking

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/time-entries` | cookie | TimeTracking.List | ClientPortalTests, TimeAndReportTests |  |
| POST | `/api/v1/time-entries` | cookie | TimeTracking.Create | SecondaryEndpointTests, TimeAndReportTests |  |
| DELETE | `/api/v1/time-entries/{id:guid}` | cookie | TimeTracking.Delete | SecondaryEndpointTests |  |
| GET | `/api/v1/time-entries/{id:guid}` | cookie | TimeTracking.Get | SecondaryEndpointTests, TimeAndReportTests |  |
| PATCH | `/api/v1/time-entries/{id:guid}` | cookie | TimeTracking.Update | TimeAndReportTests |  |
| DELETE | `/api/v1/timers/active` | cookie | TimeTracking.Discard | SecondaryEndpointTests | Discards the active timer without recording time. |
| GET | `/api/v1/timers/active` | cookie | TimeTracking.Active | SecondaryEndpointTests, TimeAndReportTests | Current user's running/paused timer (survives page reloads); data.active is null when none. |
| POST | `/api/v1/timers/pause` | cookie | TimeTracking.Pause | TimeAndReportTests |  |
| POST | `/api/v1/timers/resume` | cookie | TimeTracking.Resume | TimeAndReportTests |  |
| POST | `/api/v1/timers/start` | cookie | TimeTracking.Start | SecondaryEndpointTests, TimeAndReportTests | 409 timer_already_running if one exists (enforced by the database, also under concurrency). |
| POST | `/api/v1/timers/stop` | cookie | TimeTracking.Stop | TimeAndReportTests | Stops the timer and creates a time entry. A repeated stop returns 409 no_active_timer. |
| GET | `/api/v1/timesheets` | cookie | TimeTracking.Timesheet | TimeAndReportTests | Daily/weekly timesheet with per-day, per-project and per-task totals. |

### Users

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/users/me` | cookie | Users.GetMe | AuthTests, SecondaryEndpointTests |  |
| PATCH | `/api/v1/users/me` | cookie | Users.UpdateMe | AuthTests |  |
| DELETE | `/api/v1/users/me/avatar` | cookie | Users.DeleteAvatar | SecondaryEndpointTests |  |
| PUT | `/api/v1/users/me/avatar` | cookie | Users.UploadAvatar | AuthTests, SecondaryEndpointTests | Multipart upload (field file): PNG/JPEG/GIF/WebP, max 5 MB by default. |
| POST | `/api/v1/users/me/email` | cookie | Users.ChangeEmail | SecondaryEndpointTests | Starts an e-mail change (re-authentication with the current password; confirmation link sent to the new address). |
| GET | `/api/v1/users/me/preferences` | cookie | Users.GetPreferences | SecondaryEndpointTests |  |
| PUT | `/api/v1/users/me/preferences` | cookie | Users.UpdatePreferences | AuthTests |  |
| GET | `/api/v1/users/{userId:guid}/avatar` | cookie | Users.GetAvatar | SecondaryEndpointTests |  |

### Workspaces

| Method | Route | Auth | Action | Integration tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/invitations/{token}` | anonymous | Invitations.Preview | WorkspaceTests | Public preview for the accept page (masked e-mail, workspace name, role, status). |
| POST | `/api/v1/invitations/{token}/accept` | cookie | Invitations.Accept | SecondaryEndpointTests, TestApi, WorkspaceTests |  |
| POST | `/api/v1/invitations/{token}/reject` | cookie | Invitations.Reject | SecondaryEndpointTests |  |
| GET | `/api/v1/users/me/invitations` | cookie | Invitations.Mine | SecondaryEndpointTests | Pending invitations addressed to the signed-in user's e-mail (onboarding screen). |
| POST | `/api/v1/users/me/invitations/{invitationId:guid}/accept` | cookie | Invitations.AcceptMine | SecondaryEndpointTests |  |
| POST | `/api/v1/users/me/invitations/{invitationId:guid}/reject` | cookie | Invitations.RejectMine | SecondaryEndpointTests |  |
| GET | `/api/v1/workspaces` | cookie | Workspaces.List | AuthTests, ClientPortalTests, WorkspaceTests | My Workspaces: only workspaces the caller belongs to. |
| POST | `/api/v1/workspaces` | cookie | Workspaces.Create | AuthTests, TestApi, WorkspaceTests | Creates the workspace and the caller's Owner membership atomically. |
| GET | `/api/v1/workspaces/{id:guid}` | cookie | Workspaces.Get | ClientPortalTests, WorkspaceTests |  |
| PATCH | `/api/v1/workspaces/{id:guid}` | cookie | Workspaces.Update | WorkspaceTests |  |
| GET | `/api/v1/workspaces/{id:guid}/activity` | cookie | Workspaces.Activity | SecondaryEndpointTests |  |
| POST | `/api/v1/workspaces/{id:guid}/archive` | cookie | Workspaces.Archive | WorkspaceTests |  |
| DELETE | `/api/v1/workspaces/{id:guid}/icon` | cookie | Workspaces.DeleteIcon | SecondaryEndpointTests |  |
| GET | `/api/v1/workspaces/{id:guid}/icon` | cookie | Workspaces.GetIcon | SecondaryEndpointTests |  |
| PUT | `/api/v1/workspaces/{id:guid}/icon` | cookie | Workspaces.UploadIcon | SecondaryEndpointTests |  |
| GET | `/api/v1/workspaces/{id:guid}/invitations` | cookie | Workspaces.Invitations | WorkspaceTests |  |
| POST | `/api/v1/workspaces/{id:guid}/invitations` | cookie | Workspaces.Invite | SecondaryEndpointTests, TestApi, WorkspaceTests |  |
| DELETE | `/api/v1/workspaces/{id:guid}/invitations/{invitationId:guid}` | cookie | Workspaces.Revoke | WorkspaceTests | Revokes a pending invitation. |
| POST | `/api/v1/workspaces/{id:guid}/invitations/{invitationId:guid}/resend` | cookie | Workspaces.Resend | WorkspaceTests | Issues a new token (the old link stops working) and extends the expiry. |
| GET | `/api/v1/workspaces/{id:guid}/members` | cookie | Workspaces.Members | WorkspaceTests |  |
| DELETE | `/api/v1/workspaces/{id:guid}/members/{userId:guid}` | cookie | Workspaces.RemoveMember | WorkspaceTests | Remove a member (or leave, when userId is the caller). The owner can never be removed. |
| PATCH | `/api/v1/workspaces/{id:guid}/members/{userId:guid}` | cookie | Workspaces.UpdateMember | WorkspaceTests | Change a member's role (Admin/Member/Viewer). Owner changes only through transfer-ownership. |
| GET | `/api/v1/workspaces/{id:guid}/overview` | cookie | Workspaces.Overview | WorkspaceTests |  |
| POST | `/api/v1/workspaces/{id:guid}/restore` | cookie | Workspaces.Restore | WorkspaceTests |  |
| POST | `/api/v1/workspaces/{id:guid}/transfer-ownership` | cookie | Workspaces.TransferOwnership | WorkspaceTests |  |

---

## Additions in Security, Auth, SMTP & Feature Gap Release (Total: 196 routes)

### Admin Diagnostics & Audit
| Method | Route | Auth | Action | Integration / Unit tests | Notes |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/audit-logs` | cookie (Owner/Admin) | AuditLogs.List | SecurityAndAuthHardeningTests | Filtered security audit events (`eventType`, `from`, `to`, `page`, `pageSize`). |
| GET | `/api/v1/admin/email/check` | cookie (Owner/Admin) | EmailDiagnostics.Check | EmailOutboxTests | Verifies active email configuration and SMTP connectivity without leaking secrets. |
| POST | `/api/v1/admin/email/test` | cookie (Owner/Admin) | EmailDiagnostics.SendTest | EmailOutboxTests | Enqueues a localized test email (`rate limited`). |

### Auth 2FA, Step-Up, Sessions & External OIDC
| Method | Route | Auth | Action | Tests | Notes |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/2fa/verify` | anonymous (token-bound) | Auth.VerifyTwoFactor | SecurityAndAuthHardeningTests | Completes login with TOTP or hashed recovery code; optional trusted device cookie. |
| GET | `/api/v1/auth/2fa/status` | cookie | Auth.TwoFactorStatus | SecurityAndAuthHardeningTests | Returns enabled state and remaining recovery code count. |
| POST | `/api/v1/auth/2fa/setup` | cookie | Auth.BeginTwoFactorSetup | SecurityAndAuthHardeningTests | Generates shared secret & `otpauth://` URI. |
| POST | `/api/v1/auth/2fa/enable` | cookie | Auth.EnableTwoFactor | SecurityAndAuthHardeningTests | Verifies first TOTP code and returns one-time recovery codes. |
| POST | `/api/v1/auth/2fa/disable` | cookie + step-up | Auth.DisableTwoFactor | SecurityAndAuthHardeningTests | Requires current password or valid 2FA code. |
| POST | `/api/v1/auth/2fa/recovery-codes` | cookie + step-up | Auth.RegenerateRecoveryCodes | SecurityAndAuthHardeningTests | Replaces hashed recovery codes. |
| POST | `/api/v1/auth/step-up` | cookie | Auth.VerifyStepUp | SecurityAndAuthHardeningTests | Establishes short-lived step-up confirmation via password or 2FA code. |
| GET | `/api/v1/users/me/sessions` | cookie | Auth.Sessions | SecurityAndAuthHardeningTests | Lists active user sessions (device, IP prefix, last seen, `isCurrent`). |
| DELETE | `/api/v1/users/me/sessions/{sessionId:guid}` | cookie | Auth.RevokeSession | SecurityAndAuthHardeningTests | Revokes a single session immediately on next validation. |
| GET | `/api/v1/auth/external/providers` | anonymous | Auth.ExternalProviders | AuthTests | Reports whether Google OIDC login is enabled. |
| GET | `/api/v1/auth/external/google/challenge` | anonymous | Auth.GoogleChallenge | — | Initiates Google OpenID Connect sign-in (when configured). |
| GET | `/api/v1/auth/external/google/callback` | anonymous | Auth.GoogleCallback | — | Completes verified Google OIDC sign-in / linking. |

### Users Privacy (GDPR Export & Anonymisation)
| Method | Route | Auth | Action | Tests | Notes |
|---|---|---|---|---|---|
| POST | `/api/v1/users/me/export` | cookie + step-up | Users.ExportData | SecurityAndAuthHardeningTests | Exports server-held account, workspace, preference, notification & task summary data. |
| POST | `/api/v1/users/me/delete` | cookie + step-up | Users.DeleteAccount | SecurityAndAuthHardeningTests | Anonymises account, revokes sessions, requires `"DELETE"` confirmation (blocks if sole owner of active workspace). |

### Milestones, Labels, Task Templates, Deliverable Comments, Timer & Portal Feeds
| Method | Route | Auth | Tests | Notes |
|---|---|---|---|---|
| GET/POST | `/api/v1/projects/{projectId:guid}/milestones` | cookie | FeatureGapTests | List & create milestones with `ShareWithClient`, progress stats & rowVersion. |
| PATCH/DELETE | `/api/v1/milestones/{milestoneId:guid}` | cookie | FeatureGapTests | Update/delete milestone safely without deleting linked tasks. |
| GET/POST/DELETE | `/api/v1/projects/{projectId:guid}/labels`, `/api/v1/labels/{labelId:guid}` | cookie | FeatureGapTests | Project-scoped labels with hex color validation. |
| PUT | `/api/v1/tasks/{taskId:guid}/labels` | cookie | FeatureGapTests | Replace task labels within same project. |
| POST | `/api/v1/tasks/{taskId:guid}/move-project` | cookie | FeatureGapTests | Move task safely to another accessible project & column inside same workspace. |
| POST | `/api/v1/comments/{commentId:guid}/attachments` | cookie | FeatureGapTests | Attach file directly to a task comment. |
| GET/POST/PATCH/DELETE | `/api/v1/workspaces/{id:guid}/task-templates`, `/api/v1/task-templates/{id:guid}` | cookie | FeatureGapTests | Workspace task templates CRUD. |
| POST | `/api/v1/projects/{id:guid}/tasks/from-template/{templateId:guid}` | cookie | FeatureGapTests | Instantiate a task + checklist items atomically from a template. |
| PATCH | `/api/v1/timers/active` | cookie | FeatureGapTests | Switch active running/paused timer's project/task without losing elapsed time. |
| GET/POST | `/api/v1/deliverables/{id:guid}/comments` | cookie | FeatureGapTests | Plain deliverable comments (`isInternal` hidden from client portal users). |
| GET | `/api/v1/client-portal/projects/{id:guid}/milestones` | cookie (client) | FeatureGapTests | Client-shared milestones (`ShareWithClient = true`) only. |
| GET | `/api/v1/client-portal/activity` | cookie (client) | FeatureGapTests | Paginated portal activity feed for projects shared with client. |
