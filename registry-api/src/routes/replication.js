const express = require('express');
const authenticateToken = require('../middleware/auth');
const replicatorService = require('../services/replicator');

const router = express.Router();

router.get('/jobs', authenticateToken, async (req, res) => {
  const jobs = replicatorService.listReplicationJobs();
  res.json({
    success: true,
    data: jobs
  });
});

router.get('/jobs/:jobId', authenticateToken, async (req, res) => {
  const { jobId } = req.params;
  const job = replicatorService.getReplicationJob(jobId);

  if (!job) {
    return res.status(404).json({
      success: false,
      message: '复制任务不存在或已过期'
    });
  }

  res.json({
    success: true,
    data: job
  });
});

router.post('/jobs', authenticateToken, async (req, res) => {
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
    copyAllTags
  } = req.body;

  if (!sourceRepository) {
    return res.status(400).json({
      success: false,
      message: '必须提供 sourceRepository 参数'
    });
  }

  if (!copyAllTags && !sourceTag) {
    return res.status(400).json({
      success: false,
      message: '必须提供 sourceTag 参数，或设置 copyAllTags 为 true'
    });
  }

  try {
    const jobId = await replicatorService.createReplicationJob({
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
      copyAllTags: copyAllTags === true || copyAllTags === 'true'
    });

    res.json({
      success: true,
      jobId,
      message: '复制任务已创建',
      status: replicatorService.REPLICATION_STATUS.PENDING
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `创建复制任务失败: ${error.message}`
    });
  }
});

router.get('/remote-registries', authenticateToken, async (req, res) => {
  const registries = replicatorService.listRemoteRegistries();
  res.json({
    success: true,
    data: registries
  });
});

router.post('/remote-registries', authenticateToken, async (req, res) => {
  const { name, url, username, password } = req.body;

  if (!name || !url) {
    return res.status(400).json({
      success: false,
      message: '必须提供 name 和 url 参数'
    });
  }

  try {
    const registry = replicatorService.addRemoteRegistry({
      name,
      url,
      username,
      password
    });

    res.json({
      success: true,
      data: registry,
      message: '远程 Registry 添加成功'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `添加远程 Registry 失败: ${error.message}`
    });
  }
});

router.put('/remote-registries/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { name, url, username, password } = req.body;

  try {
    const registry = replicatorService.updateRemoteRegistry(id, {
      name,
      url,
      username,
      password
    });

    if (!registry) {
      return res.status(404).json({
        success: false,
        message: '远程 Registry 不存在'
      });
    }

    res.json({
      success: true,
      data: registry,
      message: '远程 Registry 更新成功'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `更新远程 Registry 失败: ${error.message}`
    });
  }
});

router.delete('/remote-registries/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  const deleted = replicatorService.deleteRemoteRegistry(id);

  if (!deleted) {
    return res.status(404).json({
      success: false,
      message: '远程 Registry 不存在'
    });
  }

  res.json({
    success: true,
    message: '远程 Registry 删除成功'
  });
});

module.exports = router;
