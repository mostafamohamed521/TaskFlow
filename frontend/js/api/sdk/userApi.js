/** Profile, preferences, avatar, e-mail change, personal invitations. */
export const userApi = (c) => ({
  me: (opts) => c.get('/users/me', undefined, opts),
  updateProfile: ({ fullName, jobTitle, phoneNumber }, opts) => c.patch('/users/me', { fullName, jobTitle, phoneNumber }, opts),
  /** Re-authenticates with the current password; the confirmation link goes to the new address. */
  requestEmailChange: ({ newEmail, currentPassword, twoFactorCode }, opts) => c.post('/users/me/email', { newEmail, currentPassword, twoFactorCode }, opts),
  preferences: (opts) => c.get('/users/me/preferences', undefined, opts),
  /** { timeZone:'Africa/Cairo', currency:'EGP', language:'en', theme:'System'|'Light'|'Dark', weekStartsOn:'Saturday' } */
  updatePreferences: (prefs, opts) => c.put('/users/me/preferences', prefs, opts),
  uploadAvatar: (file, opts) => c.upload('/users/me/avatar', file, { ...opts, method: 'PUT' }),
  deleteAvatar: (opts) => c.del('/users/me/avatar', opts),
  avatarUrl: (userId) => c.url(`/users/${userId}/avatar`),
  myInvitations: (opts) => c.get('/users/me/invitations', undefined, opts),
  acceptMyInvitation: (invitationId, opts) => c.post(`/users/me/invitations/${invitationId}/accept`, undefined, opts),
  rejectMyInvitation: (invitationId, opts) => c.post(`/users/me/invitations/${invitationId}/reject`, undefined, opts),
  exportData: ({ currentPassword, twoFactorCode }, opts) => c.post('/users/me/export', { currentPassword, twoFactorCode }, opts),
  deleteAccount: ({ currentPassword, twoFactorCode, confirmation = 'DELETE' }, opts) => c.post('/users/me/delete', { currentPassword, twoFactorCode, confirmation }, opts),
});
