const express = require('express');
const authenticateToken = require('../middleware/auth');
const registryService = require('../services/registry');
const scannerService = require('../services/scanner');

const router = express.Router();

router.get('/health', authenticateToken, async (req, res) => {
  const result = await registryService.checkHealth();
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

router.get('/repositories', authenticateToken, async (req, res) => {
  const result = await registryService.getRepositories();
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

router.get('/repositories/:repository/tags', authenticateToken, async (req, res) => {
  const { repository } = req.params;
  const result = await registryService.getTags(repository);
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

router.get('/repositories/:repository/tags/:tag', authenticateToken, async (req, res) => {
  const { repository, tag } = req.params;
  const result = await registryService.getTagDetails(repository, tag);
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

router.delete('/repositories/:repository/tags/:tag', authenticateToken, async (req, res) => {
  const { repository, tag } = req.params;
  const result = await registryService.deleteTag(repository, tag);
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

router.post('/scans', authenticateToken, async (req, res) => {
  const { repository, tag } = req.body;

  if (!repository || !tag) {
    return res.status(400).json({
      success: false,
      message: '必须提供 repository 和 tag 参数'
    });
  }

  try {
    const scanId = await scannerService.createScanJob(repository, tag);
    res.json({
      success: true,
      scanId,
      message: '扫描任务已创建',
      status: scannerService.SCAN_STATUS.PENDING
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `创建扫描任务失败: ${error.message}`
    });
  }
});

router.get('/scans/:scanId', authenticateToken, async (req, res) => {
  const { scanId } = req.params;
  const job = scannerService.getScanJob(scanId);

  if (!job) {
    return res.status(404).json({
      success: false,
      message: '扫描任务不存在或已过期'
    });
  }

  res.json({
    success: true,
    data: job
  });
});

router.get('/repositories/:repository/tags/:tag/scan', authenticateToken, async (req, res) => {
  const { repository, tag } = req.params;

  try {
    const scanId = await scannerService.createScanJob(repository, tag);
    
    const pollForResult = async (maxAttempts = 60) => {
      for (let i = 0; i < maxAttempts; i++) {
        const job = scannerService.getScanJob(scanId);
        
        if (job.status === scannerService.SCAN_STATUS.COMPLETED) {
          return {
            success: true,
            ...job.result,
            scanId: job.id,
            scanStatus: job.status
          };
        }
        
        if (job.status === scannerService.SCAN_STATUS.FAILED) {
          return {
            success: false,
            message: `扫描失败: ${job.error}`,
            scanId: job.id,
            scanStatus: job.status
          };
        }
        
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
      const currentJob = scannerService.getScanJob(scanId);
      return {
        success: false,
        message: '扫描超时，请使用 /scans/:scanId API 轮询结果',
        scanId: scanId,
        scanStatus: currentJob?.status || 'unknown'
      };
    };

    const result = await pollForResult();
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(202).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `启动扫描失败: ${error.message}`
    });
  }
});

module.exports = router;
