const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const proxyConfigs = new Map();

const DEFAULT_PROXY_CONFIGS = [
  {
    id: 'dockerhub',
    name: 'Docker Hub',
    url: 'https://registry-1.docker.io',
    priority: 1,
    enabled: false,
    username: '',
    createdAt: new Date().toISOString()
  },
  {
    id: 'ghcr',
    name: 'GitHub Container Registry',
    url: 'https://ghcr.io',
    priority: 2,
    enabled: false,
    username: '',
    createdAt: new Date().toISOString()
  },
  {
    id: 'quay',
    name: 'Quay.io',
    url: 'https://quay.io',
    priority: 3,
    enabled: false,
    username: '',
    createdAt: new Date().toISOString()
  }
];

DEFAULT_PROXY_CONFIGS.forEach(config => {
  proxyConfigs.set(config.id, config);
});

const PRESET_REGISTRIES = [
  { id: 'dockerhub', name: 'Docker Hub', url: 'https://registry-1.docker.io', priority: 1 },
  { id: 'ghcr', name: 'GitHub Container Registry', url: 'https://ghcr.io', priority: 2 },
  { id: 'quay', name: 'Quay.io', url: 'https://quay.io', priority: 3 },
  { id: 'gcr', name: 'Google Container Registry', url: 'https://gcr.io', priority: 4 },
  { id: 'acr', name: 'Azure Container Registry', url: 'https://azurecr.io', priority: 5 },
  { id: 'aliyun', name: '阿里云镜像仓库', url: 'https://registry.cn-hangzhou.aliyuncs.com', priority: 6 },
  { id: 'tencent', name: '腾讯云镜像仓库', url: 'https://ccr.ccs.tencentyun.com', priority: 7 }
];

const getProxyConfig = (id) => {
  const config = proxyConfigs.get(id);
  if (!config) return null;
  return {
    ...config,
    password: config.password ? '***' : ''
  };
};

const listProxyConfigs = () => {
  return Array.from(proxyConfigs.values())
    .sort((a, b) => a.priority - b.priority)
    .map(c => ({
      ...c,
      password: c.password ? '***' : ''
    }));
};

const addProxyConfig = (config) => {
  const id = config.id || uuidv4();
  const proxyConfig = {
    id,
    name: config.name,
    url: config.url,
    priority: config.priority || proxyConfigs.size + 1,
    enabled: config.enabled !== undefined ? config.enabled : true,
    username: config.username || '',
    password: config.password || '',
    createdAt: new Date().toISOString()
  };
  proxyConfigs.set(id, proxyConfig);
  return getProxyConfig(id);
};

const updateProxyConfig = (id, config) => {
  const existing = proxyConfigs.get(id);
  if (!existing) return null;

  const updated = {
    ...existing,
    name: config.name || existing.name,
    url: config.url || existing.url,
    priority: config.priority !== undefined ? config.priority : existing.priority,
    enabled: config.enabled !== undefined ? config.enabled : existing.enabled,
    username: config.username !== undefined ? config.username : existing.username,
    password: config.password !== undefined ? config.password : existing.password,
    updatedAt: new Date().toISOString()
  };
  proxyConfigs.set(id, updated);
  return getProxyConfig(id);
};

const deleteProxyConfig = (id) => {
  return proxyConfigs.delete(id);
};

const toggleProxyConfig = (id, enabled) => {
  const config = proxyConfigs.get(id);
  if (!config) return null;
  config.enabled = enabled;
  config.updatedAt = new Date().toISOString();
  return getProxyConfig(id);
};

const getPresetRegistries = () => {
  return PRESET_REGISTRIES;
};

const generateRegistryConfig = () => {
  const enabledConfigs = listProxyConfigs().filter(c => c.enabled);
  
  if (enabledConfigs.length === 0) {
    return {
      version: '0.1',
      log: {
        fields: {
          service: 'registry'
        }
      },
      storage: {
        filesystem: {
          rootdirectory: '/var/lib/registry'
        },
        delete: {
          enabled: true
        }
      },
      http: {
        addr: ':5000',
        headers: {
          'X-Content-Type-Options': ['nosniff']
        }
      }
    };
  }

  const primaryProxy = enabledConfigs[0];
  const fallbackProxies = enabledConfigs.slice(1);

  const config = {
    version: '0.1',
    log: {
      fields: {
        service: 'registry'
      }
    },
    storage: {
      filesystem: {
        rootdirectory: '/var/lib/registry'
      },
      delete: {
        enabled: true
      },
      cache: {
        blobdescriptor: 'inmemory'
      }
    },
    http: {
      addr: ':5000',
      headers: {
        'X-Content-Type-Options': ['nosniff']
      }
    },
    proxy: {
      remoteurl: primaryProxy.url
    }
  };

  if (primaryProxy.username && primaryProxy.password) {
    config.proxy.username = primaryProxy.username;
    config.proxy.password = primaryProxy.password;
  }

  return config;
};

const getProxyStatus = () => {
  const allConfigs = listProxyConfigs();
  const enabledConfigs = allConfigs.filter(c => c.enabled);
  
  return {
    total: allConfigs.length,
    enabled: enabledConfigs.length,
    disabled: allConfigs.length - enabledConfigs.length,
    primaryProxy: enabledConfigs.length > 0 ? enabledConfigs[0] : null,
    registryConfig: generateRegistryConfig()
  };
};

const testProxyConnection = async (url, username, password) => {
  try {
    const { exec } = require('child_process');
    
    let command = `skopeo inspect docker://${url.replace('https://', '').replace('http://', '')}/library/alpine:latest --no-tls`;
    
    if (username && password) {
      command = `skopeo inspect --username ${username} --password ${password} docker://${url.replace('https://', '').replace('http://', '')}/library/alpine:latest --no-tls`;
    }

    return new Promise((resolve) => {
      exec(command, { timeout: 10000 }, (error, stdout, stderr) => {
        if (error) {
          resolve({
            success: false,
            message: stderr || error.message
          });
          return;
        }
        resolve({
          success: true,
          message: '连接成功'
        });
      });
    });
  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
};

module.exports = {
  getProxyConfig,
  listProxyConfigs,
  addProxyConfig,
  updateProxyConfig,
  deleteProxyConfig,
  toggleProxyConfig,
  getPresetRegistries,
  generateRegistryConfig,
  getProxyStatus,
  testProxyConnection
};
