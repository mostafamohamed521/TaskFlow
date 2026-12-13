/** TaskFlow AI APIs: authenticated cookies and CSRF handled by shared SDK. */
export function aiApi(c) {
  return {
    generateTasks: (projectId, description, opts = {}) => c.post(`/ai/projects/${encodeURIComponent(projectId)}/generate-tasks`, { description }, opts),
    projectSummary: (projectId, opts = {}) => c.post(`/ai/projects/${encodeURIComponent(projectId)}/summary`, {}, opts),
    applyTasks: (projectId, tasks, opts = {}) => c.post(`/ai/projects/${encodeURIComponent(projectId)}/apply-tasks`, { tasks }, opts),
  };
}
