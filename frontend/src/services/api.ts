import axios from 'axios';
import { offlineDb } from './offlineDb';

const API_ORIGIN =
    import.meta.env.VITE_API_URL !== undefined && import.meta.env.VITE_API_URL !== ''
        ? import.meta.env.VITE_API_URL
        : import.meta.env.PROD
        ? ''
        : 'http://localhost:8000';
export const API_URL = `${API_ORIGIN}/api/v1`;

const api = axios.create({
    baseURL: API_URL,
    timeout: 20000,
    withCredentials: true,
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => {
        // Automatically persist successful GET responses to IndexedDB for offline PWA resilience
        if (response.config.method?.toLowerCase() === 'get' && response.config.url) {
            offlineDb.setCache(response.config.url, response.data);
        }
        return response;
    },
    async (error) => {
        if (error.response?.status === 401 && !window.location.pathname.includes('/login')) {
            localStorage.removeItem('token');
            localStorage.removeItem('veritas_user');
            window.location.href = '/login';
            return Promise.reject(error);
        }

        // Offline fallback: serve cached IndexedDB data for GET requests instead of crashing UI
        if (!error.response && error.config?.method?.toLowerCase() === 'get' && error.config?.url) {
            const cached = await offlineDb.getCache(error.config.url);
            if (cached) {
                return {
                    data: cached.data,
                    status: 200,
                    statusText: 'OK (Offline Cache)',
                    headers: { 'x-veritas-offline': 'true' },
                    config: error.config,
                };
            }
        }

        return Promise.reject(error);
    }
);

export const healthService = {
    check: async () => {
        const res = await axios.get(`${API_ORIGIN}/health`, { timeout: 5000 });
        return res.data;
    },
};

export const authService = {
    login: async (email: string, password: string) => {
        const formData = new FormData();
        formData.append('username', email);
        formData.append('password', password);
        const response = await api.post('/auth/login', formData);
        return response.data;
    },
    demoLogin: async (
        persona: 'judge' | 'managing_partner' | 'lawyer' | 'legal_assistant' | 'audit_officer' | 'admin' = 'judge'
    ) => {
        const response = await api.post(`/auth/demo-login?persona=${persona}`);
        return response.data;
    },
    signup: async (userData: {
        email: string;
        password: string;
        first_name: string;
        last_name: string;
        role: string;
        firm_name?: string;
    }) => {
        const response = await api.post('/auth/signup', userData);
        return response.data;
    },
    me: async () => {
        const response = await api.get('/auth/me');
        return response.data;
    },
    logout: async () => {
        const response = await api.post('/auth/logout');
        return response.data;
    },
    setupFirm: async (firmData: any) => {
        const response = await api.put('/auth/firm', firmData);
        return response.data;
    },
};

export const dashboardService = {
    getSummary: async () => (await api.get('/dashboard/summary')).data,
    getAnalytics: async () => (await api.get('/analytics')).data,
    search: async (query: string) => (await api.get(`/search?query=${encodeURIComponent(query)}`)).data,
};

export const caseService = {
    list: async (params?: { status_filter?: string; search?: string }) =>
        (await api.get('/cases/', { params })).data,
    get: async (id: string) => (await api.get(`/cases/${id}`)).data,
    create: async (payload: any) => (await api.post('/cases/', payload)).data,
    update: async (id: string, payload: any) => (await api.patch(`/cases/${id}`, payload)).data,
    lock: async (id: string) => (await api.post(`/cases/${id}/lock`)).data,
    getTimeline: async (id: string) => (await api.get(`/cases/${id}/timeline`)).data,
    getAudit: async (id: string) => (await api.get(`/cases/${id}/audit`)).data,
    exportDossierHtml: async (id: string) => (await api.get(`/cases/${id}/export`, { responseType: 'text' })).data,
    uploadEvidence: async (caseId: string, formData: FormData) =>
        (await api.post(`/cases/${caseId}/evidence`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })).data,
};

export const evidenceService = {
    listAll: async (params?: { case_id?: string; status_filter?: string }) =>
        (await api.get('/evidence', { params })).data,
    updateStatus: async (evidenceId: string, newStatus: string) =>
        (await api.patch(`/evidence/${evidenceId}/status?new_status=${encodeURIComponent(newStatus)}`)).data,
    downloadBlob: async (evidenceId: string) =>
        (await api.get(`/evidence/${evidenceId}/download`, { responseType: 'blob' })).data,
};

export const analysisService = {
    trigger: async (evidenceId: string) => (await api.post(`/analysis/${evidenceId}?sync=true`)).data,
    status: async (evidenceId: string) => (await api.get(`/analysis/${evidenceId}/status`)).data,
    quickAnalyze: async (payload: { title: string; document_type: string; content: string; case_id?: string }) =>
        (await api.post('/analysis/quick-analyze', payload)).data,
    quickAnalyzeFile: async (formData: FormData) =>
        (await api.post('/analysis/quick-analyze-file', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })).data,
    getInsights: async () => (await api.get('/analysis/insights')).data,
    scanAll: async () => (await api.post('/analysis/scan-all')).data,
    ask: async (question: string, caseId?: string) =>
        (await api.post('/analysis/ask', { question, case_id: caseId || null })).data,
};

export const taskService = {
    list: async () => (await api.get('/tasks')).data,
    create: async (payload: any) => (await api.post('/tasks', payload)).data,
    update: async (id: string, payload: any) => (await api.patch(`/tasks/${id}`, payload)).data,
    remove: async (id: string) => (await api.delete(`/tasks/${id}`)).data,
};

export const timelineService = {
    list: async (caseId?: string) =>
        (await api.get('/timeline', { params: caseId ? { case_id: caseId } : undefined })).data,
};

export const calendarService = {
    list: async () => (await api.get('/events')).data,
    create: async (payload: any) => (await api.post('/events', payload)).data,
};

export const billingService = {
    list: async () => (await api.get('/invoices')).data,
    create: async (payload: any) => (await api.post('/invoices', payload)).data,
    update: async (id: string, payload: any) => (await api.patch(`/invoices/${id}`, payload)).data,
    exportHtml: async (id: string) => (await api.get(`/invoices/${id}/export`, { responseType: 'text' })).data,
};

export const adminService = {
    getOverview: async () => (await api.get('/admin/overview')).data,
    getAuditLogs: async () => (await api.get('/audit')).data,
    verifyAuditChain: async () => (await api.get('/audit/verify')).data,
    inviteUser: async (payload: any) => (await api.post('/admin/users', payload)).data,
    updateUser: async (id: string, payload: any) => (await api.patch(`/admin/users/${id}`, payload)).data,
};

export async function flushOfflineSyncQueue(): Promise<number> {
    const queue = await offlineDb.getQueue();
    let synced = 0;
    for (const item of queue) {
        try {
            await api.request({ method: item.method, url: item.url, data: item.payload });
            if (item.id !== undefined) {
                await offlineDb.removeQueueItem(item.id);
            }
            synced++;
        } catch {
            break;
        }
    }
    return synced;
}

export default api;
