async function migrateCollections(connection) {
  await require("./migrate-crm-sync")(connection);
  await require("./migrate-member-offices")(connection);
  await connection.query(`CREATE TABLE IF NOT EXISTS crm_lead_grants (
    id CHAR(36) PRIMARY KEY,employee_id VARCHAR(64) NOT NULL,
    scope_type VARCHAR(10) NOT NULL,scope_value VARCHAR(32) NOT NULL,
    granted_by VARCHAR(64) NOT NULL,reason VARCHAR(2000) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    revoked_at DATETIME(3) NULL,revoked_by VARCHAR(64) NULL,revoke_reason VARCHAR(2000) NULL,
    INDEX grant_access(employee_id,revoked_at,scope_type,scope_value)
  ) ENGINE=InnoDB`);
  await connection.query(`CREATE TABLE IF NOT EXISTS crm_collections (
    lead_id VARCHAR(32) PRIMARY KEY,
    revision INT NOT NULL DEFAULT 0,
    payload JSON NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB`);
  await connection.query(`CREATE TABLE IF NOT EXISTS crm_membership_collections (
    lead_id VARCHAR(32) PRIMARY KEY, revision INT NOT NULL DEFAULT 0, payload JSON NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB`);
}
module.exports = migrateCollections;
if (require.main === module) {
  const pool = require("../src/database/connection");
  migrateCollections(pool).then(() => console.log("CRM collections table ready."))
    .catch(error => { console.error(error.code || error.message); process.exitCode = 1; })
    .finally(() => pool.end());
}
