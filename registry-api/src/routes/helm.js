const express = require('express');
const authenticateToken = require('../middleware/auth');
const helmService = require('../services/helm');

const router = express.Router();

router.get('/repositories', authenticateToken, async (req, res) => {
  const repositories = helmService.listRepositories();
  res.json({
    success: true,
    data: repositories
  });
});

router.get('/repositories/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const repo = helmService.getRepository(id);

  if (!repo) {
    return res.status(404).json({
      success: false,
      message: 'Chart 仓库不存在'
    });
  }

  res.json({
    success: true,
    data: repo
  });
});

router.post('/repositories', authenticateToken, async (req, res) => {
  const { name, url, type, username, password } = req.body;

  if (!name || !url) {
    return res.status(400).json({
      success: false,
      message: '必须提供 name 和 url 参数'
    });
  }

  try {
    const repo = helmService.addRepository({
      name,
      url,
      type,
      username,
      password
    });

    res.json({
      success: true,
      data: repo,
      message: 'Chart 仓库添加成功'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `添加 Chart 仓库失败: ${error.message}`
    });
  }
});

router.put('/repositories/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { name, url, type, username, password } = req.body;

  try {
    const repo = helmService.updateRepository(id, {
      name,
      url,
      type,
      username,
      password
    });

    if (!repo) {
      return res.status(404).json({
        success: false,
        message: 'Chart 仓库不存在'
      });
    }

    res.json({
      success: true,
      data: repo,
      message: 'Chart 仓库更新成功'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `更新 Chart 仓库失败: ${error.message}`
    });
  }
});

router.delete('/repositories/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  const deleted = helmService.deleteRepository(id);

  if (!deleted) {
    return res.status(404).json({
      success: false,
      message: 'Chart 仓库不存在'
    });
  }

  res.json({
    success: true,
    message: 'Chart 仓库删除成功'
  });
});

router.get('/repositories/:id/charts', authenticateToken, async (req, res) => {
  const { id } = req.params;
  
  const result = await helmService.listRepoCharts(id);
  
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

router.get('/repositories/:id/charts/:chartName', authenticateToken, async (req, res) => {
  const { id, chartName } = req.params;
  
  const result = await helmService.getChartDetails(id, chartName);
  
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

router.post('/repositories/:id/charts/:chartName/pull', authenticateToken, async (req, res) => {
  const { id, chartName } = req.params;
  const { version } = req.body;
  
  const result = await helmService.pullChart(id, chartName, version);
  
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

router.get('/local/charts', authenticateToken, async (req, res) => {
  const { repository } = req.query;
  const result = await helmService.listOCICharts(repository);
  
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

router.post('/push', authenticateToken, async (req, res) => {
  const { chartPath, registry, repository, username, password } = req.body;

  if (!chartPath) {
    return res.status(400).json({
      success: false,
      message: '必须提供 chartPath 参数'
    });
  }

  try {
    const jobId = await helmService.pushChartToRegistry(
      chartPath,
      registry,
      repository,
      username,
      password
    );

    res.json({
      success: true,
      jobId,
      message: '推送任务已创建',
      status: helmService.PUSH_STATUS.PENDING
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `创建推送任务失败: ${error.message}`
    });
  }
});

router.get('/push/jobs', authenticateToken, async (req, res) => {
  const jobs = helmService.listPushJobs();
  res.json({
    success: true,
    data: jobs
  });
});

router.get('/push/jobs/:jobId', authenticateToken, async (req, res) => {
  const { jobId } = req.params;
  const job = helmService.getPushJob(jobId);

  if (!job) {
    return res.status(404).json({
      success: false,
      message: '推送任务不存在或已过期'
    });
  }

  res.json({
    success: true,
    data: job
  });
});

module.exports = router;
