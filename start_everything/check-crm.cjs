const path = require('node:path');
const {createRequire} = require('node:module');

const backend = path.resolve(__dirname, '../iots-app/core-portal/backend');
const fromBackend = createRequire(path.join(backend, 'package.json'));
fromBackend('dotenv').config({path: path.join(backend, '.env'), quiet: true});
const {requestCrm} = fromBackend('./src/crm/client.js');

requestCrm('leads', {page: '1', per_page: '1'})
  .then(() => console.log('CIRIL CRM integration API: authenticated read succeeded.'))
  .catch(error => {
    console.error('CIRIL CRM integration API: ' + error.message);
    console.error('Check the latest CRM runtime and the IOTS backend connection settings.');
    process.exitCode = 1;
  });
