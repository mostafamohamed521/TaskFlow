/** Reports, dashboard and global search. Charts are { labels:[], series:[{ name, data:[] }] } – zero-filled and aligned. */
export const reportApi = (c) => ({
  /** query: { workspaceId (required), from, to, projectId, userId } */
  dashboard: (query, opts) => c.get('/reports/dashboard', query, opts),
  /** query adds { status, includeArchived, page, pageSize } */
  projects: (query, opts) => c.get('/reports/projects', query, opts),
  productivity: (query, opts) => c.get('/reports/productivity', query, opts),
  /** query adds { groupBy:'project'|'user'|'task'|'day', isBillable } */
  time: (query, opts) => c.get('/reports/time', query, opts),
  /** CSV download (same filters). Returns { blob, fileName }. */
  exportTimeCsv: (query, opts) => c.download(`/reports/time/export?${new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== ''))}`, opts),

  /** Home dashboard (optionally for one workspace). */
  overview: (workspaceId, opts) => c.get('/dashboard/overview', { workspaceId }, opts),
  /** Global navigation search: { q (min 2 chars), workspaceId, types:'workspace,project,task,client,deliverable', limit } */
  search: (query, opts) => c.get('/search', query, opts),
  auditLogs: (query, opts) => c.get('/admin/audit-logs', query, opts),
  checkEmail: (workspaceId, opts) => c.get('/admin/email/check', { workspaceId }, opts),
  sendTestEmail: (body, opts) => c.post('/admin/email/test', body, opts),
});
