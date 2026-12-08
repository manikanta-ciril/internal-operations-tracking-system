module.exports = async pool => {
  await pool.query(`CREATE TABLE IF NOT EXISTS employee_leave_profiles (
    employee_id INT PRIMARY KEY, joined_date DATE NULL, assumed BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    FOREIGN KEY(employee_id) REFERENCES employees(id)
  ) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS employee_leave_requests (
    id CHAR(36) PRIMARY KEY, employee_id INT NOT NULL, revision INT NOT NULL, payload JSON NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX leave_employee(employee_id), FOREIGN KEY(employee_id) REFERENCES employees(id)
  ) ENGINE=InnoDB`);
  const dates = [['kanna','2025-04-07',false],['bhavani','2025-12-02',false],['deepthi','2026-10-22',false],['manikanta','2026-09-01',false],['manasa','2024-12-08',true],['ipsheeta','2024-12-08',true]];
  for (const [username, joined, assumed] of dates) {
    await pool.execute('INSERT IGNORE INTO employee_leave_profiles(employee_id,joined_date,assumed) SELECT id,?,? FROM employees WHERE username=?', [joined, assumed, username]);
  }
};
