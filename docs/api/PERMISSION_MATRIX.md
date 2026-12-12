# Permissions

Every decision starts from the **authenticated user id in the cookie principal**. Roles, owner ids or user ids sent in
request bodies are never trusted. The decision table lives in `Common/Authorization/PermissionRules.cs` (pure, unit
tested). `AccessService` loads the facts from SQL.

## Workspace roles (per workspace)

| Capability (`WorkspaceAction`) | Owner | Admin | Member | Viewer |
|---|:-:|:-:|:-:|:-:|
| View workspace, members, overview | ✓ | ✓ | ✓ | ✓ |
| Edit settings, upload icon (`EditSettings`) | ✓ | ✓ | – | – |
| Archive / restore workspace (`Archive`) | ✓ | – | – | – |
| Transfer ownership | ✓ | – | – | – |
| Manage members (`ManageMembers`) | ✓ | ✓ (Member/Viewer only) | – | – |
| Invite / view invitations | ✓ | ✓ (may grant Member/Viewer only) | – | – |
| Create project | ✓ | ✓ | ✓ | – |
| See every project, including Private | ✓ | ✓ | – | – |
| Manage clients and grants | ✓ | ✓ | – | – |
| View clients | ✓ | ✓ | ✓ | – |
| Team reports, other members' time and timesheets | ✓ | ✓ | – | – |
| Create calendar events | ✓ | ✓ | ✓ | – |

**Invariants**

- Exactly one Owner. The Owner role is granted only through `POST /workspaces/{id}/transfer-ownership`; the old owner becomes Admin. The owner cannot be removed, demoted or leave (`422 last_owner`).
- Admins cannot change or remove other Admins, and cannot grant Admin.
- Any member except the owner may leave (`DELETE /workspaces/{id}/members/{self}`). Leaving removes their project memberships, their task assignments and any running timer in that workspace. Comments and time history are kept.
- An archived workspace is read-only for everyone (`409 workspace_archived`) until the owner restores it.

## Project access

Effective project permission is `None < View < Edit < Manage`:

| Workspace role | Explicit project member? | Workspace-visible project | Private project |
|---|---|---|---|
| Owner / Admin | any | Manage | Manage |
| Member | Manager | Manage | Manage |
| Member | Editor | Edit | Edit |
| Member | Viewer | View | View |
| Member | no | **View** | **None → 404** |
| Viewer | any level | View (capped) | View if member, else None |
| not a member | – | None → 404 | None → 404 |

| Operation | Needs |
|---|---|
| Read project, tasks, board, comments, attachments, Gantt, deliverables | View |
| Create/edit tasks, move cards, checklist, comment, upload, log time, assign, create deliverables, dependencies | Edit |
| Edit project, archive/restore, manage project members and columns, publish deliverables | Manage |
| Delete a task | Manage, or Edit as the task creator |
| Edit a comment | the author only |
| Delete a comment / attachment | the author/uploader, or Manage |
| Assignee eligibility | the target user's effective permission must be ≥ Edit |
| Project member eligibility | must be a workspace member. Workspace Viewers can only be project Viewers. |

The project creator becomes project Manager. Archived projects (and their tasks) are read-only (`409 project_archived`)
until restored.

## Time entries

Users create, edit and delete **only their own** entries. Workspace Owner/Admin may **read** team entries and
timesheets (`workspaceId` + `allUsers=true` or `userId`) but cannot modify them. Other people's entries return 404 to
anyone else.

## Client users (external)

A client user is an Identity account linked to a client through `ClientUsers`. They gain **no workspace or project
membership**. Portal visibility requires an `Active` client **and** an `Active` `ClientProjectAccess` for the project **and**
a non-archived project. This is evaluated per request, so revoke, client archive and portal-user removal take effect
immediately.

| Client may | Client may not |
|---|---|
| list shared projects (name, description, status, dates, counts of published deliverables) | read tasks, comments, attachments, time, members, activity, workspace settings, other clients |
| read published deliverables, **published** versions only, and their own client's reviews and change requests | download unpublished versions (404), publish, upload or edit |
| approve or request changes on the **current published** version (once per version) | review on behalf of someone else. The reviewer is always the cookie identity. |
| open change requests | change change-request status |

## 401 vs 403 vs 404

- **401** `unauthenticated`: no or expired cookie (JSON, never a redirect).
- **404** `not_found`: the resource does not exist **or** lives in a tenant or project the caller cannot see. Existence is never leaked across workspaces, private projects or clients.
- **403** `forbidden`: the caller can see the resource but lacks the capability (e.g. a Member editing workspace settings).
