import axios from 'axios';

const TOKEN_KEY = 'medislot_token';

export const tokenStore = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t) => { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* ignore */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api', timeout: 20000 });

// adds the login token to every request
api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// an expired / invalid token logs the user out
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    if (err.response?.status === 401 && !url.includes('/auth/login')) onUnauthorized();
    return Promise.reject(err);
  }
);

/** Turns any axios error into { message, errors, status } for the UI. */
export const parseError = (err) => {
  if (err.response) {
    return { status: err.response.status, message: err.response.data?.message || 'Something went wrong', errors: err.response.data?.errors || [] };
  }
  if (err.code === 'ECONNABORTED') return { status: 0, message: 'The server took too long to answer. Please try again.', errors: [] };
  return { status: 0, message: 'Cannot reach the server. Check your internet connection.', errors: [] };
};

export default api;
