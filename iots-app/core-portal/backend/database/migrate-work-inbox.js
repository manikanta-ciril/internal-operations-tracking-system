module.exports=async function migrate(pool){
 await pool.query(`CREATE TABLE IF NOT EXISTS work_acknowledgements (
  employee_id INT NOT NULL,event_key CHAR(64) NOT NULL,
  acknowledged_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY(employee_id,event_key),
  FOREIGN KEY(employee_id) REFERENCES employees(id)
 ) ENGINE=InnoDB`);
};
