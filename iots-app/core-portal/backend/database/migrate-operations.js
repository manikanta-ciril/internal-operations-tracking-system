module.exports=async function migrate(pool){
 await pool.query(`CREATE TABLE IF NOT EXISTS crm_dbms_collections (
 lead_id VARCHAR(36) PRIMARY KEY,revision INT NOT NULL DEFAULT 0,payload JSON NOT NULL,
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
 ) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS operations_records (
    id CHAR(36) PRIMARY KEY, module_key VARCHAR(40) NOT NULL,
    owner_id INT NOT NULL, created_by INT NOT NULL, office_id VARCHAR(32) NULL,
    revision INT NOT NULL DEFAULT 0, payload JSON NOT NULL, dedupe_key CHAR(64) NULL UNIQUE,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    INDEX operations_owner(owner_id,module_key), INDEX operations_office(office_id,module_key)
  ) ENGINE=InnoDB`);
};
