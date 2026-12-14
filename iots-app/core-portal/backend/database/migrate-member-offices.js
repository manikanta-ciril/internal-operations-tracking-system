module.exports=async function migrateMemberOffices(pool){
 await pool.query(`CREATE TABLE IF NOT EXISTS member_offices (
  id VARCHAR(32) PRIMARY KEY, name VARCHAR(500) NOT NULL, zone VARCHAR(100) NOT NULL,
  location VARCHAR(200) NOT NULL, contacts JSON NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE,
  source_name VARCHAR(255) NOT NULL, imported_at DATETIME(3) NOT NULL,
  INDEX office_region(active,zone,location)
 ) ENGINE=InnoDB`);
 await pool.query(`CREATE TABLE IF NOT EXISTS crm_member_welcome (
  office_id VARCHAR(32) PRIMARY KEY, revision INT NOT NULL DEFAULT 0, payload JSON NOT NULL
 ) ENGINE=InnoDB`);
 await pool.query(`CREATE TABLE IF NOT EXISTS membership_followups (
  cycle_id VARCHAR(32) PRIMARY KEY, revision INT NOT NULL DEFAULT 0, payload JSON NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
 ) ENGINE=InnoDB`);
};
