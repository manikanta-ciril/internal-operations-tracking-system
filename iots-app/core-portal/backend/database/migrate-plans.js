async function migratePlans(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS employee_plans (
    id CHAR(36) PRIMARY KEY, employee_id INT NOT NULL, revision INT NOT NULL DEFAULT 1,
    starts_at DATETIME(3) NOT NULL, ends_at DATETIME(3) NOT NULL, payload JSON NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    INDEX employee_plan_range(employee_id,starts_at,ends_at),
    FOREIGN KEY(employee_id) REFERENCES employees(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);
}
module.exports = migratePlans;
if (require.main === module) {
  const pool = require('../src/database/connection');
  migratePlans(pool).then(() => console.log('Employee plans table ready.'))
    .catch(error => { console.error(error.code || error.message); process.exitCode = 1; })
    .finally(() => pool.end());
}
