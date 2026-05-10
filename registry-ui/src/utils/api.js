import axios from 'axios';
import { message } from 'antd';

const API_BASE_URL = '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;
      
      if (status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
      
      if (data?.message) {
        message.error(data.message);
      }
    } else if (error.request) {
      message.error('网络错误，请检查网络连接');
    } else {
      message.error('请求失败');
    }
    
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (username, password) => 
    api.post('/auth/login', { username, password }),
  
  verify: () => 
    api.post('/auth/verify')
};

export const registryAPI = {
  getHealth: () => 
    api.get('/registry/health'),
  
  getRepositories: () => 
    api.get('/registry/repositories'),
  
  getTags: (repository) => 
    api.get(`/registry/repositories/${encodeURIComponent(repository)}/tags`),
  
  getTagDetails: (repository, tag) => 
    api.get(`/registry/repositories/${encodeURIComponent(repository)}/tags/${encodeURIComponent(tag)}`),
  
  deleteTag: (repository, tag) => 
    api.delete(`/registry/repositories/${encodeURIComponent(repository)}/tags/${encodeURIComponent(tag)}`),
  
  scanTag: (repository, tag) => 
    api.get(`/registry/repositories/${encodeURIComponent(repository)}/tags/${encodeURIComponent(tag)}/scan`),
  
  createScanJob: (repository, tag) => 
    api.post('/registry/scans', { repository, tag }),
  
  getScanJob: (scanId) => 
    api.get(`/registry/scans/${scanId}`)
};

export const replicationAPI = {
  getJobs: () => 
    api.get('/replication/jobs'),
  
  getJob: (jobId) => 
    api.get(`/replication/jobs/${jobId}`),
  
  createJob: (options) => 
    api.post('/replication/jobs', options),
  
  getRemoteRegistries: () => 
    api.get('/replication/remote-registries'),
  
  addRemoteRegistry: (config) => 
    api.post('/replication/remote-registries', config),
  
  updateRemoteRegistry: (id, config) => 
    api.put(`/replication/remote-registries/${id}`, config),
  
  deleteRemoteRegistry: (id) => 
    api.delete(`/replication/remote-registries/${id}`)
};

export const proxyAPI = {
  getStatus: () => 
    api.get('/proxy/status'),
  
  getConfigs: () => 
    api.get('/proxy/configs'),
  
  getPresets: () => 
    api.get('/proxy/configs/presets'),
  
  addConfig: (config) => 
    api.post('/proxy/configs', config),
  
  updateConfig: (id, config) => 
    api.put(`/proxy/configs/${id}`, config),
  
  deleteConfig: (id) => 
    api.delete(`/proxy/configs/${id}`),
  
  toggleConfig: (id, enabled) => 
    api.post(`/proxy/configs/${id}/toggle`, { enabled }),
  
  testConnection: (url, username, password) => 
    api.post('/proxy/test-connection', { url, username, password }),
  
  getRegistryConfig: () => 
    api.get('/proxy/registry-config')
};

export const helmAPI = {
  getRepositories: () => 
    api.get('/helm/repositories'),
  
  getRepository: (id) => 
    api.get(`/helm/repositories/${id}`),
  
  addRepository: (config) => 
    api.post('/helm/repositories', config),
  
  updateRepository: (id, config) => 
    api.put(`/helm/repositories/${id}`, config),
  
  deleteRepository: (id) => 
    api.delete(`/helm/repositories/${id}`),
  
  getCharts: (repoId) => 
    api.get(`/helm/repositories/${repoId}/charts`),
  
  getChartDetails: (repoId, chartName) => 
    api.get(`/helm/repositories/${repoId}/charts/${chartName}`),
  
  pullChart: (repoId, chartName, version) => 
    api.post(`/helm/repositories/${repoId}/charts/${chartName}/pull`, { version }),
  
  getLocalCharts: (repository) => 
    api.get('/helm/local/charts', { params: { repository } }),
  
  pushChart: (options) => 
    api.post('/helm/push', options),
  
  getPushJobs: () => 
    api.get('/helm/push/jobs'),
  
  getPushJob: (jobId) => 
    api.get(`/helm/push/jobs/${jobId}`)
};

export const webhookAPI = {
  getConfig: () => 
    api.get('/webhook/config'),
  
  getSubscriptions: () => 
    api.get('/webhook/subscriptions'),
  
  addSubscription: (config) => 
    api.post('/webhook/subscriptions', config),
  
  updateSubscription: (id, config) => 
    api.put(`/webhook/subscriptions/${id}`, config),
  
  deleteSubscription: (id) => 
    api.delete(`/webhook/subscriptions/${id}`),
  
  testSubscription: (id) => 
    api.post(`/webhook/subscriptions/${id}/test`),
  
  toggleSubscription: (id, enabled) => 
    api.post(`/webhook/subscriptions/${id}/toggle`, { enabled }),
  
  getTriggers: () => 
    api.get('/webhook/triggers'),
  
  addTrigger: (config) => 
    api.post('/webhook/triggers', config),
  
  updateTrigger: (id, config) => 
    api.put(`/webhook/triggers/${id}`, config),
  
  deleteTrigger: (id) => 
    api.delete(`/webhook/triggers/${id}`),
  
  toggleTrigger: (id, enabled) => 
    api.post(`/webhook/triggers/${id}/toggle`, { enabled }),
  
  getEvents: (params) => 
    api.get('/webhook/events', { params }),
  
  getEvent: (id) => 
    api.get(`/webhook/events/${id}`),
  
  triggerManual: (eventType, repository, tag) => 
    api.post('/webhook/trigger', { eventType, repository, tag })
};

export default api;
