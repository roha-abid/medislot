import api from './api';

// Every function returns the response body: { success, message, data, meta? }
const get = (url, params) => api.get(url, { params }).then((r) => r.data);
const post = (url, body) => api.post(url, body).then((r) => r.data);
const put = (url, body) => api.put(url, body).then((r) => r.data);
const patch = (url, body) => api.patch(url, body).then((r) => r.data);
const del = (url) => api.delete(url).then((r) => r.data);

export const authApi = {
  register: (b) => post('/auth/register', b),
  login: (b) => post('/auth/login', b),
  me: () => get('/auth/me'),
  updateProfile: (b) => put('/auth/profile', b),
  changePassword: (b) => put('/auth/change-password', b),
};
export const adminApi = {
  users: (p) => get('/admin/users', p),
  verify: (id) => patch(`/admin/users/${id}/verify`),
  setStatus: (id, isActive) => patch(`/admin/users/${id}/status`, { isActive }),
  stats: () => get('/admin/stats'),
};
export const userApi = { searchPatient: (email) => get('/users/patients/search', { email }) };
export const caregiverApi = {
  invite: (email) => post('/caregiver-links', { email }),
  list: () => get('/caregiver-links'),
  accept: (id) => patch(`/caregiver-links/${id}/accept`),
  remove: (id) => del(`/caregiver-links/${id}`),
};
export const prescriptionApi = {
  create: (b) => post('/prescriptions', b),
  list: (p) => get('/prescriptions', p),
  get: (id) => get(`/prescriptions/${id}`),
  update: (id, b) => patch(`/prescriptions/${id}`, b),
};
export const medicationApi = {
  list: (p) => get('/medications', p),
  get: (id) => get(`/medications/${id}`),
  update: (id, b) => patch(`/medications/${id}`, b),
};
export const doseApi = {
  today: () => get('/doses/today'),
  list: (p) => get('/doses', p),
  take: (id) => patch(`/doses/${id}/take`),
};
export const adherenceApi = {
  me: (p) => get('/adherence/me', p),
  patients: () => get('/adherence/patients'),
  patient: (id, p) => get(`/adherence/patients/${id}`, p),
};
export const refillApi = {
  create: (medicationId) => post('/refills', { medicationId }),
  list: (p) => get('/refills', p),
  approve: (id, b) => patch(`/refills/${id}/approve`, b),
  reject: (id, b) => patch(`/refills/${id}/reject`, b),
};
export const notificationApi = {
  list: (p) => get('/notifications', p),
  read: (id) => patch(`/notifications/${id}/read`),
  readAll: () => patch('/notifications/read-all'),
};
