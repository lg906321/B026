require('dotenv').config();
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const registryRoutes = require('./routes/registry');
const replicationRoutes = require('./routes/replication');
const proxyRoutes = require('./routes/proxy');
const helmRoutes = require('./routes/helm');
const webhookRoutes = require('./routes/webhook');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/registry', registryRoutes);
app.use('/api/replication', replicationRoutes);
app.use('/api/proxy', proxyRoutes);
app.use('/api/helm', helmRoutes);
app.use('/api/webhook', webhookRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Registry API server running on port ${PORT}`);
  console.log(`Registry URL: ${process.env.REGISTRY_URL}`);
});
