// api.js - one small helper that talks to the Express backend.
// Usage:  const data = await api.get('/tasks');   await api.post('/tasks', { ... });

const TOKEN_KEY = 'deadlinex_token';
// On your laptop this is empty (Vite forwards /api to port 5000).
// On Vercel, VITE_API_URL is the public address of the backend, e.g. https://your-domain.ngrok-free.dev
const API_BASE = import.meta.env.VITE_API_URL || '';

// "Remember me" ticked -> localStorage (stays after closing the browser)
// otherwise -> sessionStorage (cleared when the tab closes)
export function saveToken(token, remember) {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
}
export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

// Complete logout cleanup: token + every other saved item (cached private data).
// Only the harmless light/dark theme choice is kept.
export function clearSession() {
  let theme = null;
  try { theme = localStorage.getItem('deadlinex_theme'); } catch (err) {}
  try { localStorage.clear(); sessionStorage.clear(); } catch (err) {}
  try { if (theme) localStorage.setItem('deadlinex_theme', theme); } catch (err) {}
}

async function request(method, url, body) {
  const headers = { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' };
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;

  let response;
  try {
    response = await fetch(API_BASE + '/api' + url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new Error('Cannot reach the server. Is the backend running on port 5000?');
  }

  let data = null;
  try {
    data = await response.json();
  } catch (err) {}

  // Expired login -> go back to the login page (but not while logging in)
  if (response.status === 401 && token && !url.startsWith('/auth/')) {
    clearSession();
    window.location.replace('/login');
  }
  // 403 Forbidden: the server refused this action. Keep the login, show a clear message.
  if (response.status === 403 && !(data && data.message)) {
    throw new Error('You are not allowed to do this.');
  }
  if (!response.ok) throw new Error((data && data.message) || 'Something went wrong.');
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body || {}),
  put: (url, body) => request('PUT', url, body || {}),
  del: (url) => request('DELETE', url),
};
