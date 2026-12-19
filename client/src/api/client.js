import axios from 'axios';

export const TOKEN_KEY = 'cinema.token';
export const USER_KEY = 'cinema.user';

// One axios instance for the whole app. In development Vite proxies /api
// to the Express server; in Docker nginx does the same job.
const api = axios.create({ baseURL: '/api' });

// Send the saved token with every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the server says the token is no longer valid, forget it everywhere
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    return Promise.reject(err);
  }
);

// Turns any request error into a sentence that can be shown to the user
export function errorMessage(err) {
  if (err.response?.data?.message) return err.response.data.message;
  if (err.request) return 'Cannot reach the server. Please try again.';
  return 'Something went wrong.';
}

export default api;
