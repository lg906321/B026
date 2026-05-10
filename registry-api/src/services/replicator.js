const { exec } = require('child_process');
const { v4: uuidv4 } = require('uuid');

const replicationJobs = new Map();
const remoteRegistries = new Map();

const REPLICATION_STATUS = {
  PENDING: 'pending',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed'
};

const getLocalRegistryUrl = () => {
  const registryUrl = process.env.REGISTRY_URL || 'http://localhost:5000';
  const url = new URL(registryUrl);
  return `${url.hostname}:${url.port || (url.protocol === 'https:' ? 443 : 80)}`;
};

const runSkopeoCopy = async (sourceRef, destRef, sourceAuth, destAuth) => {
  return new Promise((resolve, reject) => {
    let command = 'skopeo copy --all --remove-signatures';

    if (sourceAuth && sourceAuth.username && sourceAuth.password) {
      command += ` --src-username ${sourceAuth.username} --src-password ${sourceAuth.password}`;
    }

    if (destAuth && destAuth.username && destAuth.password) {
      command += ` --dest-username ${destAuth.username} --dest-password ${destAuth.password}`;
    }

    command += ` ${sourceRef} ${destRef}`;

    const options = { 
      timeout: 600000,
      maxBuffer: 100 * 1024 * 1024
    };

    exec(command, options, (error, stdout, stderr) => {
      if (error) {
        console.error('Skopeo copy error:', stderr || error.message);
        reject(new Error(stderr || error.message));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
};

const runSkopeoSync = async (sourceRepo, destRegistry, sourceAuth, destAuth) => {
  return new Promise((resolve, reject) => {
    const sourceRef = `docker://${sourceRepo}`;
    const destRef = `docker://${destRegistry}/${sourceRepo.split('/').slice(1).join('/')}`;

    runSkopeoCopy(sourceRef, destRef, sourceAuth, destAuth)
      .then(resolve)
      .catch(reject);
  });
};

const createReplicationJob = async (options) => {
  const {
    sourceRepository,
    sourceTag,
    sourceRegistry,
    sourceUsername,
    sourcePassword,
    destRepository,
    destTag,
    destRegistry,
    destUsername,
    destPassword,
    copyAllTags = false
  } = options;

  const jobId = uuidv4();

  const sourceRegistryUrl = sourceRegistry || getLocalRegistryUrl();
  const destRegistryUrl = destRegistry || getLocalRegistryUrl();

  const job = {
    id: jobId,
    status: REPLICATION_STATUS.PENDING,
    sourceRepository,
    sourceTag,
    sourceRegistry: sourceRegistryUrl,
    destRepository: destRepository || sourceRepository,
    destTag: destTag || sourceTag,
    destRegistry: destRegistryUrl,
    copyAllTags,
    createdAt: new Date().toISOString(),
    startedAt: null,
    completedAt: null,
    error: null,
    progress: 0,
    logs: []
  };

  replicationJobs.set(jobId, job);

  (async () => {
    const currentJob = replicationJobs.get(jobId);
    if (!currentJob) return;

    currentJob.status = REPLICATION_STATUS.RUNNING;
    currentJob.startedAt = new Date().toISOString();
    currentJob.logs.push(`[${new Date().toISOString()}] 开始复制...`);

    try {
      const sourceAuth = {
        username: sourceUsername,
        password: sourcePassword
      };

      const destAuth = {
        username: destUsername,
        password: destPassword
      };

      const localRegistry = getLocalRegistryUrl();

      if (copyAllTags) {
        const registryService = require('./registry');
        const tagsResult = await registryService.getTags(sourceRepository);
        
        if (!tagsResult.success) {
          throw new Error('无法获取标签列表');
        }

        const tags = tagsResult.tags || [];
        const totalTags = tags.length;
        let completedTags = 0;

        currentJob.logs.push(`[${new Date().toISOString()}] 发现 ${totalTags} 个标签需要复制`);

        for (const tag of tags) {
          try {
            const sourceRef = `docker://${sourceRegistryUrl}/${sourceRepository}:${tag}`;
            const destRepo = destRepository || sourceRepository;
            const destRef = `docker://${destRegistryUrl}/${destRepo}:${tag}`;

            currentJob.logs.push(`[${new Date().toISOString()}] 正在复制 ${sourceRepository}:${tag}...`);
            
            await runSkopeoCopy(sourceRef, destRef, sourceAuth, destAuth);
            
            completedTags++;
            currentJob.progress = Math.round((completedTags / totalTags) * 100);
            currentJob.logs.push(`[${new Date().toISOString()}] 完成 ${sourceRepository}:${tag} (${completedTags}/${totalTags})`);
          } catch (tagError) {
            currentJob.logs.push(`[${new Date().toISOString()}] 警告: ${sourceRepository}:${tag} 复制失败 - ${tagError.message}`);
          }
        }
      } else {
        const sourceRef = `docker://${sourceRegistryUrl}/${sourceRepository}:${sourceTag}`;
        const destRef = `docker://${destRegistryUrl}/${destRepository || sourceRepository}:${destTag || sourceTag}`;

        currentJob.logs.push(`[${new Date().toISOString()}] 源: ${sourceRef}`);
        currentJob.logs.push(`[${new Date().toISOString()}] 目标: ${destRef}`);

        await runSkopeoCopy(sourceRef, destRef, sourceAuth, destAuth);
        currentJob.progress = 100;
        currentJob.logs.push(`[${new Date().toISOString()}] 复制完成`);
      }

      currentJob.status = REPLICATION_STATUS.COMPLETED;
      currentJob.completedAt = new Date().toISOString();
    } catch (error) {
      currentJob.status = REPLICATION_STATUS.FAILED;
      currentJob.error = error.message;
      currentJob.logs.push(`[${new Date().toISOString()}] 错误: ${error.message}`);
      currentJob.completedAt = new Date().toISOString();
    }
  })();

  return jobId;
};

const getReplicationJob = (jobId) => {
  const job = replicationJobs.get(jobId);
  if (!job) return null;
  return { ...job };
};

const listReplicationJobs = () => {
  return Array.from(replicationJobs.values()).sort((a, b) => 
    new Date(b.createdAt) - new Date(a.createdAt)
  );
};

const addRemoteRegistry = (config) => {
  const id = uuidv4();
  const registry = {
    id,
    name: config.name,
    url: config.url,
    username: config.username,
    password: config.password,
    isDefault: false,
    createdAt: new Date().toISOString()
  };
  remoteRegistries.set(id, registry);
  return registry;
};

const updateRemoteRegistry = (id, config) => {
  const registry = remoteRegistries.get(id);
  if (!registry) return null;
  
  Object.assign(registry, {
    name: config.name || registry.name,
    url: config.url || registry.url,
    username: config.username !== undefined ? config.username : registry.username,
    password: config.password !== undefined ? config.password : registry.password,
    updatedAt: new Date().toISOString()
  });
  
  return registry;
};

const deleteRemoteRegistry = (id) => {
  return remoteRegistries.delete(id);
};

const listRemoteRegistries = () => {
  return Array.from(remoteRegistries.values()).map(r => ({
    id: r.id,
    name: r.name,
    url: r.url,
    username: r.username,
    isDefault: r.isDefault,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt
  }));
};

const getRemoteRegistry = (id) => {
  const registry = remoteRegistries.get(id);
  if (!registry) return null;
  return {
    id: registry.id,
    name: registry.name,
    url: registry.url,
    username: registry.username,
    isDefault: registry.isDefault,
    createdAt: registry.createdAt
  };
};

const cleanupOldJobs = () => {
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000;

  for (const [jobId, job] of replicationJobs) {
    if (job.completedAt) {
      const completedTime = new Date(job.completedAt).getTime();
      if (now - completedTime > maxAge) {
        replicationJobs.delete(jobId);
      }
    }
  }
};

setInterval(cleanupOldJobs, 60 * 60 * 1000);

module.exports = {
  createReplicationJob,
  getReplicationJob,
  listReplicationJobs,
  addRemoteRegistry,
  updateRemoteRegistry,
  deleteRemoteRegistry,
  listRemoteRegistries,
  getRemoteRegistry,
  REPLICATION_STATUS
};
