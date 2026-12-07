module.exports = async function migrate(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS membership_agreements (
    id CHAR(36) PRIMARY KEY, office_id VARCHAR(32) NOT NULL,
    revision INT NOT NULL DEFAULT 0, payload JSON NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX agreement_office (office_id)
  ) ENGINE=InnoDB`);
};
