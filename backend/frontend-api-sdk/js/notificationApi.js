/** Notification bell, list and preferences. */
export const notificationApi = (c) => ({
  /** query: { unreadOnly, type, page, pageSize } */
  list: (query, opts) => c.get('/notifications', query, opts),
  unreadCount: async (opts) => (await c.get('/notifications/unread-count', undefined, opts)).unreadCount,
  markRead: (id, opts) => c.patch(`/notifications/${id}/read`, undefined, opts),
  markAllRead: (opts) => c.post('/notifications/mark-all-read', undefined, opts),
  remove: (id, opts) => c.del(`/notifications/${id}`, opts),
  preferences: (opts) => c.get('/users/me/notification-preferences', undefined, opts),
  /** All five booleans are required: notifyTaskAssigned, notifyTaskComments, notifyInvitations, notifyDeliverables, notifyProjectMembership */
  updatePreferences: (prefs, opts) => c.put('/users/me/notification-preferences', prefs, opts),

  /** Simple polling helper for the unread badge. Returns a stop() function. */
  pollUnread: (callback, intervalMs = 60000) => {
    let stopped = false;
    const tick = async () => {
      if (stopped || document.hidden) return;
      try { callback((await c.get('/notifications/unread-count')).unreadCount); } catch { /* ignore transient errors */ }
    };
    tick();
    const handle = setInterval(tick, intervalMs);
    return () => { stopped = true; clearInterval(handle); };
  },
});
