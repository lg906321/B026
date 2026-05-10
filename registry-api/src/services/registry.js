const axios = require('axios');

const registryClient = axios.create({
  baseURL: process.env.REGISTRY_URL || 'http://localhost:5000',
  timeout: 15000,
  auth: (process.env.REGISTRY_USERNAME && process.env.REGISTRY_PASSWORD) ? {
    username: process.env.REGISTRY_USERNAME,
    password: process.env.REGISTRY_PASSWORD
  } : undefined
});

const getRepositories = async () => {
  try {
    const response = await registryClient.get('/v2/_catalog');
    return {
      success: true,
      repositories: response.data.repositories || []
    };
  } catch (error) {
    return {
      success: false,
      message: `获取镜像列表失败: ${error.response?.data?.errors?.[0]?.message || error.message}`,
      error: error.response?.data || error.message
    };
  }
};

const getTags = async (repository) => {
  try {
    const response = await registryClient.get(`/v2/${repository}/tags/list`);
    return {
      success: true,
      name: response.data.name,
      tags: response.data.tags || []
    };
  } catch (error) {
    return {
      success: false,
      message: `获取标签列表失败: ${error.response?.data?.errors?.[0]?.message || error.message}`,
      error: error.response?.data || error.message
    };
  }
};

const getManifest = async (repository, tag) => {
  try {
    const response = await registryClient.get(`/v2/${repository}/manifests/${tag}`, {
      headers: {
        'Accept': 'application/vnd.docker.distribution.manifest.v2+json'
      }
    });
    
    const digest = response.headers['docker-content-digest'];
    const manifest = response.data;
    
    return {
      success: true,
      digest,
      manifest,
      schemaVersion: manifest.schemaVersion,
      mediaType: manifest.mediaType,
      configDigest: manifest.config?.digest,
      layers: manifest.layers?.length || 0
    };
  } catch (error) {
    return {
      success: false,
      message: `获取清单失败: ${error.response?.data?.errors?.[0]?.message || error.message}`,
      error: error.response?.data || error.message
    };
  }
};

const getTagDetails = async (repository, tag) => {
  try {
    const manifestResponse = await registryClient.get(`/v2/${repository}/manifests/${tag}`, {
      headers: {
        'Accept': 'application/vnd.docker.distribution.manifest.v2+json'
      }
    });
    
    const digest = manifestResponse.headers['docker-content-digest'];
    const manifest = manifestResponse.data;
    
    let configDetails = null;
    if (manifest.config?.digest) {
      try {
        const configResponse = await registryClient.get(`/v2/${repository}/blobs/${manifest.config.digest}`);
        configDetails = configResponse.data;
      } catch (configError) {
        console.warn('无法获取配置详情:', configError.message);
      }
    }
    
    return {
      success: true,
      name: repository,
      tag,
      digest,
      createdAt: configDetails?.created,
      architecture: configDetails?.architecture,
      os: configDetails?.os,
      history: configDetails?.history?.slice(-5) || [],
      layers: manifest.layers?.map((layer, index) => ({
        index: index + 1,
        digest: layer.digest,
        size: layer.size
      })) || [],
      totalSize: manifest.layers?.reduce((sum, layer) => sum + (layer.size || 0), 0) || 0
    };
  } catch (error) {
    return {
      success: false,
      message: `获取标签详情失败: ${error.response?.data?.errors?.[0]?.message || error.message}`,
      error: error.response?.data || error.message
    };
  }
};

const deleteTag = async (repository, tag) => {
  try {
    const manifestResponse = await registryClient.get(`/v2/${repository}/manifests/${tag}`, {
      headers: {
        'Accept': 'application/vnd.docker.distribution.manifest.v2+json'
      }
    });
    
    const digest = manifestResponse.headers['docker-content-digest'];
    
    if (!digest) {
      return {
        success: false,
        message: '无法获取镜像摘要，无法删除'
      };
    }
    
    await registryClient.delete(`/v2/${repository}/manifests/${digest}`);
    
    return {
      success: true,
      message: `成功删除 ${repository}:${tag}`
    };
  } catch (error) {
    return {
      success: false,
      message: `删除标签失败: ${error.response?.data?.errors?.[0]?.message || error.message}`,
      error: error.response?.data || error.message
    };
  }
};

const checkHealth = async () => {
  try {
    const response = await registryClient.get('/v2/');
    return {
      success: true,
      status: 'connected',
      message: '成功连接到 Docker Registry',
      registryUrl: process.env.REGISTRY_URL
    };
  } catch (error) {
    return {
      success: false,
      status: 'disconnected',
      message: `无法连接到 Docker Registry: ${error.message}`,
      registryUrl: process.env.REGISTRY_URL
    };
  }
};

module.exports = {
  getRepositories,
  getTags,
  getManifest,
  getTagDetails,
  deleteTag,
  checkHealth
};
