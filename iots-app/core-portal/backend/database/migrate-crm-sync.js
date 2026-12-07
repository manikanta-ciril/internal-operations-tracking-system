async function migrate(connection) {
 await connection.query(`CREATE TABLE IF NOT EXISTS crm_sync_state (
 source_key CHAR(64) PRIMARY KEY, generation CHAR(36), last_success DATETIME(3),
 started_at DATETIME(3), status VARCHAR(20) NOT NULL DEFAULT 'pending', message VARCHAR(250),
 loaded INT NOT NULL DEFAULT 0,total INT NOT NULL DEFAULT 0
 ) ENGINE=InnoDB`);
 await connection.query(`CREATE TABLE IF NOT EXISTS crm_synced_leads (
 source_key CHAR(64) NOT NULL,generation CHAR(36) NOT NULL,id VARCHAR(32) NOT NULL,
 created_date DATE,workflow_status VARCHAR(40),ready BOOLEAN NOT NULL,payload JSON NOT NULL,
 PRIMARY KEY(source_key,generation,id),INDEX crm_sync_filter(source_key,generation,created_date,ready)
 ) ENGINE=InnoDB`);
}
module.exports=migrate;
if(require.main===module){const pool=require("../src/database/connection");migrate(pool).then(()=>console.log("CRM sync tables ready.")).catch(e=>{console.error(e.code||e.message);process.exitCode=1;}).finally(()=>pool.end());}
