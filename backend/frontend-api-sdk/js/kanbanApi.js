/** Kanban board and columns. */
export const kanbanApi = (c) => ({
  /** { projectId, projectName, isReadOnly, columns:[{ column:{id,name,position,isDefault,mappedStatus,wipLimit,taskCount}, cards:[...] }] } */
  board: (projectId, query, opts) => c.get(`/projects/${projectId}/kanban`, query, opts),
  columns: (projectId, opts) => c.get(`/projects/${projectId}/kanban/columns`, undefined, opts),
  /** { name, mappedStatus, position, wipLimit, isDefault } */
  createColumn: (projectId, body, opts) => c.post(`/projects/${projectId}/kanban/columns`, body, opts),
  updateColumn: (columnId, body, opts) => c.patch(`/kanban/columns/${columnId}`, body, opts),
  deleteColumn: (columnId, moveTasksTo, opts) => c.request('DELETE', `/kanban/columns/${columnId}`, { ...opts, query: { moveTasksTo } }),
  /**
   * Atomic save after drag-and-drop. Send COMPLETE ordered card lists for every column you touched:
   * { columnOrder?: [columnId...], columns?: [{ columnId, taskIds: [...] }] }. 409 'stale_board' => reload.
   */
  reorder: (projectId, body, opts) => c.post(`/projects/${projectId}/kanban/reorder`, body, opts),

  /** Helper: build a reorder payload from the DOM (columns with data-column-id containing cards with data-task-id). */
  payloadFromDom: (boardElement, columnIds) => ({
    columns: columnIds.map((columnId) => ({
      columnId,
      taskIds: [...boardElement.querySelectorAll(`[data-column-id="${columnId}"] [data-task-id]`)].map((el) => el.dataset.taskId),
    })),
  }),
});
