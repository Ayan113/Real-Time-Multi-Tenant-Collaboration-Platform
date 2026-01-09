import axios from 'axios';

// Use environment variable for production, fallback to relative path for dev/same-origin
const API_URL = import.meta.env.VITE_API_URL || '/api';

// Create axios instance
const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor to add auth token
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// Auth API
export const authAPI = {
    register: (data) => api.post('/auth/register', data),
    login: (data) => api.post('/auth/login', data),
    getMe: () => api.get('/auth/me'),
    updateProfile: (data) => api.put('/auth/profile', data),
    logout: () => api.post('/auth/logout'),
};

// Workspaces API
export const workspacesAPI = {
    getAll: (params) => api.get('/workspaces', { params }),
    getOne: (id) => api.get(`/workspaces/${id}`),
    create: (data) => api.post('/workspaces', data),
    update: (id, data) => api.put(`/workspaces/${id}`, data),
    delete: (id) => api.delete(`/workspaces/${id}`),
    leave: (id) => api.post(`/workspaces/${id}/leave`),
};

// Members API
export const membersAPI = {
    getAll: (workspaceId, params) => api.get(`/workspaces/${workspaceId}/members`, { params }),
    add: (workspaceId, data) => api.post(`/workspaces/${workspaceId}/members`, data),
    updateRole: (workspaceId, userId, data) => api.put(`/workspaces/${workspaceId}/members/${userId}`, data),
    remove: (workspaceId, userId) => api.delete(`/workspaces/${workspaceId}/members/${userId}`),
};

// Activities API
export const activitiesAPI = {
    getAll: (workspaceId, params) => api.get(`/workspaces/${workspaceId}/activities`, { params }),
    getStats: (workspaceId, params) => api.get(`/workspaces/${workspaceId}/activities/stats`, { params }),
};

export default api;
