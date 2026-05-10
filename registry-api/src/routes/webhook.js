const express = require('express');
const authenticateToken = require('../middleware/auth');
const webhookService = require('../services/webhook');

const router = express.Router();

router.post('/endpoint', async (req, res) => {
  try {
    const body = req.body;
    
    if (!body || !Array.isArray(body.events)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid webhook payload'
      });
    }

    const eventIds = [];
    
    for (const event of body.events) {
      const eventId = await webhookService.processRegistryEvent(event);
      eventIds.push(eventId);
    }

    res.json({
      success: true,
      message: `Processed ${eventIds.length} event(s)`,
      eventIds
    });
  } catch (error) {
    console.error('Webhook endpoint error:', error);
    res.status(500).json({
      success: false,
      message: `Webhook processing failed: ${error.message}`
    });
  }
});

router.get('/subscriptions', authenticateToken, async (req, res) => {
  const subscriptions = webhookService.listSubscriptions();
  
  res.json({
    success: true,
    data: subscriptions
  });
});

router.get('/subscriptions/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const subscription = webhookService.getSubscription(id);

  if (!subscription) {
    return res.status(404).json({
      success: false,
      message: 'Webhook subscription not found'
    });
  }

  res.json({
    success: true,
    data: subscription
  });
});

router.post('/subscriptions', authenticateToken, async (req, res) => {
  const { name, url, eventTypes, pattern, secret, username, password, timeout, customHeaders } = req.body;

  if (!name || !url) {
    return res.status(400).json({
      success: false,
      message: 'name and url are required'
    });
  }

  try {
    const subscription = webhookService.addSubscription({
      name,
      url,
      eventTypes,
      pattern,
      secret,
      username,
      password,
      timeout,
      customHeaders
    });

    res.json({
      success: true,
      data: subscription,
      message: 'Webhook subscription created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `Failed to create subscription: ${error.message}`
    });
  }
});

router.put('/subscriptions/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  
  try {
    const subscription = webhookService.updateSubscription(id, req.body);
    
    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Webhook subscription not found'
      });
    }

    res.json({
      success: true,
      data: subscription,
      message: 'Webhook subscription updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `Failed to update subscription: ${error.message}`
    });
  }
});

router.delete('/subscriptions/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  
  const deleted = webhookService.deleteSubscription(id);
  
  if (!deleted) {
    return res.status(404).json({
      success: false,
      message: 'Webhook subscription not found'
    });
  }

  res.json({
    success: true,
    message: 'Webhook subscription deleted successfully'
  });
});

router.post('/subscriptions/:id/test', authenticateToken, async (req, res) => {
  const { id } = req.params;
  
  const result = await webhookService.testSubscription(id);
  
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

router.post('/subscriptions/:id/toggle', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { enabled } = req.body;
  
  const subscription = webhookService.updateSubscription(id, { enabled });
  
  if (!subscription) {
    return res.status(404).json({
      success: false,
      message: 'Webhook subscription not found'
    });
  }

  res.json({
    success: true,
    data: subscription
  });
});

router.get('/events', authenticateToken, async (req, res) => {
  const { eventType, repository, status, limit } = req.query;
  
  let events = webhookService.listEvents({ eventType, repository, status });
  
  if (limit) {
    events = events.slice(0, parseInt(limit));
  }

  res.json({
    success: true,
    data: events
  });
});

router.get('/events/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const event = webhookService.getEvent(id);

  if (!event) {
    return res.status(404).json({
      success: false,
      message: 'Webhook event not found'
    });
  }

  res.json({
    success: true,
    data: event
  });
});

router.get('/triggers', authenticateToken, async (req, res) => {
  const triggers = webhookService.listTriggers();
  
  res.json({
    success: true,
    data: triggers,
    eventTypes: webhookService.WEBHOOK_EVENT_TYPES,
    actionTypes: webhookService.TRIGGER_ACTION_TYPES
  });
});

router.get('/triggers/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const trigger = webhookService.getTrigger(id);

  if (!trigger) {
    return res.status(404).json({
      success: false,
      message: 'Trigger not found'
    });
  }

  res.json({
    success: true,
    data: trigger
  });
});

router.post('/triggers', authenticateToken, async (req, res) => {
  const { name, description, eventType, action, pattern, config, enabled } = req.body;

  if (!name || !eventType || !action) {
    return res.status(400).json({
      success: false,
      message: 'name, eventType, and action are required'
    });
  }

  try {
    const trigger = webhookService.addTrigger({
      name,
      description,
      eventType,
      action,
      pattern,
      config,
      enabled
    });

    res.json({
      success: true,
      data: trigger,
      message: 'Trigger created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `Failed to create trigger: ${error.message}`
    });
  }
});

router.put('/triggers/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  
  try {
    const trigger = webhookService.updateTrigger(id, req.body);
    
    if (!trigger) {
      return res.status(404).json({
        success: false,
        message: 'Trigger not found'
      });
    }

    res.json({
      success: true,
      data: trigger,
      message: 'Trigger updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `Failed to update trigger: ${error.message}`
    });
  }
});

router.post('/triggers/:id/toggle', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { enabled } = req.body;
  
  const trigger = webhookService.updateTrigger(id, { enabled });
  
  if (!trigger) {
    return res.status(404).json({
      success: false,
      message: 'Trigger not found'
    });
  }

  res.json({
    success: true,
    data: trigger
  });
});

router.delete('/triggers/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  
  const deleted = webhookService.deleteTrigger(id);
  
  if (!deleted) {
    return res.status(404).json({
      success: false,
      message: 'Trigger not found'
    });
  }

  res.json({
    success: true,
    message: 'Trigger deleted successfully'
  });
});

router.post('/trigger', authenticateToken, async (req, res) => {
  const { eventType, repository, tag } = req.body;

  if (!eventType || !repository || !tag) {
    return res.status(400).json({
      success: false,
      message: 'eventType, repository, and tag are required'
    });
  }

  try {
    const eventId = await webhookService.triggerManualEvent(eventType, repository, tag);

    res.json({
      success: true,
      eventId,
      message: 'Manual event triggered successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `Failed to trigger event: ${error.message}`
    });
  }
});

router.get('/config', authenticateToken, async (req, res) => {
  const registryUrl = process.env.REGISTRY_URL || 'http://localhost:5000';
  const apiUrl = `${req.protocol}://${req.get('host')}/api/webhook/endpoint`;

  res.json({
    success: true,
    registryEvents: {
      endpoint: apiUrl,
      supportedEvents: webhookService.WEBHOOK_EVENT_TYPES,
      registryConfig: {
        notifications: {
          endpoints: [{
            name: 'registry-manager',
            disabled: false,
            url: apiUrl,
            headers: {
              'Content-Type': ['application/json']
            },
            timeout: '1s',
            threshold: 5,
            backoff: '1s',
            ignoredmediatypes: [],
            ignore: {
              mediatypes: [
                'application/octet-stream'
              ],
              actions: []
            },
            include: {
              mediatypes: [
                'application/vnd.docker.distribution.manifest.v2+json',
                'application/vnd.docker.distribution.manifest.list.v2+json'
              ],
              actions: ['push', 'pull', 'delete', 'mount']
            }
          }]
        }
      }
    }
  });
});

module.exports = router;
