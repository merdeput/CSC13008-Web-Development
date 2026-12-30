import {
  ApiError,
  clearAccessToken,
  clearCsrfToken,
  invalidatePrivateCache,
  request,
  restoreWithRefresh,
  setAccessToken,
  getAccessToken
} from './http.js';

function accessTokenFrom(data) { return data?.accessToken || data?.accessJwt || null; }
function userFrom(data) {
  if (data?.user && typeof data.user === 'object') return data.user;
  if (data && typeof data === 'object' && (data.id || data.email)) {
    const { id, email, role, name, chefId } = data;
    return { id, email, role, name, chefId };
  }
  return null;
}

async function login(credentials) {
  const data = await request('/api/auth/login', { method: 'POST', body: credentials, retry401: false });
  if (data?.mfaRequired === true) {
    if (typeof data.pendingToken !== 'string' || !data.pendingToken) throw new ApiError('The MFA login response did not include a verification token.', 502, { code: 'MFA_TOKEN_MISSING' });
    clearAccessToken();
    clearCsrfToken();
    invalidatePrivateCache();
    return { mfaRequired: true, pendingToken: data.pendingToken, expiresIn: data.expiresIn };
  }
  const token = accessTokenFrom(data);
  if (!token) throw new ApiError('The login response did not include an access token.', 502, { code: 'ACCESS_TOKEN_MISSING' });
  setAccessToken(token, data.expiresIn);
  clearCsrfToken();
  let user;
  try {
    user = userFrom(data) || userFrom(await request('/api/auth/me', { protected: false, accessToken: token }));
    if (!user) throw new ApiError('The current-user response did not include a user.', 502, { code: 'USER_MISSING' });
  } catch (error) {
    clearAccessToken();
    throw error;
  }
  invalidatePrivateCache({ reload: true });
  return user;
}

async function verifyMfaLogin({ pendingToken, code }) {
  const data = await request('/api/auth/mfa/verify-login', {
    method: 'POST', body: { code }, protected: false, accessToken: pendingToken, retry401: false
  });
  const token = accessTokenFrom(data);
  const user = userFrom(data);
  if (!token || !user) throw new ApiError('The MFA verification response was incomplete.', 502, { code: 'MFA_SESSION_MISSING' });
  setAccessToken(token, data.expiresIn);
  clearCsrfToken();
  invalidatePrivateCache({ reload: true });
  return user;
}

async function logout() {
  const token = getAccessToken();
  try {
    await request('/api/auth/logout', {
      method: 'POST', body: {}, protected: false, accessToken: token || undefined, retry401: false
    });
  } finally {
    clearAccessToken();
    clearCsrfToken();
    invalidatePrivateCache();
  }
}

export const authApi = {
  register: (input) => request('/api/auth/register', { method: 'POST', body: input, retry401: false }),
  verifyEmail: (input) => request('/api/auth/verify-otp', { method: 'POST', body: input, retry401: false }),
  resendOtp: (input) => request('/api/auth/resend-otp', { method: 'POST', body: input, retry401: false }),
  login,
  verifyMfaLogin,
  forgotPassword: (input) => request('/api/auth/password-reset', { method: 'POST', body: input, retry401: false }),
  resetPassword: (input) => request('/api/auth/password-reset/confirm', { method: 'POST', body: input, retry401: false }),
  logout,
  restore: restoreWithRefresh
};

export { userFrom };
