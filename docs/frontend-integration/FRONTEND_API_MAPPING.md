# Frontend → API mapping

> **Status:** all 90 interactive pages in `frontend/` are **implemented** against the TaskFlow API in `frontend/js/services/api/` and page modules (see [FRONTEND_INTEGRATION_GUIDE.md](FRONTEND_INTEGRATION_GUIDE.md) and [FRONTEND_PAGE_STATUS.md](FRONTEND_PAGE_STATUS.md)). All API contracts have been verified against the ASP.NET Core controllers (`check-sdk-contract.mjs`: 196 server routes, 196 SDK calls), `fake-api.mjs` adapter tests, and `TaskFlow.IntegrationTests`.
>
> **Settings fields kept locally alongside server persistence:** profile *location* and *bio*; privacy toggles (alongside live `POST /users/me/export` and `POST /users/me/delete`); notification channels, digest/quiet hours and *dueReminders*/*statusChanges*; display options (date/time format, density, default view...).
> The five server notification flags map as: `taskAssignments`→`notifyTaskAssigned`, `mentions`→`notifyTaskComments`, `teamInvitations`→`notifyInvitations`, `deliverableReviews`+`clientFeedback`→`notifyDeliverables`, `projectUpdates`→`notifyProjectMembership`.

Conventions for every row: all paths are under `/api/v1`. Mutations need `X-XSRF-TOKEN`. **Loading:** disable the
submitting control (`guardSubmit`) and show a spinner (`onLoadingChange`). **401** → go to the login page with
`returnUrl`. **403** → show "access denied" for that action. **404** → "not found or no longer shared". **409** → reload
and show the server message. **422** → show `message` near the action. **400** → `showFieldErrors(form, err)` (keys are
camelCase field names). **Empty:** paged lists return `items: []` with `totalCount: 0`; render the empty state, never a
fake row. "SDK" refers to `createTaskFlowSdk()` from `backend/frontend-api-sdk/js/index.js`.

## Global / public / auth / profile

| Screen | Interaction | Method & path | Request | Response `data` | Permission | Errors / empty / loading | SDK |
|---|---|---|---|---|---|---|---|
| Any page load | CSRF bootstrap | GET `/auth/csrf-token` | – | `{token, headerName}` | public | network → offline banner | `api.client.refreshCsrf()` (automatic) |
| Any page load | Session check | GET `/auth/me` | – | `{user, workspaceCount, pendingInvitationCount, isClientUser, needsOnboarding}` | signed in | 401 → show public nav | `api.auth.currentSession()` |
| Register | Submit | POST `/auth/register` | `{fullName,email,password,confirmPassword}` | message (202) | public, rate-limited | 400 field errors (password policy under `password`); 429 | `api.auth.register()` |
| Confirm e-mail | Open link `?userId&token` | POST `/auth/verify-email` | `{userId, token}` | message | public | 400 `token` invalid/expired → offer resend | `api.auth.verifyEmail()` |
| Resend e-mail | Submit | POST `/auth/resend-verification` | `{email}` | generic message | public | always 200 (anti-enumeration) | `api.auth.resendVerification()` |
| Login | Submit | POST `/auth/login` | `{email,password,rememberMe,captchaToken}` | `{user, csrfToken}` or `{requiresTwoFactor, twoFactorToken, twoFactorMethod}` | public, per-IP & per-account limited | 401 `invalid_credentials` / `account_locked`; 403 `email_not_confirmed`; 429 `rate_limit_exceeded` | `api.auth.login()` |
| Login (2FA) | Verify TOTP / recovery | POST `/auth/2fa/verify` | `{twoFactorToken,code,isRecoveryCode,rememberDevice}` | `{user, csrfToken}` | public (token-bound) | 401 invalid/expired token or code | `api.auth.verifyTwoFactor()` |
| Security (2FA) | Status / setup / enable / disable / codes | GET `/auth/2fa/status`; POST `/auth/2fa/setup\|enable\|disable\|recovery-codes` | `{code}` or `{currentPassword,twoFactorCode}` | status / secret URI / codes | signed in (step-up on disable/regen) | 400 invalid code; 403 step-up required | `twoFactorStatus()`, `beginTwoFactorSetup()`, `enableTwoFactor()`, `disableTwoFactor()`, `regenerateRecoveryCodes()` |
| Security (Sessions) | List / revoke active devices | GET `/users/me/sessions`; DELETE `/users/me/sessions/{id}` | – | `[{id,userAgent,ipPrefix,isCurrent,lastSeenAt}]` / 204 | signed in | revoking marks session invalidated on next cookie validation | `api.auth.sessions()`, `revokeSession()` |
| Forgot password | Submit | POST `/auth/forgot-password` | `{email}` | generic message | public | always 200 | `api.auth.forgotPassword()` |
| Reset password | Submit (link `?email&token`) | POST `/auth/reset-password` | `{email,token,newPassword,confirmPassword}` | message | public | 400 `token` / `newPassword` | `api.auth.resetPassword()` |
| Logout | Click | POST `/auth/logout` | – | message | signed in | – | `api.auth.logout()` |
| Security | Change password | POST `/auth/change-password` | `{currentPassword,newPassword,confirmPassword}` | message | signed in | 400 `currentPassword` | `api.auth.changePassword()` |
| Security | Sign out all devices | POST `/auth/sign-out-everywhere` | – | message | signed in | – | `api.auth.signOutEverywhere()` |
| Security | Change e-mail | POST `/users/me/email` → link → POST `/auth/confirm-email-change` | `{newEmail,currentPassword}` / `{userId,newEmail,token}` | message | signed in / token | 400 wrong password; 409 `email_in_use` | `api.users.requestEmailChange()`, `api.auth.confirmEmailChange()` |
| Account / Privacy | Export personal data | POST `/users/me/export` | `{currentPassword,twoFactorCode}` | JSON export bundle | signed in (step-up) | 403 step-up required | `api.users.exportData()` |
| Account | Anonymise & delete account | POST `/users/me/delete` | `{currentPassword,twoFactorCode,confirmation:"DELETE"}` | message | signed in (step-up) | clears session cookie; blocks deletion if sole owner of active workspace | `api.users.deleteAccount()` |
| Profile | Load / save | GET / PATCH `/users/me` | `{fullName,jobTitle,phoneNumber}` | UserProfile | self | 400 | `api.users.me()`, `updateProfile()` |
| Profile | Avatar upload / remove / show | PUT / DELETE `/users/me/avatar`; GET `/users/{id}/avatar` | multipart `file` (png/jpg/gif/webp ≤5 MB) | UserProfile / image | self; viewers sharing a workspace | 400 type/size; 404 no avatar → initials | `uploadAvatar()`, `deleteAvatar()`, `avatarUrl(id)` |
| Preferences | Load / save | GET / PUT `/users/me/preferences` | `{timeZone,currency,language,theme,weekStartsOn}` | prefs | self | 400 unknown time zone | `preferences()`, `updatePreferences()` |
| Onboarding | Pending invitations | GET `/users/me/invitations`; POST `…/{id}/accept|reject` | – | `[{id,workspaceName,role,…}]` | confirmed e-mail | empty → "create your first workspace" | `myInvitations()`, `acceptMyInvitation()` |
| Notification bell | Badge | GET `/notifications/unread-count` | – | `{unreadCount}` | self | poll every 60 s (paused while tab hidden) | `api.notifications.pollUnread()` |
| Notification list | List / read / all read / delete | GET `/notifications`; PATCH `/{id}/read`; POST `/mark-all-read`; DELETE `/{id}` | `unreadOnly,type,page` | paged | own only (others → 404) | empty list state | `list()`, `markRead()`, `markAllRead()`, `remove()` |
| Notification settings | Load / save | GET / PUT `/users/me/notification-preferences` | 5 booleans | prefs | self | 400 if any missing | `preferences()`, `updatePreferences()` |
| Global search | Type ≥2 chars | GET `/search?q=&workspaceId=&types=&limit=` | – | `{query, hits:[{type,id,title,subtitle,url}]}` | permission-filtered | abort the previous request (AbortController); empty → "no results" | `api.reports.search()` |
| Dashboard home | Cards, status chart, upcoming, activity | GET `/dashboard/overview?workspaceId=` | – | `{counts, taskStatusDistribution, upcomingTasks, recentActivity}` | signed in | zero-filled chart | `api.reports.overview()` |
| Access denied | Rendered on 403 | – | – | – | – | `onForbidden` hook | – |

## Workspaces and projects (screens 1–12)

| # Screen | Interaction | Method & path | Request | Response | Permission | Notes | SDK |
|---|---|---|---|---|---|---|---|
| 1 My Workspaces | List, search, filter, paginate | GET `/workspaces?search&type&archived&sortBy&page&pageSize` | – | paged `WorkspaceSummary {id,name,slug,type,iconUrl,myRole,memberCount,projectCount,isArchived}` | member | select active workspace = client-side choice (`localStorage` may hold the **id only**) | `api.workspaces.list()` |
| 2 Create Workspace | Submit | POST `/workspaces` (+ PUT `/workspaces/{id}/icon`) | `{name,type,description,timeZone,currency}` | WorkspaceDetail (201) | signed in | owner membership is atomic | `create()`, `uploadIcon()` |
| 3 Overview | Load | GET `/workspaces/{id}/overview` | – | `{workspace{…permittedActions}, counts{projects,activeProjects,archivedProjects,members,openTasks,completedTasks,overdueTasks,clients}, recentActivity}` | member | show/hide buttons from `permittedActions` | `overview()` |
| 3 Overview | Activity feed (more) | GET `/workspaces/{id}/activity` | page | paged Activity | member | private-project activity is hidden | `activity()` |
| 4 Settings | Save | PATCH `/workspaces/{id}` | partial + `rowVersion` | WorkspaceDetail | Owner/Admin | 409 `concurrency_conflict` → reload | `update()` |
| 4 Settings | Icon | PUT / DELETE `/workspaces/{id}/icon`; GET icon | multipart | detail / image | Owner/Admin (view: member) | 400 type | `uploadIcon()`, `iconUrl()` |
| 4 Settings | Archive / restore (confirm modal) | POST `/workspaces/{id}/archive|restore` | – | detail | **Owner** | 409 `already_archived` / `not_archived` | `archive()`, `restore()` |
| 5 Members | List | GET `/workspaces/{id}/members?role&search` | – | paged `{userId,fullName,email,avatarUrl,role,joinedAt,isOwner}` | member | – | `members()` |
| 5 Members (manage-member modal) | Change role | PATCH `/workspaces/{id}/members/{userId}` | `{role}` | Member | Owner; Admin for Member/Viewer | 422 `last_owner`; 403 | `changeMemberRole()` |
| 5 Members | Remove / leave | DELETE `/workspaces/{id}/members/{userId}` | – | 204 | Owner/Admin (self: anyone but the owner) | 422 `last_owner` | `removeMember()` |
| 5 Members | Transfer ownership (confirm) | POST `/workspaces/{id}/transfer-ownership` | `{newOwnerUserId,rowVersion}` | detail | **Owner** | 422 `not_a_member`; 409 | `transferOwnership()` |
| 6 Invitations (invite modal) | Invite | POST `/workspaces/{id}/invitations` | `{email, role}` | Invitation (201) | Owner/Admin (Admin: Member/Viewer only) | 409 `already_member` / `invitation_pending` | `invite()` |
| 6 Invitations | List with status | GET `/workspaces/{id}/invitations?status` | – | paged `{…status: Pending/Expired/…}` | Owner/Admin | – | `invitations()` |
| 6 Invitations | Resend / revoke | POST `…/{invId}/resend`; DELETE `…/{invId}` | – | Invitation / 204 | Owner/Admin | 409 `invitation_not_pending` | `resendInvitation()`, `revokeInvitation()` |
| 6 Accept page | Preview, accept, reject | GET / POST `/invitations/{token}[/accept|/reject]` | – | preview `{workspaceName,role,emailMasked,status}` / `{workspaceId,…}` | preview public; accept by the matching confirmed account | 403 `invitation_email_mismatch`; 409 used/revoked/expired | `previewInvitation()`, `acceptInvitation()` |
| 7 All Projects | List, filter, sort, archived toggle | GET `/projects?workspaceId&archived&status&priority&search&sortBy` or `/workspaces/{id}/projects` | – | paged `ProjectSummary {…progressPercent,taskCount,memberCount}` | visible projects only | empty state | `api.projects.listAll()`, `list()` |
| 8 Create Project | Submit | POST `/workspaces/{id}/projects` | `{name,description,status,priority,visibility,startDate,dueDate,budgetAmount,memberIds}` | ProjectDetail (201) | Owner/Admin/Member | 400 due<start; 422 `not_workspace_member` | `create()` |
| 9 Project Overview | Load | GET `/projects/{id}/overview` | – | `{project, progressPercent, tasks{total,open,completed,overdue,dueThisWeek,unassigned,byStatus}, members, recentActivity, trackedSeconds, deliverableCount}` | View | – | `overview()` |
| 10 Settings / Edit | Save, archive/restore | PATCH `/projects/{id}`; POST `/archive|/restore` | partial + clear* flags + `rowVersion` | ProjectDetail | Manage | 409 conflict / archived | `update()`, `archive()`, `restore()` |
| 11 Project Members | List / add / change / remove | GET/POST `/projects/{id}/members`; PATCH/DELETE `/projects/{id}/members/{userId}` | `{userId, accessLevel}` | members | View / Manage | 422 `not_workspace_member`, `viewer_cannot_edit`; 409 `already_member` | `members()`, `addMember()`, `changeMember()`, `removeMember()` |
| 12 Archived Projects | List / restore | GET `/projects?archived=true[&workspaceId]`; POST `/projects/{id}/restore` | – | paged | Manage to restore | – | `listAll({archived:true})` |

## Tasks and Kanban

| Screen | Interaction | Method & path | Request | Response | Permission | Notes | SDK |
|---|---|---|---|---|---|---|---|
| Project task list | Filter / search / sort / page | GET `/projects/{id}/tasks?status&priority&assigneeId&columnId&dueFrom&dueTo&overdue&unassigned&archived&search&sortBy` | – | paged TaskListItem | View | – | `api.tasks.list()` |
| My Tasks | List | GET `/tasks/mine?workspaceId&projectId&includeCompleted&…` | – | paged | self | default sort by due date | `mine()` |
| Create / Edit task | Submit | POST `/projects/{id}/tasks`; PATCH `/tasks/{id}` | see API_CONTRACTS | TaskDetail | Edit | 422 `assignee_not_eligible`, `invalid_column`; 409 | `create()`, `update()` |
| Task detail | Load | GET `/tasks/{id}` | – | TaskDetail (`canEdit`, `canDelete`) | View | 404 hidden/deleted | `get()` |
| Close / reopen | Status change | PATCH `/tasks/{id}/status` | `{status,rowVersion}` | TaskDetail | Edit | the card moves to the mapped column | `setStatus()` |
| Archive / restore / delete | Click (confirm) | POST `/tasks/{id}/archive|restore`; DELETE `/tasks/{id}` | – | detail / 204 | Edit; delete = creator or Manage | soft delete | `archive()`, `restore()`, `remove()` |
| Assignees | Add / remove | POST `/tasks/{id}/assignees`; DELETE `/tasks/{id}/assignees/{userId}` | `{userId}` | `[UserRef]` | Edit | 422 not eligible; 409 already | `addAssignee()`, `removeAssignee()` |
| Checklist | CRUD, toggle, reorder | GET/POST `/tasks/{id}/checklist`; PATCH/DELETE `/tasks/{id}/checklist/{itemId}`; POST `/checklist/reorder` | `{title,position}` / `{isCompleted}` / `{itemIds}` | items | View / Edit | positions are always contiguous | `checklist()`, `toggleChecklistItem()`, `reorderChecklist()` |
| Comments | List / add / edit / delete | GET/POST `/tasks/{id}/comments`; PATCH/DELETE `/comments/{id}` | `{body}` | paged Comment (`canEdit`,`canDelete`) | View / Edit; edit = author; delete = author or Manage | – | `comments()`, `addComment()`, `editComment()`, `deleteComment()` |
| Attachments | List / upload / download / delete | GET/POST `/tasks/{id}/attachments`; GET `/attachments/{id}/download`; DELETE `/attachments/{id}` | multipart `file` ≤20 MB | Attachment | View / Edit; delete = uploader or Manage | 400 type mismatch; downloads need the cookie | `attachments()`, `uploadAttachment()`, `downloadAttachment()` |
| Activity history | List | GET `/tasks/{id}/activity` | page | paged | View | – | `activity()` |
| Kanban board | Load | GET `/projects/{id}/kanban?assigneeId&priority&search` | – | `{columns:[{column, cards}], isReadOnly}` | View | `isReadOnly` → disable drag | `api.kanban.board()` |
| Kanban | Drag card | PATCH `/tasks/{id}/position` | `{columnId, position}` | TaskDetail | Edit | reload the board afterwards; 409 → reload | `api.tasks.move()` |
| Kanban | Multi-card save | POST `/projects/{id}/kanban/reorder` | full column orders | Board | Edit (column order: Manage) | 409 `stale_board` → reload | `api.kanban.reorder()`, `payloadFromDom()` |
| Kanban columns | Add / rename / map status / delete | POST `/projects/{id}/kanban/columns`; PATCH/DELETE `/kanban/columns/{id}?moveTasksTo=` | `{name,mappedStatus,position,wipLimit,isDefault}` | Column | Manage | 409 `duplicate_column`; 422 `last_column` | `createColumn()`, `updateColumn()`, `deleteColumn()` |

**Kanban model:** columns are the source of truth for card placement. A column may map to a status. See
[ARCHITECTURE.md](../architecture/ARCHITECTURE.md#design-decisions).

## Time / calendar / Gantt / reports

| Screen | Interaction | Method & path | Request | Response | Permission | Notes | SDK |
|---|---|---|---|---|---|---|---|
| Timer widget | Load (survives reload) | GET `/timers/active` | – | `{active: Timer\|null}` | self | tick locally with `liveSeconds(timer)` | `api.time.activeTimer()` |
| Timer widget | Start / pause / resume / stop / discard | POST `/timers/start|pause|resume|stop`; DELETE `/timers/active` | start: `{projectId,taskId,description,isBillable}` | Timer / `{entry}` | Edit on project | 409 `timer_already_running`, `timer_already_paused`, `no_active_timer` | `start()`, `pause()`, `resume()`, `stop()`, `discard()` |
| Time entries table | List / filter | GET `/time-entries?from&to&workspaceId&projectId&taskId&isBillable&page` | – | paged TimeEntry (`canEdit`) | own; team with `allUsers=true` (Owner/Admin) | display in local time | `entries()` |
| Manual entry | Create / edit / delete | POST `/time-entries`; PATCH/DELETE `/time-entries/{id}` | `{projectId,taskId,startedAt,endedAt,description,isBillable}` (UTC ISO) | TimeEntry | own only | 400 range; 409 `time_entry_overlap` | `createEntry()`, `updateEntry()`, `deleteEntry()` |
| Timesheet (daily/weekly) | Load | GET `/timesheets?from&to&timeZone&workspaceId&projectId&userId` | – | `{days[], byProject[], byTask[], totals}` | self; others = Owner/Admin | range ≤ 93 days | `timesheet()` |
| Calendar | Month/week view | GET `/calendar/events?from&to&workspaceId&projectId&mineOnly&include*` | ISO range ≤ 366 days | `[CalendarItem]` (unique ids per source) | visible data only | `[]` for an empty range | `api.calendar.items()` |
| Calendar | Event CRUD | POST `/calendar/events`; GET/PATCH/DELETE `/calendar/events/{id}` | `{workspaceId,projectId,title,startAt,endAt,allDay,visibility}` | CalendarEvent | create: Owner/Admin/Member; edit: creator or Owner/Admin | 400 end<start | `createEvent()`, … |
| Gantt | Timeline | GET `/projects/{id}/gantt` | – | `{tasks, links, conflicts, rangeStart, rangeEnd, unscheduledTaskCount}` | View | conflicts are reported, never auto-fixed | `api.gantt.get()` |
| Gantt | Dependencies | GET/POST `/tasks/{id}/dependencies`; DELETE `/tasks/{id}/dependencies/{dependsOn}` | `{dependsOnTaskId}` | `[DependencyRef]` | View / Edit | 422 cycle/self/cross-project; 409 exists | `addDependency()`, `removeDependency()` |
| Reports dashboard | Charts | GET `/reports/dashboard?workspaceId&from&to&projectId&userId` | – | totals + 5 ChartDtos + `range.scope` | member (team scope: Owner/Admin) | zero-filled series | `api.reports.dashboard()` |
| Project report | Table | GET `/reports/projects?workspaceId&status&includeArchived&page` | – | `{range, projects: paged rows}` | member | – | `projects()` |
| Productivity | Charts + members | GET `/reports/productivity?workspaceId&from&to&userId` | – | `{tasksCompleted, tasksCreated, averageCycleDays, completedVsCreatedPerDay, members[]}` | Self vs Team | 403 for others' data | `productivity()` |
| Time report | Chart + export | GET `/reports/time?groupBy=project|user|task|day`; GET `/reports/time/export` | – | `{chart, rows, totals}` / CSV | Self vs Team | CSV is formula-injection safe | `time()`, `exportTimeCsv()` |

## Clients / portal / deliverables

| Screen | Interaction | Method & path | Request | Response | Permission | Notes | SDK |
|---|---|---|---|---|---|---|---|
| Clients list | List / search | GET `/clients?workspaceId&status&search&page` | – | paged ClientSummary | Owner/Admin/Member | Viewer → 403 | `api.clients.list()` |
| Client create / edit / archive | Submit | POST `/clients`; PATCH `/clients/{id}` | `{workspaceId,displayName,companyName,contactEmail,phone,notes,status}` | ClientDetail | Owner/Admin | archiving hides the portal immediately | `create()`, `update()` |
| Client details | Load | GET `/clients/{id}` | – | `{…contacts, portalUsers, projects, pendingInvitations, canManage}` | Owner/Admin/Member | – | `get()` |
| Contacts | Add / edit / delete | POST `/clients/{id}/contacts`; PUT/DELETE `/clients/{id}/contacts/{contactId}` | `{fullName,email,phone,title,isPrimary}` | Contact | Owner/Admin | single primary | `addContact()`, … |
| Invite client user | Submit | POST `/clients/{id}/invitations`; DELETE `…/{invId}` | `{email, expiryDays}` | ClientInvitation | Owner/Admin | re-invite revokes the old link | `invite()`, `revokeInvitation()` |
| Client invitation page | Preview / accept / reject | GET/POST `/client-invitations/{token}[/accept|/reject]` | – | preview / `{clientId,clientName,workspaceName}` | matching confirmed account | 403 mismatch; 409 used/expired | `previewInvitation()`, `acceptInvitation()` |
| Portal users | Remove | DELETE `/clients/{id}/users/{userId}` | – | 204 | Owner/Admin | immediate | `removePortalUser()` |
| Project access | Grant / revoke / list | POST/DELETE `/clients/{id}/projects/{projectId}/access`; GET `/clients/{id}/projects` | – | grant rows | Owner/Admin | cross-workspace → 404; 409 `already_granted` | `grantProject()`, `revokeProject()` |
| Client portal home | Shared projects & activity | GET `/client-portal/projects`; GET `/client-portal/activity` | – | `[PortalProject]` / paged Activity | client user | empty → "nothing shared yet" | `api.portal.projects()`, `api.portal.activity()` |
| Portal project & milestones | Details, milestones, published deliverables | GET `/client-portal/projects/{id}`; GET `/client-portal/projects/{id}/milestones` | – | `{project, deliverables}`, `[MilestoneDto]` | active grant | 404 after revoke | `project()`, `milestones()` |
| Portal deliverable | View / download / review / comment | GET `/client-portal/deliverables/{id}`; GET `…/versions/{v}/download`; POST `/deliverables/{id}/reviews`; GET/POST `/deliverables/{id}/comments` | `{versionId, decision, comment}` | filtered Deliverable (`viewer:"Client"`, `canReview`) | client user | 409 `invalid_transition`, `not_current_version`, `already_reviewed`; unpublished → 404 | `deliverable()`, `download()`, `approve()`, `requestChanges()`, `api.deliverables.comments()`, `addComment()` |
| Portal change request | Open | POST `/deliverables/{id}/change-requests` | `{title, priority, description, versionId}` | ChangeRequest | client user | – | `openChangeRequest()` |
| Deliverables (internal) | List / create / edit / archive | GET/POST `/projects/{id}/deliverables`; GET/PATCH `/deliverables/{id}`; POST `/archive` | `{title,description}` | Summary / Detail | View / Edit / Manage | – | `api.deliverables.*` |
| Upload version | Multipart | POST `/deliverables/{id}/versions` | `file`, `notes` | Version (201) | Edit | atomic version numbers | `uploadVersion()` |
| Version history | List / download | GET `/deliverables/{id}/versions`; GET `…/download` | – | versions | View | internal sees all versions | `versions()`, `download()` |
| Publish | Select a version | POST `/deliverables/{id}/publish` | `{versionId}` | Detail | Manage | 409 `already_published`; notifies client users | `publish()` |
| Reviews / change requests | List / update | GET `/deliverables/{id}/reviews|change-requests`; PATCH `/change-requests/{id}` | `{status,resolutionNote}` | lists | View / Edit | 409 `invalid_transition` | `reviews()`, `changeRequests()`, `updateChangeRequest()` |

## Serving the frontend

**Same origin (recommended).** Serve the HTML from the same scheme, host and port as the API, e.g. behind one reverse
proxy (`/` → static files, `/api` → Kestrel). This needs no CORS, and `SameSite=Lax` cookies just work. Set
`apiBaseUrl: ''`.

**Separate local servers** (e.g. Live Server on `http://localhost:5500`, API on `http://localhost:5080`):
1. `Cors:AllowedOrigins = ["http://localhost:5500"]`. The value must match exactly; `127.0.0.1` ≠ `localhost`.
2. `Security:CookieSecurePolicy = SameAsRequest` for plain http. `localhost:5500` and `localhost:5080` are the *same site* (ports are ignored for SameSite), so `Lax` works.
3. SDK `baseUrl: 'http://localhost:5080'`. The SDK already sends `credentials: 'include'`.
4. Different sites (e.g. `app.example.com` → `api.other.com`) need `CookieSameSite=None` + HTTPS, and are subject to browser third-party-cookie restrictions. Prefer one site.

**Troubleshooting:** a 400 `csrf_invalid` right after login means the pre-login token was reused; use `login().csrfToken`
(the SDK does this). A 401 on every call means cookies are not sent: check the `credentials`, CORS origin and `Secure`-over-http
settings. "No 'Access-Control-Allow-Origin'" means the origin is missing from `Cors:AllowedOrigins`.

## Contract acceptance checklist for the real frontend (not yet executed)

1. Every form posts the field names listed above (camelCase) and renders `errors[field][0]`.
2. Every mutation goes through the SDK (or sends `X-XSRF-TOKEN` and `credentials:'include'`).
3. Run `node backend/frontend-api-sdk/contract-tests/check-sdk-contract.mjs` after any SDK change.
4. Walk the core journey (register → verify → login → workspace → invite → project → tasks/Kanban → timer → calendar/Gantt → reports → client → grant → publish → client review → notifications) against a seeded dev API. Confirm that each screen persists after a page reload.
5. For each role (Owner/Admin/Member/Viewer/Client), verify that buttons hidden by `permittedActions` / `canEdit` are also rejected by the API (403/404).
6. Confirm that nothing sensitive is written to `localStorage`/`sessionStorage` (ids and UI preferences only).
