# TaskFlow AI endpoint contracts

All POST requests are cookie-authenticated and protected by `X-CSRF-TOKEN`.

## `GET /api/v1/ai/csrf`
Returns `{ "token":"..." }`. Frontend handles this automatically.

## `POST /api/v1/ai/generate-tasks`

Request:
```json
{"description":"Create a responsive e-commerce website with a product catalog, cart, checkout and admin portal.","projectId":null,"workspaceId":null}
```

Successful response (illustrative shape; not live data):
```json
{"success":true,"message":"Draft tasks generated. Review before saving.","data":{"tasks":[{"title":"Define requirements","description":"Confirm user journeys and scope.","priority":"High","estimatedHours":4}]}}
```

## `POST /api/v1/ai/project-summary`

```json
{"projectId":"00000000-0000-0000-0000-000000000001"}
```

Response shape: `{ "success": true, "data": { "summary": "...", "health": "Attention Needed", "risks": ["..."], "nextActions": ["..."] } }`.

## `POST /api/v1/ai/commit-tasks`

```json
{"projectId":"00000000-0000-0000-0000-000000000001","tasks":[{"title":"Define requirements","description":"Confirm scope","priority":"High","estimatedHours":4}]}
```

TaskFlow saves only selected and confirmed tasks after checking permissions.

## Error states

- 400: invalid request.
- 401: unauthenticated.
- 403: forbidden/CSRF failure.
- 404: project unavailable or unauthorized, without leaking details.
- 501: SQL Server domain adapter not yet integrated.
- 502: n8n/AI invalid response.
- 503: integration URL/secret not configured.
