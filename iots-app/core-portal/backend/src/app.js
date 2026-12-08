const express = require('express');
const app = express();
app.disable('x-powered-by');
const authJson = express.json({ limit: '8kb' });
const collectionJson = express.json({ limit: '3mb' });
app.use('/api/auth/crm/collections', collectionJson);
app.use('/api/auth/crm/membership-collections', collectionJson);
app.use('/api/auth/crm/dbms-collections',collectionJson);
app.use('/api/auth/crm/membership-agreements', collectionJson);
app.use('/api/auth/crm/lead-followups', express.json({limit:'32kb'}));
app.use('/api/auth/operations', express.json({limit:'14mb'}));
app.use('/api/auth/workspace/plans', express.json({ limit: '32kb' }));
const taskJson = express.json({ limit: '512kb' });
app.use((req, res, next) => (/^\/api\/auth\/tasks(?:\/|$)/.test(req.path) ? taskJson : authJson)(req, res, next));
app.get('/api/health/ready', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    await require('./database/connection').execute('SELECT 1');
    res.json({ ready: true });
  } catch { res.status(503).json({ ready: false }); }
});
app.use(require('./auth/routes'));
app.use((error, req, res, next) => {
  if (!error.status || error.status >= 500) console.error('API error:', error.code || error.message);
  if (error.type === 'entity.too.large') return res.status(413).json({ message: req.path.startsWith('/api/auth/operations') ? 'Document request is too large. Use one file up to 10 MB.' : req.path.startsWith('/api/auth/crm/membership-agreements') ? 'Agreement documents must be 2 MB or smaller.' : req.path.startsWith('/api/auth/workspace/plans') ? 'Plan details are too large. Shorten the description and retry.' : (/^\/api\/auth\/crm\/(?:collections|membership-collections)(?:\/|$)/.test(req.path)) ? 'Payment proof is too large. Use a PDF, PNG or JPEG up to 2 MB.' : req.path.startsWith('/api/auth/tasks') ? 'This work request is too large. Reduce the attachment or report size and retry.' : 'Photo is too large. Retake it and try again.' });
  if (error.status === 404) return res.status(404).json({ message: 'Photo file not found.' });
  const status = [400, 401, 403, 409, 429].includes(error.status) ? error.status : 503;
  res.status(status).json({ message: status !== 503 ? error.message : 'Server is unreachable' });
});
module.exports = app;
