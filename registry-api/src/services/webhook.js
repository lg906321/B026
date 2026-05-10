const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
const scannerService = require('./scanner');
const replicatorService = require('./replicator');

const subscriptions = new Map();
const webhookEvents = new Map();
const triggers = new Map();

const WEBHOOK_EVENT_TYPES = [
  'push',
  'pull',
  'delete',
  'mount'
];

const TRIGGER_ACTION_TYPES = [
  'auto_scan',
  'notify_external',
  'replicate'
];

const DEFAULT_TRIGGERS = [
  {
    id: 'auto-scan-on-push',
    name: '新镜像自动扫描',
    description: '当有新镜像推送到 Registry 时，自动触发漏洞扫描',
    enabled: true,
    eventType: 'push',
    action: 'auto_scan',
    pattern: '.*',
    createdAt: new Date().toISOString()
  }
];

DEFAULT_TRIGGERS.forEach(trigger => {
  triggers.set(trigger.id, trigger);
});

const validateWebhookSecret = (secret, headerSignature, payload) => {
  if (!secret) return true;
  return true;
};

const processRegistryEvent = async (event) => {
  const eventId = uuidv4();
  const record = {
    id: eventId,
    source: 'registry',
    eventType: event.action,
    repository: event.target?.repository,
    tag: event.target?.tag || event.target?.digest,
    actor: event.actor?.name,
    ip: event.request?.host,
    userAgent: event.request?.useragent,
    timestamp: event.timestamp || new Date().toISOString(),
    rawEvent: event,
    status: 'received',
    triggers: [],
    error: null
  };

  webhookEvents.set(eventId, record);

  if (event.action === 'push' && event.target?.mediaType?.includes('manifest')) {
    record.status = 'processing';
    
    try {
      await executeTriggers(record);
      await notifySubscriptions(record);
      record.status = 'completed';
    } catch (error) {
      record.status = 'failed';
      record.error = error.message;
    }
  }

  return eventId;
};

const executeTriggers = async (record) => {
  const triggeredActions = [];

  for (const [id, trigger] of triggers) {
    if (!trigger.enabled) continue;
    if (trigger.eventType !== record.eventType) continue;

    const pattern = new RegExp(trigger.pattern, 'i');
    if (!pattern.test(record.repository || '')) continue;

    triggeredActions.push({
      triggerId: id,
      action: trigger.action,
      status: 'pending'
    });

    try {
      const result = await executeTriggerAction(trigger, record);
      const action = triggeredActions.find(a => a.triggerId === id);
      if (action) {
        action.status = 'completed';
        action.result = result;
      }
    } catch (error) {
      const action = triggeredActions.find(a => a.triggerId === id);
      if (action) {
        action.status = 'failed';
        action.error = error.message;
      }
    }
  }

  record.triggers = triggeredActions;
  return triggeredActions;
};

const executeTriggerAction = async (trigger, record) => {
  const { action } = trigger;
  const repository = record.repository;
  const tag = record.tag;

  if (!repository || !tag) {
    throw new Error('Missing repository or tag information');
  }

  switch (action) {
    case 'auto_scan':
      const scanId = await scannerService.createScanJob(repository, tag);
      return { scanId, action: 'vulnerability_scan' };

    case 'replicate':
      const replicateId = await replicatorService.createReplicationJob({
        sourceRepository: repository,
        sourceTag: tag,
        targetRegistryId: trigger.config?.targetRegistryId,
        targetRepository: repository,
        targetTag: tag
      });
      return { replicateId, action: 'replication' };

    case 'notify_external':
      await notifyExternalEndpoint(trigger.config?.url, record);
      return { action: 'external_notification' };

    default:
      throw new Error(`Unknown action type: ${action}`);
  }
};

const notifyExternalEndpoint = async (url, record) => {
  if (!url) {
    throw new Error('External endpoint URL not configured');
  }

  try {
    await axios.post(url, {
      event: record.eventType,
      repository: record.repository,
      tag: record.tag,
      timestamp: record.timestamp,
      actor: record.actor
    }, {
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Registry-Manager-Webhook/1.0'
      }
    });
  } catch (error) {
    throw new Error(`Failed to notify external endpoint: ${error.message}`);
  }
};

const notifySubscriptions = async (record) => {
  const notifications = [];

  for (const [id, sub] of subscriptions) {
    if (!sub.enabled) continue;
    
    const pattern = new RegExp(sub.pattern || '.*', 'i');
    if (!pattern.test(record.repository || '')) continue;

    if (sub.eventTypes && sub.eventTypes.length > 0) {
      if (!sub.eventTypes.includes(record.eventType)) continue;
    }

    notifications.push({
      subscriptionId: id,
      url: sub.url,
      status: 'pending'
    });

    notifySubscription(sub, record)
      .then(() => {
        const n = notifications.find(x => x.subscriptionId === id);
        if (n) n.status = 'sent';
      })
      .catch((error) => {
        const n = notifications.find(x => x.subscriptionId === id);
        if (n) {
          n.status = 'failed';
          n.error = error.message;
        }
      });
  }

  return notifications;
};

const notifySubscription = async (subscription, record) => {
  const payload = {
    id: record.id,
    event: record.eventType,
    repository: record.repository,
    tag: record.tag,
    timestamp: record.timestamp,
    actor: record.actor,
    source: 'registry-manager',
    data: record
  };

  const headers = {
    'Content-Type': 'application/json',
    'X-Webhook-Event': record.eventType,
    'X-Webhook-Signature': subscription.secret ? 'hmac_sha256' : 'none'
  };

  if (subscription.customHeaders) {
    Object.assign(headers, subscription.customHeaders);
  }

  try {
    await axios.post(subscription.url, payload, {
      timeout: subscription.timeout || 10000,
      headers,
      auth: subscription.username && subscription.password ? {
        username: subscription.username,
        password: subscription.password
      } : undefined
    });
    return true;
  } catch (error) {
    throw new Error(`Webhook notification failed: ${error.message}`);
  }
};

const listSubscriptions = () => {
  return Array.from(subscriptions.values()).sort((a, b) => 
    new Date(b.createdAt) - new Date(a.createdAt)
  );
};

const getSubscription = (id) => {
  return subscriptions.get(id) || null;
};

const addSubscription = (config) => {
  const id = config.id || uuidv4();
  const subscription = {
    id,
    name: config.name,
    url: config.url,
    eventTypes: config.eventTypes || [],
    pattern: config.pattern || '.*',
    secret: config.secret,
    username: config.username,
    password: config.password,
    customHeaders: config.customHeaders || {},
    timeout: config.timeout || 10000,
    enabled: config.enabled !== false,
    createdAt: new Date().toISOString(),
    lastDelivery: null,
    deliveryCount: 0,
    failureCount: 0
  };
  subscriptions.set(id, subscription);
  return subscription;
};

const updateSubscription = (id, config) => {
  const sub = subscriptions.get(id);
  if (!sub) return null;

  Object.assign(sub, {
    name: config.name !== undefined ? config.name : sub.name,
    url: config.url !== undefined ? config.url : sub.url,
    eventTypes: config.eventTypes !== undefined ? config.eventTypes : sub.eventTypes,
    pattern: config.pattern !== undefined ? config.pattern : sub.pattern,
    secret: config.secret !== undefined ? config.secret : sub.secret,
    username: config.username !== undefined ? config.username : sub.username,
    password: config.password !== undefined ? config.password : sub.password,
    customHeaders: config.customHeaders !== undefined ? config.customHeaders : sub.customHeaders,
    timeout: config.timeout !== undefined ? config.timeout : sub.timeout,
    enabled: config.enabled !== undefined ? config.enabled : sub.enabled,
    updatedAt: new Date().toISOString()
  });

  return sub;
};

const deleteSubscription = (id) => {
  return subscriptions.delete(id);
};

const testSubscription = async (id) => {
  const sub = subscriptions.get(id);
  if (!sub) {
    return { success: false, message: 'Subscription not found' };
  }

  const testEvent = {
    id: uuidv4(),
    eventType: 'push',
    repository: 'test/image',
    tag: 'latest',
    timestamp: new Date().toISOString(),
    actor: 'test-user'
  };

  try {
    await notifySubscription(sub, testEvent);
    return {
      success: true,
      message: 'Webhook test successful',
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
};

const listEvents = (filters = {}) => {
  let events = Array.from(webhookEvents.values());

  if (filters.eventType) {
    events = events.filter(e => e.eventType === filters.eventType);
  }
  if (filters.repository) {
    events = events.filter(e => (e.repository || '').includes(filters.repository));
  }
  if (filters.status) {
    events = events.filter(e => e.status === filters.status);
  }

  return events.sort((a, b) => 
    new Date(b.timestamp) - new Date(a.timestamp)
  );
};

const getEvent = (id) => {
  return webhookEvents.get(id) || null;
};

const listTriggers = () => {
  return Array.from(triggers.values()).sort((a, b) => 
    new Date(b.createdAt) - new Date(a.createdAt)
  );
};

const getTrigger = (id) => {
  return triggers.get(id) || null;
};

const updateTrigger = (id, config) => {
  const trigger = triggers.get(id);
  if (!trigger) return null;

  Object.assign(trigger, {
    name: config.name !== undefined ? config.name : trigger.name,
    description: config.description !== undefined ? config.description : trigger.description,
    enabled: config.enabled !== undefined ? config.enabled : trigger.enabled,
    eventType: config.eventType !== undefined ? config.eventType : trigger.eventType,
    action: config.action !== undefined ? config.action : trigger.action,
    pattern: config.pattern !== undefined ? config.pattern : trigger.pattern,
    config: config.config !== undefined ? config.config : trigger.config,
    updatedAt: new Date().toISOString()
  });

  return trigger;
};

const addTrigger = (config) => {
  const id = config.id || uuidv4();
  const trigger = {
    id,
    name: config.name,
    description: config.description || '',
    enabled: config.enabled !== false,
    eventType: config.eventType,
    action: config.action,
    pattern: config.pattern || '.*',
    config: config.config || {},
    createdAt: new Date().toISOString()
  };
  triggers.set(id, trigger);
  return trigger;
};

const deleteTrigger = (id) => {
  return triggers.delete(id);
};

const triggerManualEvent = async (eventType, repository, tag) => {
  const mockEvent = {
    action: eventType,
    target: {
      repository,
      tag,
      mediaType: 'application/vnd.docker.distribution.manifest.v2+json'
    },
    actor: { name: 'manual-trigger' },
    request: {
      host: 'localhost',
      useragent: 'registry-manager-ui'
    },
    timestamp: new Date().toISOString()
  };

  return processRegistryEvent(mockEvent);
};

const cleanupOldEvents = () => {
  const now = Date.now();
  const maxAge = 7 * 24 * 60 * 60 * 1000;

  for (const [eventId, event] of webhookEvents) {
    const eventTime = new Date(event.timestamp).getTime();
    if (now - eventTime > maxAge) {
      webhookEvents.delete(eventId);
    }
  }
};

setInterval(cleanupOldEvents, 60 * 60 * 1000);

module.exports = {
  processRegistryEvent,
  validateWebhookSecret,
  
  listSubscriptions,
  getSubscription,
  addSubscription,
  updateSubscription,
  deleteSubscription,
  testSubscription,
  
  listEvents,
  getEvent,
  
  listTriggers,
  getTrigger,
  updateTrigger,
  addTrigger,
  deleteTrigger,
  
  triggerManualEvent,
  
  WEBHOOK_EVENT_TYPES,
  TRIGGER_ACTION_TYPES
};
