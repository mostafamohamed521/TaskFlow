/** Tasks, assignees, checklist, comments, attachments, activity, dependencies. */
export const taskApi = (c) => ({
  /** query: { status, priority, assigneeId, columnId, dueFrom, dueTo, overdue, unassigned, archived, search, sortBy:'position'|'dueDate'|'priority'|'title'|'createdAt'|'updatedAt'|'status', sortDir, page, pageSize } */
  list: (projectId, query, opts) => c.get(`/projects/${projectId}/tasks`, query, opts),
  /** My Tasks (server-side filtered). query adds { workspaceId, projectId, includeCompleted } */
  mine: (query, opts) => c.get('/tasks/mine', query, opts),
  /** { title, description, priority, status, columnId, startDate, dueDate, estimateMinutes, assigneeIds } */
  create: (projectId, body, opts) => c.post(`/projects/${projectId}/tasks`, body, opts),
  get: (id, opts) => c.get(`/tasks/${id}`, undefined, opts),
  update: (id, body, opts) => c.patch(`/tasks/${id}`, body, opts),
  remove: (id, opts) => c.del(`/tasks/${id}`, opts),
  /** status: 'Todo'|'InProgress'|'InReview'|'Done'|'Cancelled' (card follows the mapped column). */
  setStatus: (id, status, rowVersion, opts) => c.patch(`/tasks/${id}/status`, { status, rowVersion }, opts),
  /** Drag-and-drop: target column + 0-based index. */
  move: (id, columnId, position, rowVersion, opts) => c.patch(`/tasks/${id}/position`, { columnId, position, rowVersion }, opts),
  moveToProject: (id, targetProjectId, targetColumnId, rowVersion, opts) => c.post(`/tasks/${id}/move-project`, { targetProjectId, targetColumnId, rowVersion }, opts),
  setLabels: (id, labelIds, opts) => c.put(`/tasks/${id}/labels`, { labelIds }, opts),
  archive: (id, opts) => c.post(`/tasks/${id}/archive`, undefined, opts),
  restore: (id, opts) => c.post(`/tasks/${id}/restore`, undefined, opts),

  addAssignee: (id, userId, opts) => c.post(`/tasks/${id}/assignees`, { userId }, opts),
  removeAssignee: (id, userId, opts) => c.del(`/tasks/${id}/assignees/${userId}`, opts),

  checklist: (id, opts) => c.get(`/tasks/${id}/checklist`, undefined, opts),
  addChecklistItem: (id, title, position, opts) => c.post(`/tasks/${id}/checklist`, { title, position }, opts),
  updateChecklistItem: (id, itemId, body, opts) => c.patch(`/tasks/${id}/checklist/${itemId}`, body, opts),
  toggleChecklistItem: (id, itemId, isCompleted, opts) => c.patch(`/tasks/${id}/checklist/${itemId}`, { isCompleted }, opts),
  deleteChecklistItem: (id, itemId, opts) => c.del(`/tasks/${id}/checklist/${itemId}`, opts),
  reorderChecklist: (id, itemIds, opts) => c.post(`/tasks/${id}/checklist/reorder`, { itemIds }, opts),

  comments: (id, query, opts) => c.get(`/tasks/${id}/comments`, query, opts),
  addComment: (id, body, parentCommentId, opts) => c.post(`/tasks/${id}/comments`, typeof body === 'object' ? body : { body, parentCommentId }, opts),
  editComment: (commentId, body, opts) => c.patch(`/comments/${commentId}`, { body }, opts),
  deleteComment: (commentId, opts) => c.del(`/comments/${commentId}`, opts),
  uploadCommentAttachment: (commentId, file, opts) => c.upload(`/comments/${commentId}/attachments`, file, opts),

  attachments: (id, opts) => c.get(`/tasks/${id}/attachments`, undefined, opts),
  uploadAttachment: (id, file, opts) => c.upload(`/tasks/${id}/attachments`, file, opts),
  downloadAttachment: (attachmentId, opts) => c.download(`/attachments/${attachmentId}/download`, opts),
  deleteAttachment: (attachmentId, opts) => c.del(`/attachments/${attachmentId}`, opts),

  activity: (id, query, opts) => c.get(`/tasks/${id}/activity`, query, opts),
  templates: (workspaceId, opts) => c.get(`/workspaces/${workspaceId}/task-templates`, undefined, opts),
  createTemplate: (workspaceId, body, opts) => c.post(`/workspaces/${workspaceId}/task-templates`, body, opts),
  updateTemplate: (templateId, body, opts) => c.patch(`/task-templates/${templateId}`, body, opts),
  deleteTemplate: (templateId, opts) => c.del(`/task-templates/${templateId}`, opts),
  createFromTemplate: (projectId, templateId, body = {}, opts) => c.post(`/projects/${projectId}/tasks/from-template/${templateId}`, body, opts),
});
