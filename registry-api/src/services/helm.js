const { exec } = require('child_process');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');

const helmRepositories = new Map();
const pushJobs = new Map();

const PUSH_STATUS = {
  PENDING: 'pending',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed'
};

const PRESET_REPOS = [
  {
    id: 'helm-hub',
    name: 'Helm Hub',
    url: 'https://charts.helm.sh/stable',
    type: 'http',
    createdAt: new Date().toISOString()
  },
  {
    id: 'bitnami',
    name: 'Bitnami',
    url: 'https://charts.bitnami.com/bitnami',
    type: 'http',
    createdAt: new Date().toISOString()
  },
  {
    id: 'ingress-nginx',
    name: 'Ingress Nginx',
    url: 'https://kubernetes.github.io/ingress-nginx',
    type: 'http',
    createdAt: new Date().toISOString()
  }
];

PRESET_REPOS.forEach(repo => {
  helmRepositories.set(repo.id, repo);
});

const runCommand = (command, options = {}) => {
  return new Promise((resolve, reject) => {
    exec(command, { maxBuffer: 50 * 1024 * 1024, ...options }, (error, stdout, stderr) => {
      if (error) {
        console.error('Command error:', command, stderr || error.message);
        reject(new Error(stderr || error.message));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
};

const listRepositories = () => {
  return Array.from(helmRepositories.values()).sort((a, b) => 
    new Date(b.createdAt) - new Date(a.createdAt)
  );
};

const getRepository = (id) => {
  return helmRepositories.get(id) || null;
};

const addRepository = (config) => {
  const id = config.id || uuidv4();
  const repo = {
    id,
    name: config.name,
    url: config.url,
    type: config.type || 'http',
    username: config.username,
    password: config.password,
    createdAt: new Date().toISOString()
  };
  helmRepositories.set(id, repo);
  return repo;
};

const updateRepository = (id, config) => {
  const repo = helmRepositories.get(id);
  if (!repo) return null;

  Object.assign(repo, {
    name: config.name || repo.name,
    url: config.url || repo.url,
    type: config.type !== undefined ? config.type : repo.type,
    username: config.username !== undefined ? config.username : repo.username,
    password: config.password !== undefined ? config.password : repo.password,
    updatedAt: new Date().toISOString()
  });

  return repo;
};

const deleteRepository = (id) => {
  return helmRepositories.delete(id);
};

const listLocalCharts = async (repository) => {
  try {
    const charts = [];
    const registryUrl = process.env.REGISTRY_URL || 'http://localhost:5000';
    const registry = new URL(registryUrl);
    const registryHost = `${registry.hostname}:${registry.port || (registry.protocol === 'https:' ? 443 : 80)}`;

    const { execSync } = require('child_process');
    try {
      const result = execSync(
        `helm search repo ${repository} --output json 2>/dev/null || echo '[]'`,
        { encoding: 'utf8' }
      );
      
      if (result.trim()) {
        const parsed = JSON.parse(result);
        return {
          success: true,
          charts: parsed.map(chart => ({
            name: chart.name,
            version: chart.version,
            appVersion: chart.app_version,
            description: chart.description
          }))
        };
      }
    } catch (e) {
    }

    return {
      success: true,
      charts: charts
    };
  } catch (error) {
    return {
      success: false,
      message: `获取 Chart 列表失败: ${error.message}`
    };
  }
};

const listRepoCharts = async (repoId) => {
  const repo = helmRepositories.get(repoId);
  if (!repo) {
    return { success: false, message: 'Chart 仓库不存在' };
  }

  try {
    await runCommand(`helm repo add temp_${repoId} ${repo.url}`);
    
    let authArgs = '';
    if (repo.username && repo.password) {
      authArgs = `--username ${repo.username} --password ${repo.password}`;
    }
    
    await runCommand(`helm repo update ${authArgs} temp_${repoId}`);
    
    const result = await runCommand(`helm search repo temp_${repoId} --output json`);
    await runCommand(`helm repo remove temp_${repoId}`);

    const charts = JSON.parse(result.stdout);
    const uniqueCharts = new Map();
    
    charts.forEach(chart => {
      const name = chart.name.replace(`temp_${repoId}/`, '');
      if (!uniqueCharts.has(name) || 
          compareVersions(chart.version, uniqueCharts.get(name).version) > 0) {
        uniqueCharts.set(name, {
          name,
          version: chart.version,
          appVersion: chart.app_version,
          description: chart.description
        });
      }
    });

    return {
      success: true,
      repository: repo,
      charts: Array.from(uniqueCharts.values()).sort((a, b) => 
        a.name.localeCompare(b.name)
      )
    };
  } catch (error) {
    try {
      await runCommand(`helm repo remove temp_${repoId} 2>/dev/null || true`);
    } catch (e) {}
    
    return {
      success: false,
      message: `获取 Chart 列表失败: ${error.message}`
    };
  }
};

const compareVersions = (v1, v2) => {
  const parts1 = v1.replace(/^v/, '').split('.').map(Number);
  const parts2 = v2.replace(/^v/, '').split('.').map(Number);
  
  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const p1 = parts1[i] || 0;
    const p2 = parts2[i] || 0;
    if (p1 > p2) return 1;
    if (p1 < p2) return -1;
  }
  return 0;
};

const getChartDetails = async (repoId, chartName) => {
  const repo = helmRepositories.get(repoId);
  if (!repo) {
    return { success: false, message: 'Chart 仓库不存在' };
  }

  try {
    await runCommand(`helm repo add temp_${repoId} ${repo.url}`);
    
    let authArgs = '';
    if (repo.username && repo.password) {
      authArgs = `--username ${repo.username} --password ${repo.password}`;
    }
    
    await runCommand(`helm repo update ${authArgs} temp_${repoId}`);
    
    const result = await runCommand(
      `helm search repo temp_${repoId}/${chartName} --versions --output json`
    );
    await runCommand(`helm repo remove temp_${repoId}`);

    const allVersions = JSON.parse(result.stdout);
    const versions = allVersions
      .filter(v => v.name === `temp_${repoId}/${chartName}`)
      .map(v => ({
        version: v.version,
        appVersion: v.app_version,
        description: v.description
      }))
      .sort((a, b) => compareVersions(b.version, a.version));

    return {
      success: true,
      chart: {
        name: chartName,
        versions,
        latestVersion: versions[0]?.version
      }
    };
  } catch (error) {
    try {
      await runCommand(`helm repo remove temp_${repoId} 2>/dev/null || true`);
    } catch (e) {}
    
    return {
      success: false,
      message: `获取 Chart 详情失败: ${error.message}`
    };
  }
};

const pushChartToRegistry = async (chartPath, registry, repository, username, password) => {
  const jobId = uuidv4();
  
  const job = {
    id: jobId,
    chartPath,
    registry,
    repository,
    status: PUSH_STATUS.PENDING,
    createdAt: new Date().toISOString(),
    startedAt: null,
    completedAt: null,
    error: null,
    logs: []
  };

  pushJobs.set(jobId, job);

  (async () => {
    const currentJob = pushJobs.get(jobId);
    if (!currentJob) return;

    currentJob.status = PUSH_STATUS.RUNNING;
    currentJob.startedAt = new Date().toISOString();
    currentJob.logs.push(`[${new Date().toISOString()}] 开始推送 Chart...`);

    try {
      const registryUrl = registry || process.env.REGISTRY_URL || 'http://localhost:5000';
      const registryHost = registryUrl.replace(/^https?:\/\//, '');
      
      const loginCmd = username && password 
        ? `echo ${password} | helm registry login ${registryHost} --username ${username} --password-stdin`
        : '';

      if (loginCmd) {
        await runCommand(loginCmd);
        currentJob.logs.push(`[${new Date().toISOString()}] 已登录 Registry`);
      }

      const pushCmd = `helm push ${chartPath} oci://${registryHost}/${repository || 'charts'}`;
      currentJob.logs.push(`[${new Date().toISOString()}] 执行: ${pushCmd}`);
      
      await runCommand(pushCmd);
      
      currentJob.status = PUSH_STATUS.COMPLETED;
      currentJob.logs.push(`[${new Date().toISOString()}] Chart 推送成功`);
      currentJob.completedAt = new Date().toISOString();
    } catch (error) {
      currentJob.status = PUSH_STATUS.FAILED;
      currentJob.error = error.message;
      currentJob.logs.push(`[${new Date().toISOString()}] 错误: ${error.message}`);
      currentJob.completedAt = new Date().toISOString();
    }
  })();

  return jobId;
};

const getPushJob = (jobId) => {
  const job = pushJobs.get(jobId);
  if (!job) return null;
  return { ...job };
};

const listPushJobs = () => {
  return Array.from(pushJobs.values()).sort((a, b) => 
    new Date(b.createdAt) - new Date(a.createdAt)
  );
};

const listOCICharts = async (repository = 'charts') => {
  try {
    const registryUrl = process.env.REGISTRY_URL || 'http://localhost:5000';
    const registryHost = registryUrl.replace(/^https?:\/\//, '');

    let charts = [];
    try {
      const result = await runCommand(
        `helm search repo local_${repository} --output json 2>/dev/null || echo '[]'`
      );
      
      if (result.stdout.trim()) {
        const parsed = JSON.parse(result.stdout);
        charts = parsed.map(chart => ({
          name: chart.name,
          version: chart.version,
          appVersion: chart.app_version,
          description: chart.description
        }));
      }
    } catch (e) {
    }

    return {
      success: true,
      repository,
      charts
    };
  } catch (error) {
    return {
      success: false,
      message: `获取 OCI Chart 列表失败: ${error.message}`
    };
  }
};

const pullChart = async (repoId, chartName, version) => {
  const repo = helmRepositories.get(repoId);
  if (!repo) {
    return { success: false, message: 'Chart 仓库不存在' };
  }

  try {
    await runCommand(`helm repo add temp_${repoId} ${repo.url}`);
    
    let authArgs = '';
    if (repo.username && repo.password) {
      authArgs = `--username ${repo.username} --password ${repo.password}`;
    }
    
    await runCommand(`helm repo update ${authArgs} temp_${repoId}`);

    const versionArg = version ? `--version ${version}` : '';
    const pullCmd = `helm pull temp_${repoId}/${chartName} ${versionArg} --destination /tmp/charts --untar`;
    
    await runCommand(pullCmd);
    await runCommand(`helm repo remove temp_${repoId}`);

    return {
      success: true,
      message: `Chart ${chartName}${version ? ':' + version : ''} 已下载到 /tmp/charts`
    };
  } catch (error) {
    try {
      await runCommand(`helm repo remove temp_${repoId} 2>/dev/null || true`);
    } catch (e) {}
    
    return {
      success: false,
      message: `拉取 Chart 失败: ${error.message}`
    };
  }
};

const cleanupOldJobs = () => {
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000;

  for (const [jobId, job] of pushJobs) {
    if (job.completedAt) {
      const completedTime = new Date(job.completedAt).getTime();
      if (now - completedTime > maxAge) {
        pushJobs.delete(jobId);
      }
    }
  }
};

setInterval(cleanupOldJobs, 60 * 60 * 1000);

module.exports = {
  listRepositories,
  getRepository,
  addRepository,
  updateRepository,
  deleteRepository,
  listRepoCharts,
  getChartDetails,
  pushChartToRegistry,
  getPushJob,
  listPushJobs,
  listOCICharts,
  listLocalCharts,
  pullChart,
  PUSH_STATUS
};
