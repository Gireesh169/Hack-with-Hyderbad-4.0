import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
const AI_BASE_URL =
  import.meta.env.VITE_AI_API_BASE_URL ||
  import.meta.env.VITE_AI_SERVICE_URL ||
  'http://localhost:8000';

const TOKEN_STORAGE_KEY = 'dealmind_auth_token';
const USER_STORAGE_KEY = 'dealmind_auth_user';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token, user) {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: { 'Content-Type': 'application/json' },
});

export const aiClient = axios.create({
  baseURL: AI_BASE_URL,
  timeout: 45000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/api/auth/')) {
      clearAuthSession();
      window.dispatchEvent(new Event('dealmind:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export function extractErrorMessage(err, fallback = 'Request failed') {
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  if (data?.message) {
    if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
      const details = Object.entries(data.fieldErrors)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      if (details) return `${data.message} (${details})`;
    }
    return data.message;
  }
  if (data?.detail) return data.detail;
  return err?.message || fallback;
}

export const authApi = {
  register: (payload) => apiClient.post('/api/auth/register', payload).then((r) => r.data),
  login: (payload) => apiClient.post('/api/auth/login', payload).then((r) => r.data),
  me: () => apiClient.get('/api/auth/me').then((r) => r.data),
  listUsers: () => apiClient.get('/api/users').then((r) => r.data),
  createUser: (payload) => apiClient.post('/api/users', payload).then((r) => r.data),
};

export const customersApi = {
  list: (params = {}) => apiClient.get('/api/customers', { params }).then((r) => r.data),
  get: (id) => apiClient.get(`/api/customers/${id}`).then((r) => r.data),
  create: (payload) => apiClient.post('/api/customers', payload).then((r) => r.data),
  update: (id, payload) => apiClient.put(`/api/customers/${id}`, payload).then((r) => r.data),
  remove: (id) => apiClient.delete(`/api/customers/${id}`),
};

export const dealsApi = {
  list: (params = {}) => apiClient.get('/api/deals', { params }).then((r) => r.data),
  get: (id) => apiClient.get(`/api/deals/${id}`).then((r) => r.data),
  create: (payload) => apiClient.post('/api/deals', payload).then((r) => r.data),
  update: (id, payload) => apiClient.put(`/api/deals/${id}`, payload).then((r) => r.data),
  updateStage: (id, stage) => apiClient.patch(`/api/deals/${id}/stage`, { stage }).then((r) => r.data),
  timeline: (id) => apiClient.get(`/api/deals/${id}/timeline`).then((r) => r.data),
  recordOutcome: (id, payload) => apiClient.post(`/api/deals/${id}/outcome`, payload).then((r) => r.data),
};

export const interactionsApi = {
  list: (params = {}) => apiClient.get('/api/interactions', { params }).then((r) => r.data),
  create: (payload) => apiClient.post('/api/interactions', payload).then((r) => r.data),
};

export const aiApi = {
  analyze: (dealId, notes) =>
    apiClient.post(`/api/ai/analyze/${dealId}`, notes ? { notes } : {}).then((r) => r.data),
  recommend: (dealId, useMemory = true) =>
    apiClient.post(`/api/ai/recommend/${dealId}`, { useMemory }).then((r) => r.data),
  recall: (dealId, query) =>
    apiClient.post(`/api/ai/recall/${dealId}`, query ? { query } : {}).then((r) => r.data),
  reflect: (dealId, query) =>
    apiClient.post(`/api/ai/reflect/${dealId}`, query ? { query } : {}).then((r) => r.data),
  meetingPrep: (dealId) => apiClient.post(`/api/ai/meeting-prep/${dealId}`).then((r) => r.data),
  riskAnalysis: (dealId) => apiClient.post(`/api/ai/risk-analysis/${dealId}`).then((r) => r.data),
  assistant: (payload) => apiClient.post('/api/ai/assistant', payload).then((r) => r.data),
  listMemories: (params = {}) => apiClient.get('/api/memories', { params }).then((r) => r.data),
};

export const analyticsApi = {
  dashboard: () => apiClient.get('/api/analytics/dashboard').then((r) => r.data),
  objections: () => apiClient.get('/api/analytics/objections').then((r) => r.data),
  conversion: () => apiClient.get('/api/analytics/conversion').then((r) => r.data),
};

export const demoApi = {
  seed: () => apiClient.post('/api/demo/seed').then((r) => r.data),
  bootstrap: () => apiClient.post('/api/demo/bootstrap').then((r) => r.data),
};

export const healthApi = {
  backend: () => apiClient.get('/api/health').then((r) => r.data),
  ai: () => aiClient.get('/health').then((r) => r.data),
};
