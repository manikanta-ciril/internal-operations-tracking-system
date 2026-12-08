const app = require('./app');
const server = app.listen(Number(process.env.PORT || 3001), '127.0.0.1', () => console.log('IOTS API: http://127.0.0.1:' + (process.env.PORT || 3001)));
const io = require('./messaging/socket')(server, app, require('./database/connection'));
require("../database/migrate-collections")(require("./database/connection"))
 .then(()=>require("../database/migrate-work-inbox")(require("./database/connection")))
 .then(()=>require("../database/migrate-agreements")(require("./database/connection")))
 .then(()=>require("../database/migrate-lead-followups")(require("./database/connection")))
 .then(()=>require("../database/migrate-operations")(require("./database/connection")))
 .then(()=>require("../database/migrate-plans")(require("./database/connection")))
 .then(()=>require("../database/migrate-leaves")(require("./database/connection")))
 .then(()=>require("./crm/sync").startSync(require("./database/connection")))
 .catch(error=>console.error("CRM sync setup:",error.code||error.message));
module.exports = { app, server, io };
