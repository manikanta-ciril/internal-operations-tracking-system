module.exports=async function migrate(pool){
  await pool.query(`CREATE TABLE IF NOT EXISTS crm_lead_followups (
    lead_id VARCHAR(32) PRIMARY KEY, revision INT NOT NULL DEFAULT 0,
    payload JSON NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB`);
};
