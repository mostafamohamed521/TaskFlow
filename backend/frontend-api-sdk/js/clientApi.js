/** Clients (workspace side): CRUD, contacts, portal invitations, project grants. */
export const clientApi = (c) => ({
  /** query: { workspaceId (required), status:'Active'|'Archived', search, sortBy, sortDir, page, pageSize } */
  list: (query, opts) => c.get('/clients', query, opts),
  /** { workspaceId, displayName, companyName, contactEmail, phone, notes } */
  create: (body, opts) => c.post('/clients', body, opts),
  get: (id, opts) => c.get(`/clients/${id}`, undefined, opts),
  /** PATCH; { status:'Archived' } immediately hides the portal for this client's users. */
  update: (id, body, opts) => c.patch(`/clients/${id}`, body, opts),
  addContact: (id, body, opts) => c.post(`/clients/${id}/contacts`, body, opts),
  updateContact: (id, contactId, body, opts) => c.put(`/clients/${id}/contacts/${contactId}`, body, opts),
  deleteContact: (id, contactId, opts) => c.del(`/clients/${id}/contacts/${contactId}`, opts),
  invite: (id, emailOrBody, opts) => c.post(`/clients/${id}/invitations`, typeof emailOrBody === 'string' ? { email: emailOrBody } : emailOrBody, opts),
  revokeInvitation: (id, invitationId, opts) => c.del(`/clients/${id}/invitations/${invitationId}`, opts),
  removePortalUser: (id, userId, opts) => c.del(`/clients/${id}/users/${userId}`, opts),
  projectAccess: (id, opts) => c.get(`/clients/${id}/projects`, undefined, opts),
  grantProject: (id, projectId, opts) => c.post(`/clients/${id}/projects/${projectId}/access`, undefined, opts),
  revokeProject: (id, projectId, opts) => c.del(`/clients/${id}/projects/${projectId}/access`, opts),

  /** Invitee side (token from e-mail link). */
  previewInvitation: (token, opts) => c.get(`/client-invitations/${encodeURIComponent(token)}`, undefined, opts),
  acceptInvitation: (token, opts) => c.post(`/client-invitations/${encodeURIComponent(token)}/accept`, undefined, opts),
  rejectInvitation: (token, opts) => c.post(`/client-invitations/${encodeURIComponent(token)}/reject`, undefined, opts),
});
