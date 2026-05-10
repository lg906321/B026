const express = require('express');
const authenticateToken = require('../middleware/auth');
const proxyService = require('../services/proxy');

const router = express.Router();

router.get('/status', authenticateToken, async (req, res) => {
  const status = proxyService.getProxyStatus();
  res.json({
    success: true,
    data: status
  });
});

router.get('/configs', authenticateToken, async (req, res) => {
  const configs = proxyService.listProxyConfigs();
  res.json({
    success: true,
    data: configs
  });
});

router.get('/configs/presets', authenticateToken, async (req, res) => {
  const presets = proxyService.getPresetRegistries();
  res.json({
    success: true,
    data: presets
  });
});

router.post('/configs', authenticateToken, async (req, res) => {
  const { id, name, url, priority, enabled, username, password } = req.body;

  if (!name || !url) {
    return res.status(400).json({
      success: false,
      message: '必须提供 name 和 url 参数'
    });
  }

  try {
    const config = proxyService.addProxyConfig({
      id,
      name,
      url,
      priority,
      enabled,
      username,
      password
    });

    res.json({
      success: true,
      data: config,
      message: '代理缓存配置添加成功'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `添加代理缓存配置失败: ${error.message}`
    });
  }
});

router.put('/configs/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { name, url, priority, enabled, username, password } = req.body;

  try {
    const config = proxyService.updateProxyConfig(id, {
      name,
      url,
      priority,
      enabled,
      username,
      password
    });

    if (!config) {
      return res.status(404).json({
        success: false,
        message: '代理缓存配置不存在'
      });
    }

    res.json({
      success: true,
      data: config,
      message: '代理缓存配置更新成功'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `更新代理缓存配置失败: ${error.message}`
    });
  }
});

router.delete('/configs/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  const deleted = proxyService.deleteProxyConfig(id);

  if (!deleted) {
    return res.status(404).json({
      success: false,
      message: '代理缓存配置不存在'
    });
  }

  res.json({
    success: true,
    message: '代理缓存配置删除成功'
  });
});

router.post('/configs/:id/toggle', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { enabled } = req.body;

  const config = proxyService.toggleProxyConfig(id, enabled === true || enabled === 'true');

  if (!config) {
    return res.status(404).json({
      success: false,
      message: '代理缓存配置不存在'
    });
  }

  res.json({
    success: true,
    data: config,
    message: `代理缓存已${config.enabled ? '启用' : '禁用'}`
  });
});

router.post('/test-connection', authenticateToken, async (req, res) => {
  const { url, username, password } = req.body;

  if (!url) {
    return res.status(400).json({
      success: false,
      message: '必须提供 url 参数'
    });
  }

  try {
    const result = await proxyService.testProxyConnection(url, username, password);
    
    if (result.success) {
      res.json({
        success: true,
        message: '连接测试成功'
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `连接测试失败: ${error.message}`
    });
  }
});

router.get('/registry-config', authenticateToken, async (req, res) => {
  const config = proxyService.generateRegistryConfig();
  res.json({
    success: true,
    data: config
  });
});

module.exports = router;
