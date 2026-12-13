/** External client portal: only explicitly shared projects and PUBLISHED deliverables. */
export const clientPortalApi = (c) => ({
  projects: (opts) => c.get('/client-portal/projects', undefined, opts),
  /** { project, deliverables:[published only] } */
  project: (projectId, opts) => c.get(`/client-portal/projects/${projectId}`, undefined, opts),
  /** Filtered deliverable view (viewer:'Client'): published versions, own client's reviews/change requests. */
  deliverable: (deliverableId, opts) => c.get(`/client-portal/deliverables/${deliverableId}`, undefined, opts),
  download: (deliverableId, versionId, opts) => c.download(`/deliverables/${deliverableId}/versions/${versionId}/download`, opts),
  approve: (deliverableId, versionId, comment, opts) => c.post(`/deliverables/${deliverableId}/reviews`, { versionId, decision: 'Approved', comment }, opts),
  /** comment is required when requesting changes. */
  requestChanges: (deliverableId, versionId, comment, opts) => c.post(`/deliverables/${deliverableId}/reviews`, { versionId, decision: 'ChangesRequested', comment }, opts),
  openChangeRequest: (deliverableId, descriptionOrBody, versionId, opts) => c.post(`/deliverables/${deliverableId}/change-requests`, typeof descriptionOrBody === 'object' ? descriptionOrBody : { description: descriptionOrBody, versionId }, opts),
  milestones: (projectId, opts) => c.get(`/client-portal/projects/${projectId}/milestones`, undefined, opts),
  activity: (query, opts) => c.get('/client-portal/activity', query, opts),
});
