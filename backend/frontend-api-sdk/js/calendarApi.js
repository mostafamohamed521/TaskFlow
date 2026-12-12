/** Unified calendar feed + user calendar events. */
export const calendarApi = (c) => ({
  /** query: { from (ISO), to (ISO), workspaceId, projectId, includeTasks, includeProjects, includeEvents, mineOnly } -> CalendarItem[] */
  items: (query, opts) => c.get('/calendar/events', query, opts),
  event: (id, opts) => c.get(`/calendar/events/${id}`, undefined, opts),
  /** { workspaceId, projectId, title, description, location, startAt, endAt, allDay, visibility:'Workspace'|'Private' } */
  createEvent: (body, opts) => c.post('/calendar/events', body, opts),
  updateEvent: (id, body, opts) => c.patch(`/calendar/events/${id}`, body, opts),
  deleteEvent: (id, opts) => c.del(`/calendar/events/${id}`, opts),
});
