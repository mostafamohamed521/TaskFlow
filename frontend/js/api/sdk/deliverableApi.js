/** Deliverables (internal side): versions, publishing, reviews, change requests. */
export const deliverableApi = (c) => ({
  list: (projectId, opts) => c.get(`/projects/${projectId}/deliverables`, undefined, opts),
  create: (projectId, { title, description }, opts) => c.post(`/projects/${projectId}/deliverables`, { title, description }, opts),
  get: (id, opts) => c.get(`/deliverables/${id}`, undefined, opts),
  update: (id, body, opts) => c.patch(`/deliverables/${id}`, body, opts),
  archive: (id, opts) => c.post(`/deliverables/${id}/archive`, undefined, opts),
  /** Multipart upload; creates the next version number atomically. */
  uploadVersion: (id, file, notes, opts) => c.upload(`/deliverables/${id}/versions`, file, { ...opts, fields: { notes } }),
  versions: (id, opts) => c.get(`/deliverables/${id}/versions`, undefined, opts),
  download: (id, versionId, opts) => c.download(`/deliverables/${id}/versions/${versionId}/download`, opts),
  /** Publishes the selected version to clients (status -> InReview). 409 already_published. */
  publish: (id, versionId, opts) => c.post(`/deliverables/${id}/publish`, { versionId }, opts),
  reviews: (id, opts) => c.get(`/deliverables/${id}/reviews`, undefined, opts),
  /** Client users only. decision: 'Approved'|'ChangesRequested'. */
  review: (id, { versionId, decision, comment }, opts) => c.post(`/deliverables/${id}/reviews`, { versionId, decision, comment }, opts),
  changeRequests: (id, opts) => c.get(`/deliverables/${id}/change-requests`, undefined, opts),
  createChangeRequest: (id, body, opts) => c.post(`/deliverables/${id}/change-requests`, body, opts),
  /** status: 'Open'|'InProgress'|'Resolved'|'Rejected' (internal editors only). */
  updateChangeRequest: (changeRequestId, { status, resolutionNote }, opts) => c.patch(`/change-requests/${changeRequestId}`, { status, resolutionNote }, opts),
  comments: (id, opts) => c.get(`/deliverables/${id}/comments`, undefined, opts),
  addComment: (id, body, opts) => c.post(`/deliverables/${id}/comments`, typeof body === 'string' ? { body } : body, opts),
});
