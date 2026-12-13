/** Gantt timeline and finish-to-start dependencies (no automatic rescheduling). */
export const ganttApi = (c) => ({
  /** { projectId, rangeStart, rangeEnd, tasks:[{id,title,start,end,isMilestone,progressPercent,dependsOn}], links, conflicts, unscheduledTaskCount } */
  get: (projectId, opts) => c.get(`/projects/${projectId}/gantt`, undefined, opts),
  dependencies: (taskId, opts) => c.get(`/tasks/${taskId}/dependencies`, undefined, opts),
  /** 422 dependency_cycle | dependency_self | dependency_cross_project, 409 dependency_exists */
  addDependency: (taskId, dependsOnTaskId, opts) => c.post(`/tasks/${taskId}/dependencies`, { dependsOnTaskId }, opts),
  removeDependency: (taskId, dependsOnTaskId, opts) => c.del(`/tasks/${taskId}/dependencies/${dependsOnTaskId}`, opts),
});
