/** Workspaces, members, ownership, invitations. */
export const workspaceApi = (c) => ({
  /** query: { page, pageSize, search, sortBy:'name'|'createdAt'|'updatedAt'|'joinedAt', sortDir, archived, type } */
  list: (query, opts) => c.get('/workspaces', query, opts),
  /** { name, type:'Personal'|'Freelancer'|'Team'|'Company', description, timeZone, currency } */
  create: (body, opts) => c.post('/workspaces', body, opts),
  get: (id, opts) => c.get(`/workspaces/${id}`, undefined, opts),
  /** PATCH semantics; include rowVersion from get() to detect concurrent edits (409). */
  update: (id, body, opts) => c.patch(`/workspaces/${id}`, body, opts),
  archive: (id, opts) => c.post(`/workspaces/${id}/archive`, undefined, opts),
  restore: (id, opts) => c.post(`/workspaces/${id}/restore`, undefined, opts),
  overview: (id, opts) => c.get(`/workspaces/${id}/overview`, undefined, opts),
  activity: (id, query, opts) => c.get(`/workspaces/${id}/activity`, query, opts),
  members: (id, query, opts) => c.get(`/workspaces/${id}/members`, query, opts),
  changeMemberRole: (id, userId, role, opts) => c.patch(`/workspaces/${id}/members/${userId}`, { role }, opts),
  /** Removes a member; pass your own userId to leave the workspace. */
  removeMember: (id, userId, opts) => c.del(`/workspaces/${id}/members/${userId}`, opts),
  transferOwnership: (id, newOwnerUserId, rowVersion, { currentPassword, twoFactorCode } = {}, opts) => c.post(`/workspaces/${id}/transfer-ownership`, { newOwnerUserId, rowVersion, currentPassword, twoFactorCode }, opts),
  uploadIcon: (id, file, opts) => c.upload(`/workspaces/${id}/icon`, file, { ...opts, method: 'PUT' }),
  deleteIcon: (id, opts) => c.del(`/workspaces/${id}/icon`, opts),
  iconUrl: (id) => c.url(`/workspaces/${id}/icon`),

  invitations: (id, query, opts) => c.get(`/workspaces/${id}/invitations`, query, opts),
  /** role: 'Admin'|'Member'|'Viewer' (Admins may only invite Member/Viewer). */
  invite: (id, { email, role }, opts) => c.post(`/workspaces/${id}/invitations`, { email, role }, opts),
  resendInvitation: (id, invitationId, opts) => c.post(`/workspaces/${id}/invitations/${invitationId}/resend`, undefined, opts),
  revokeInvitation: (id, invitationId, opts) => c.del(`/workspaces/${id}/invitations/${invitationId}`, opts),

  /** Invitee side (token comes from the e-mail link ?token=...). */
  previewInvitation: (token, opts) => c.get(`/invitations/${encodeURIComponent(token)}`, undefined, opts),
  acceptInvitation: (token, opts) => c.post(`/invitations/${encodeURIComponent(token)}/accept`, undefined, opts),
  rejectInvitation: (token, opts) => c.post(`/invitations/${encodeURIComponent(token)}/reject`, undefined, opts),
});
