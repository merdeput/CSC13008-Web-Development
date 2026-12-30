import { createRefreshScheduler } from './refresh-scheduler.js';

export class ApiError extends Error {
  constructor(message, status, details = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = details.code;
    this.fields = details.fields || {};
    this.retryAfterMs = details.retryAfterMs || 0;
  }
}

// The access JWT intentionally lives only in this module's JavaScript memory.
let accessToken = null;
let csrfToken = null;
let csrfExpiresAt = 0;
let csrfPromise = null;
let refreshPromise = null;
const REFRESH_LOCK_KEY = 'bephoi-auth-refresh-lock';
const refreshScheduler = createRefreshScheduler({
  refresh: async () => {
    try { await refreshAccessToken(); }
    catch (error) {
      if (isUnauthorized(error)) { invalidatePrivateCache(); announceSessionExpired(); }
      throw error;
    }
  },
  onExpired: () => { clearAccessToken(); invalidatePrivateCache(); announceSessionExpired(); }
});

export function refreshAccessTokenIfNeeded() { return refreshScheduler.check(); }

export function getAccessToken() { return accessToken; }
export function setAccessToken(value, expiresIn) {
  accessToken = typeof value === 'string' && value ? value : null;
  refreshScheduler.stop();
  if (accessToken && typeof window !== 'undefined') refreshScheduler.start(expiresIn);
}
export function clearAccessToken() { accessToken = null; refreshScheduler.stop(); }

export function isUnauthorized(error) {
  return error?.status === 401 || [
    'UNAUTHENTICATED', 'ACCESS_TOKEN_EXPIRED', 'TOKEN_EXPIRED', 'SESSION_EXPIRED',
    'REFRESH_EXPIRED', 'REFRESH_TOKEN_EXPIRED', 'REFRESH_TOKEN_INVALID', 'INVALID_REFRESH_TOKEN', 'NO_REFRESH_TOKEN'
  ].includes(error?.code);
}

function announceSessionExpired() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('auth-session-expired'));
}

function announceSessionUnavailable(message) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('auth-session-unavailable', { detail: { message } }));
}

export function invalidatePrivateCache({ reload = false } = {}) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('private-cache-invalidated', { detail: { reload } }));
}

function responseRetryAfterMs(response, payload) {
  const error = payload?.error && typeof payload.error === 'object' ? payload.error : {};
  const bodySeconds = Number(error.retryAfterSeconds);
  if (Number.isFinite(bodySeconds) && bodySeconds > 0) return Math.ceil(bodySeconds * 1000);

  const bodyDeadline = Date.parse(error.lockedUntil || error.retryAt || '');
  if (Number.isFinite(bodyDeadline)) {
    const serverDate = Date.parse(response.headers.get('Date') || '');
    return Math.max(0, bodyDeadline - (Number.isFinite(serverDate) ? serverDate : Date.now()));
  }

  const header = response.headers.get('Retry-After');
  if (!header) return 0;
  if (/^\d+(?:\.\d+)?$/.test(header.trim())) return Math.ceil(Number(header) * 1000);

  const retryAt = Date.parse(header);
  if (!Number.isFinite(retryAt)) return 0;
  const serverDate = Date.parse(response.headers.get('Date') || '');
  return Math.max(0, retryAt - (Number.isFinite(serverDate) ? serverDate : Date.now()));
}

function toApiError(payload, response) {
  const status = response.status;
  const error = payload?.error;
  if (error && typeof error === 'object') {
    return new ApiError(error.message || 'The request could not be completed.', status, {
      ...error,
      retryAfterMs: responseRetryAfterMs(response, payload)
    });
  }
  return new ApiError(typeof error === 'string' ? error : 'The server could not complete the request. Please try again.', status);
}

async function send(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');
  if (options.body !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (options.accessToken) headers.set('Authorization', `Bearer ${options.accessToken}`);
  if (options.csrfToken) headers.set('X-CSRF-Token', options.csrfToken);

  let response;
  try {
    response = await fetch(path, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined : typeof options.body === 'string' ? options.body : JSON.stringify(options.body),
      signal: options.signal,
      credentials: options.credentials || 'include'
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('Could not connect to the server. Check your connection and try again.', 0, { code: 'NETWORK_ERROR' });
  }

  if (response.status === 204 || response.status === 205) return null;

  let payload;
  try { payload = await response.json(); }
  catch { throw new ApiError('The server returned an unreadable response.', response.status, { code: 'INVALID_RESPONSE' }); }
  if (!response.ok || payload?.ok !== true) throw toApiError(payload, response);
  return payload.data;
}

async function getCsrfToken() {
  if (csrfToken && Date.now() < csrfExpiresAt) return csrfToken;
  csrfToken = null;
  if (!csrfPromise) {
    csrfPromise = send('/api/auth/csrf').then((data) => {
      const value = data?.csrfToken || data?.token;
      if (typeof value !== 'string' || !value) throw new ApiError('The server did not provide a CSRF token.', 502, { code: 'CSRF_TOKEN_MISSING' });
      csrfToken = value;
      csrfExpiresAt = Date.now() + 11 * 60 * 60 * 1000;
      return value;
    }).finally(() => { csrfPromise = null; });
  }
  return csrfPromise;
}

function extractAccessToken(data) {
  return data?.accessToken || data?.accessJwt || null;
}

async function performRefresh() {
  // A refresh cookie may have rotated in another tab, so obtain a current CSRF value.
  csrfToken = null;
  const token = await getCsrfToken();
  const data = await send('/api/auth/refresh', { method: 'POST', body: {}, csrfToken: token });
  const nextToken = extractAccessToken(data);
  if (!nextToken) throw new ApiError('The refresh response did not include an access token.', 502, { code: 'ACCESS_TOKEN_MISSING' });
  setAccessToken(nextToken, data.expiresIn);
  csrfToken = null;
  return nextToken;
}

function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function withFallbackRefreshLock(run) {
  let storage;
  try { storage = typeof window !== 'undefined' ? window.localStorage : null; }
  catch { storage = null; }
  if (!storage) return run();

  const owner = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    let current;
    try { current = JSON.parse(storage.getItem(REFRESH_LOCK_KEY) || 'null'); }
    catch { return run(); }
    if (!current?.owner || !Number.isFinite(current.expiresAt) || current.expiresAt <= Date.now()) {
      let claimed;
      try {
        storage.setItem(REFRESH_LOCK_KEY, JSON.stringify({ owner, expiresAt: Date.now() + 30000 }));
        claimed = JSON.parse(storage.getItem(REFRESH_LOCK_KEY) || 'null');
      } catch { return run(); }
      if (claimed?.owner === owner) {
        const heartbeat = setInterval(() => {
          try {
            const lease = JSON.parse(storage.getItem(REFRESH_LOCK_KEY) || 'null');
            if (lease?.owner === owner) storage.setItem(REFRESH_LOCK_KEY, JSON.stringify({ owner, expiresAt: Date.now() + 30000 }));
          } catch { /* The in-flight refresh remains usable if storage is cleared. */ }
        }, 10000);
        try { return await run(); }
        finally {
          clearInterval(heartbeat);
          try {
            const lease = JSON.parse(storage.getItem(REFRESH_LOCK_KEY) || 'null');
            if (lease?.owner === owner) storage.removeItem(REFRESH_LOCK_KEY);
          } catch { /* Storage may be unavailable after the request. */ }
        }
      }
    }
    await delay(50 + Math.random() * 100);
  }
  throw new ApiError('Another tab is still restoring the session. Retry in a moment.', 0, { code: 'REFRESH_LOCK_TIMEOUT' });
}

async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const run = () => performRefresh();
    // A browser lock also serializes refresh-cookie rotation across tabs where supported.
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return navigator.locks.request('bephoi-auth-refresh', { mode: 'exclusive' }, run);
    }
    return withFallbackRefreshLock(run);
  })().catch((error) => {
    if (isUnauthorized(error)) {
      clearAccessToken();
      clearCsrfToken();
    }
    throw error;
  }).finally(() => { refreshPromise = null; });
  return refreshPromise;
}

function isProtectedPath(path) {
  const pathname = String(path).replace(/^https?:\/\/[^/]+\//, '').split('?')[0];
  return /^\/?api\/(?:admin|dev\/role)(?:\/|$)/.test(pathname)
    || /^\/?api\/auth\/(?:me|mfa\/(?:status|setup|confirm-setup|disable|recovery-codes))\/?$/.test(pathname);
}

export async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const needsCsrf = options.csrf === true || (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS' && options.csrf !== false);
  const csrfHeader = needsCsrf ? await getCsrfToken() : null;
  const protectedRequest = options.protected === true || (options.protected !== false && isProtectedPath(path));
  const initialToken = options.accessToken || (protectedRequest ? getAccessToken() : null);
  const sendOptions = { ...options, method, csrfToken: csrfHeader, accessToken: initialToken };

  let error;
  try {
    return await send(path, sendOptions);
  } catch (caught) {
    error = caught;
  }

  if (needsCsrf && error?.code === 'CSRF_REJECTED') {
    try {
      csrfToken = null;
      const nextCsrfToken = await getCsrfToken();
      return await send(path, { ...sendOptions, csrfToken: nextCsrfToken });
    } catch (csrfError) {
      error = csrfError;
    }
  }

  if (!protectedRequest || options.retry401 === false || !isUnauthorized(error)) throw error;
  let nextToken;
  try {
    nextToken = getAccessToken() !== initialToken && getAccessToken()
      ? getAccessToken()
      : await refreshAccessToken();
  } catch (refreshError) {
    clearAccessToken();
    invalidatePrivateCache();
    if (isUnauthorized(refreshError)) {
      announceSessionExpired();
      throw new ApiError('Your session has expired. Please sign in again.', 401, { code: 'SESSION_EXPIRED', cause: refreshError });
    }
    const message = 'Could not verify your session because the server is unavailable. Retry when your connection is back.';
    announceSessionUnavailable(message);
    throw new ApiError(message, refreshError?.status || 0, { code: 'SESSION_UNAVAILABLE', cause: refreshError });
  }
  try {
    return await send(path, { ...sendOptions, accessToken: nextToken, csrfToken: needsCsrf ? await getCsrfToken() : null });
  } catch (retryError) {
    if (isUnauthorized(retryError)) {
      clearAccessToken();
      invalidatePrivateCache();
      announceSessionExpired();
      throw new ApiError('Your session has expired. Please sign in again.', 401, { code: 'SESSION_EXPIRED' });
    }
    throw retryError;
  }
}

export async function restoreWithRefresh() {
  clearAccessToken();
  let token;
  try { token = await refreshAccessToken(); }
  catch (error) {
    if (isUnauthorized(error)) return null;
    throw error;
  }
  try { return await request('/api/auth/me', { protected: false, accessToken: token }); }
  catch (error) {
    if (isUnauthorized(error)) {
      clearAccessToken();
      return null;
    }
    throw error;
  }
}

export function clearCsrfToken() { csrfToken = null; csrfExpiresAt = 0; }
