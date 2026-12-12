/** Auth: registration, e-mail confirmation, cookie sign-in/out, password flows. */
export const authApi = (c) => ({
  /** Bootstrap CSRF on page load (also called lazily by the client before the first mutation). */
  csrfToken: () => c.refreshCsrf(),
  /** 202 + generic message whether or not the e-mail already exists. */
  register: ({ fullName, email, password, confirmPassword }, opts) => c.post('/auth/register', { fullName, email, password, confirmPassword }, opts),
  verifyEmail: ({ userId, token }, opts) => c.post('/auth/verify-email', { userId, token }, opts),
  resendVerification: (email, opts) => c.post('/auth/resend-verification', { email }, opts),
  /** Sets the HttpOnly auth cookie; stores the fresh CSRF token returned by the server. Returns { user, csrfToken }. */
  login: async ({ email, password, rememberMe = false, captchaToken }, opts) => {
    const data = await c.post('/auth/login', { email, password, rememberMe, captchaToken }, opts);
    if (data?.csrfToken) c.setCsrfToken(data.csrfToken);
    return data;
  },
  verifyTwoFactor: async ({ twoFactorToken, code, isRecoveryCode = false, rememberDevice = false }, opts) => {
    const data = await c.post('/auth/2fa/verify', { twoFactorToken, code, isRecoveryCode, rememberDevice }, opts);
    if (data?.csrfToken) c.setCsrfToken(data.csrfToken);
    return data;
  },
  twoFactorStatus: (opts) => c.get('/auth/2fa/status', undefined, opts),
  beginTwoFactorSetup: (opts) => c.post('/auth/2fa/setup', undefined, opts),
  enableTwoFactor: (code, opts) => c.post('/auth/2fa/enable', { code }, opts),
  disableTwoFactor: ({ currentPassword, twoFactorCode }, opts) => c.post('/auth/2fa/disable', { currentPassword, twoFactorCode }, opts),
  regenerateRecoveryCodes: ({ currentPassword, twoFactorCode }, opts) => c.post('/auth/2fa/recovery-codes', { currentPassword, twoFactorCode }, opts),
  verifyStepUp: ({ currentPassword, twoFactorCode }, opts) => c.post('/auth/step-up', { currentPassword, twoFactorCode }, opts),
  sessions: (opts) => c.get('/users/me/sessions', undefined, opts),
  revokeSession: (sessionId, opts) => c.del(`/users/me/sessions/${sessionId}`, opts),
  externalProviders: (opts) => c.get('/auth/external/providers', undefined, opts),
  logout: async (opts) => {
    try { await c.post('/auth/logout', undefined, opts); } finally { c.clearCsrfToken(); }
  },
  signOutEverywhere: async (opts) => {
    try { await c.post('/auth/sign-out-everywhere', undefined, opts); } finally { c.clearCsrfToken(); }
  },
  /** Session check: resolves { user, workspaceCount, pendingInvitationCount, isClientUser, needsOnboarding } or throws 401. */
  me: (opts) => c.get('/auth/me', undefined, opts),
  /** Returns null instead of throwing when signed out. */
  currentSession: async (opts) => {
    try { return await c.get('/auth/me', undefined, opts); } catch (e) { if (e.status === 401) return null; throw e; }
  },
  forgotPassword: (email, opts) => c.post('/auth/forgot-password', { email }, opts),
  resetPassword: ({ email, token, newPassword, confirmPassword }, opts) => c.post('/auth/reset-password', { email, token, newPassword, confirmPassword }, opts),
  changePassword: ({ currentPassword, newPassword, confirmPassword, twoFactorCode }, opts) => c.post('/auth/change-password', { currentPassword, newPassword, confirmPassword, twoFactorCode }, opts),
  confirmEmailChange: ({ userId, newEmail, token }, opts) => c.post('/auth/confirm-email-change', { userId, newEmail, token }, opts),
});
