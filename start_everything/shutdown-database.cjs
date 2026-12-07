const path = require('node:path');
const fs = require('node:fs');
const {createRequire} = require('node:module');
const repo = path.resolve(__dirname, '..');
const backend = path.join(repo, 'iots-app/core-portal/backend');
const fromBackend = createRequire(path.join(backend, 'package.json'));
const mysql = fromBackend('mysql2/promise');
const dotenv = fromBackend('dotenv');

async function shutdown(kind, checkOnly = false) {
  if (!['crm', 'iots'].includes(kind)) throw new Error('Choose crm or iots.');
  const envPath = kind === 'crm'
    ? path.resolve(repo, '../CRM/latest_code/local-runtime/.env')
    : path.join(backend, '.env');
  const settings = dotenv.parse(fs.readFileSync(envPath));
  const credentials = kind === 'crm'
    ? {user: process.env.CRM_SHUTDOWN_USER || settings.DB_USERNAME || 'root', password: process.env.CRM_SHUTDOWN_PASSWORD ?? settings.DB_PASSWORD ?? ''}
    // Same local administrator used by iots-app/scripts/dev.cjs. Overrides allow changed local credentials.
    : {user: process.env.IOTS_SHUTDOWN_USER || 'root', password: process.env.IOTS_SHUTDOWN_PASSWORD ?? 'IotsLocalRoot!2026'};
  const connection = await mysql.createConnection({host: '127.0.0.1', port: kind === 'crm' ? 3306 : 3307, ...credentials, connectTimeout: 3000});
  try {
    if (checkOnly) {
      const [grants] = await connection.query('SHOW GRANTS');
      const allowed = grants.some(row => Object.values(row).some(value => /GRANT (?:ALL PRIVILEGES|[^;]*\bSHUTDOWN\b[^;]*) ON \*\.\*/i.test(String(value))));
      if (!allowed) throw Object.assign(new Error('Shutdown permission required.'), {code: 'SHUTDOWN_PERMISSION_REQUIRED'});
      console.log(`${kind.toUpperCase()} database: shutdown credentials and permission verified; no shutdown requested.`);
      return;
    }
    await connection.query({sql: 'SHUTDOWN', timeout: 15000});
    console.log(`${kind.toUpperCase()} database accepted a clean shutdown request.`);
  } finally { connection.destroy(); }
}

if (require.main === module) shutdown(process.argv[2], process.argv[3] === '--check').catch(error => {
  console.error('Database shutdown failed (' + (error.code || 'configuration error') + '). Database was not force-killed.');
  console.error('Check the local database shutdown credentials and SHUTDOWN permission.');
  process.exitCode = 1;
});
module.exports = {shutdown};
