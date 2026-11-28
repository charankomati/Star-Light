const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export class ApiError extends Error { constructor(message, status) { super(message); this.status = status; } }

function messageFrom(body, fallback) {
  if (!body) return fallback;
  if (typeof body === 'string') return body;
  return body.message || body.error || body.detail || fallback;
}

export const SESSION_EXPIRED = 'starlight:session-expired';
export const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please sign in again.';

// Seconds-since-epoch `exp` claim of a JWT, or null if it cannot be read.
function tokenExpiry(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

// The services issue 24-hour tokens and answer 403 once one expires, so check before sending.
export function isTokenExpired(token, skewSeconds = 30) {
  const exp = tokenExpiry(token);
  return exp !== null && exp - skewSeconds <= Date.now() / 1000;
}

function expireSession() {
  window.dispatchEvent(new Event(SESSION_EXPIRED));
  return new ApiError(SESSION_EXPIRED_MESSAGE, 401);
}

export async function request(path, { method = 'GET', body, token } = {}) {
  if (token && isTokenExpired(token)) throw expireSession();
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  // A signed-in request rejected as unauthenticated means the token is no longer accepted.
  if (token && (response.status === 401 || response.status === 403)) throw expireSession();
  if (!response.ok) throw new ApiError(messageFrom(data, `Request failed (${response.status})`), response.status);
  return data;
}

export const api = {
  login: (payload) => request('/api/users/login', { method: 'POST', body: payload }),
  register: (payload) => request('/api/users/register', { method: 'POST', body: payload }),
  rooms: () => request('/api/rooms/available'),
  bookings: (token) => request('/api/bookings', { token }),
  booking: (id, token) => request(`/api/bookings/${id}`, { token }),
  createBooking: (payload, token) => request('/api/bookings', { method: 'POST', body: payload, token }),
  cancelBooking: (id, token) => request(`/api/bookings/${id}/cancel`, { method: 'PUT', token })
};
