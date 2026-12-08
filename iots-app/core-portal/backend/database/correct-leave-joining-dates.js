const policy = require('../src/calendar/leave-policy');
async function correctJoiningDates(pool) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (const [username, joinedDate] of [['ipsheeta', '2022-04-11'], ['manasa', '2025-03-10'], ['harshitha', '2025-08-25']]) {
      const [[employee]] = await connection.execute('SELECT id,name FROM employees WHERE username=? FOR UPDATE', [username]);
      if (!employee) throw new Error(`Employee not found: ${username}`);
      const [[previous]] = await connection.execute("SELECT DATE_FORMAT(joined_date,'%Y-%m-%d') AS joinedDate,assumed FROM employee_leave_profiles WHERE employee_id=?", [employee.id]);
      if (previous?.joinedDate === joinedDate && !previous.assumed) continue;
      const [requests] = await connection.execute('SELECT payload FROM employee_leave_requests WHERE employee_id=?', [employee.id]);
      const conflict = requests.map(row => typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload)
        .some(request => policy.active(request) && request.from < policy.eligibleFrom(joinedDate));
      if (conflict) throw new Error(`Joining date conflicts with active leave: ${employee.name}`);
      await connection.execute('INSERT INTO employee_leave_profiles(employee_id,joined_date,assumed) VALUES (?,?,FALSE) ON DUPLICATE KEY UPDATE joined_date=VALUES(joined_date),assumed=FALSE,updated_at=NOW(3)', [employee.id, joinedDate]);
      await connection.execute('INSERT INTO login_events(employee_id,event,details) VALUES (?,?,?)', [employee.id, 'leave_joining_date_corrected', JSON.stringify({ source: 'User-provided joining date correction', before: previous || null, after: { joinedDate, assumed: false } })]);
      console.log(`${employee.name}: ${joinedDate}`);
    }
    await connection.commit();
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}
module.exports = correctJoiningDates;
if (require.main === module) {
  const pool = require('../src/database/connection');
  correctJoiningDates(pool).catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => pool.end());
}
