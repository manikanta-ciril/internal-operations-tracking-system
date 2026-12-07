module.exports = async function migrate(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS membership_agreements (
    id CHAR(36) PRIMARY KEY, office_id VARCHAR(32) NOT NULL,
    revision INT NOT NULL DEFAULT 0, payload JSON NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX agreement_office (office_id)
  ) ENGINE=InnoDB`);
  const [columns]=await pool.query("SHOW COLUMNS FROM membership_agreements LIKE 'previous_agreement_id'");
  if(!columns.length)await pool.query('ALTER TABLE membership_agreements ADD COLUMN previous_agreement_id CHAR(36) NULL UNIQUE');
};
