/** Timer, time entries and timesheets. All timestamps are ISO-8601 UTC; convert to local time in the UI only. */
export const timeApi = (c) => ({
  /** { active: null | { projectId, projectName, taskId, taskTitle, status:'Running'|'Paused', startedAt, runningSince, accumulatedSeconds, elapsedSeconds, serverNow } } */
  activeTimer: (opts) => c.get('/timers/active', undefined, opts),
  start: ({ projectId, taskId, description, isBillable = false }, opts) => c.post('/timers/start', { projectId, taskId, description, isBillable }, opts),
  pause: (opts) => c.post('/timers/pause', undefined, opts),
  resume: (opts) => c.post('/timers/resume', undefined, opts),
  switchActive: (body, opts) => c.patch('/timers/active', body, opts),
  /** Returns { entry }. 409 'no_active_timer' if already stopped. */
  stop: (opts) => c.post('/timers/stop', undefined, opts),
  discard: (opts) => c.del('/timers/active', opts),

  /** query: { from, to, workspaceId, projectId, taskId, userId, allUsers, isBillable, search, sortBy:'startedAt'|'duration', sortDir, page, pageSize } */
  entries: (query, opts) => c.get('/time-entries', query, opts),
  entry: (id, opts) => c.get(`/time-entries/${id}`, undefined, opts),
  /** { projectId, taskId, startedAt, endedAt, description, isBillable } */
  createEntry: (body, opts) => c.post('/time-entries', body, opts),
  updateEntry: (id, body, opts) => c.patch(`/time-entries/${id}`, body, opts),
  deleteEntry: (id, opts) => c.del(`/time-entries/${id}`, opts),
  /** query: { from:'YYYY-MM-DD', to:'YYYY-MM-DD', timeZone:'Africa/Cairo', workspaceId, projectId, userId } */
  timesheet: (query, opts) => c.get('/timesheets', query, opts),

  /** Local ticking for a stopwatch widget: derive from server values, never from a client-side start time. */
  liveSeconds: (timer, now = Date.now()) => {
    if (!timer) return 0;
    if (timer.status !== 'Running' || !timer.runningSince) return timer.accumulatedSeconds;
    const skew = Date.parse(timer.serverNow) - now; // compensate client clock drift
    return timer.accumulatedSeconds + Math.max(0, Math.floor((now + skew - Date.parse(timer.runningSince)) / 1000));
  },
  formatDuration: (seconds) => {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  },
});
