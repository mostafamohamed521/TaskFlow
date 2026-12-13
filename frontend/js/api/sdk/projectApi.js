/** Projects and project members. */
export const projectApi = (c) => ({
  /** All Projects across workspaces. query: { workspaceId, archived, status, priority, visibility, dueFrom, dueTo, mineOnly, search, sortBy, sortDir, page, pageSize } */
  listAll: (query, opts) => c.get('/projects', query, opts),
  list: (workspaceId, query, opts) => c.get(`/workspaces/${workspaceId}/projects`, query, opts),
  /** { name, description, status, priority, visibility:'Workspace'|'Private', startDate:'YYYY-MM-DD', dueDate, budgetAmount, memberIds } */
  create: (workspaceId, body, opts) => c.post(`/workspaces/${workspaceId}/projects`, body, opts),
  get: (id, opts) => c.get(`/projects/${id}`, undefined, opts),
  /** PATCH; use clearStartDate/clearDueDate/clearBudget to null values; rowVersion for 409 detection. */
  update: (id, body, opts) => c.patch(`/projects/${id}`, body, opts),
  archive: (id, opts) => c.post(`/projects/${id}/archive`, undefined, opts),
  restore: (id, opts) => c.post(`/projects/${id}/restore`, undefined, opts),
  overview: (id, opts) => c.get(`/projects/${id}/overview`, undefined, opts),
  activity: (id, query, opts) => c.get(`/projects/${id}/activity`, query, opts),
  members: (id, opts) => c.get(`/projects/${id}/members`, undefined, opts),
  /** accessLevel: 'Manager'|'Editor'|'Viewer' – user must already be a workspace member. */
  addMember: (id, userId, accessLevel = 'Editor', opts) => c.post(`/projects/${id}/members`, { userId, accessLevel }, opts),
  changeMember: (id, userId, accessLevel, opts) => c.patch(`/projects/${id}/members/${userId}`, { accessLevel }, opts),
  removeMember: (id, userId, opts) => c.del(`/projects/${id}/members/${userId}`, opts),
  milestones: (id, opts) => c.get(`/projects/${id}/milestones`, undefined, opts),
  createMilestone: (id, body, opts) => c.post(`/projects/${id}/milestones`, body, opts),
  updateMilestone: (milestoneId, body, opts) => c.patch(`/milestones/${milestoneId}`, body, opts),
  deleteMilestone: (milestoneId, opts) => c.del(`/milestones/${milestoneId}`, opts),
  labels: (id, opts) => c.get(`/projects/${id}/labels`, undefined, opts),
  createLabel: (id, body, opts) => c.post(`/projects/${id}/labels`, body, opts),
  deleteLabel: (labelId, opts) => c.del(`/labels/${labelId}`, opts),
});
