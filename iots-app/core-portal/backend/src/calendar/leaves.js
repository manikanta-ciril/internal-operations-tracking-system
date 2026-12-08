const { randomUUID } = require('node:crypto');
const repository = require('../tasks/repository');
const requireThat = (condition, message, status = 400) => require('../tasks/policy').requireThat(condition, message, status);
const policy = require('./leave-policy');
const base = '/api/auth/workspace/leaves';
async function readProfiles(connection, employees) {
  const [rows] = await connection.execute('SELECT employee_id,DATE_FORMAT(joined_date,"%Y-%m-%d") AS joinedDate,assumed FROM employee_leave_profiles');
  return employees.map(employee => ({ id: employee.id, name: employee.name, ...rows.find(row => row.employee_id === employee.id) }));
}
async function notify(connection, ids, title, message) {
  for (const id of new Set(ids)) await connection.execute('INSERT INTO employee_notifications(employee_id,title,message) VALUES (?,?,?)', [id, title, message]);
}
module.exports = (router, { pool }) => {
  const scoped = (req, callback) => repository.context(pool, req.session, callback);
  router.get(base, async (req, res) => {
    res.json(await scoped(req, async (connection, actor, employees) => {
      const year = req.query.year || policy.today().slice(0, 4);
      requireThat(typeof year === 'string' && /^20\d{2}$/.test(year), 'Choose a valid leave year.');
      const review = actor.manager || actor.oversight;
      const [rows] = await connection.execute('SELECT payload FROM employee_leave_requests' + (review ? '' : ' WHERE employee_id=?') + ' ORDER BY created_at DESC', review ? [] : [actor.id]);
      const requests = rows.map(row => repository.parse(row.payload));
      const profiles = (await readProfiles(connection, employees)).filter(profile => review || profile.id === actor.id);
      res.set('Cache-Control', 'no-store');
      return { today: policy.today(), year, actor: { id: actor.id, manager: actor.manager, oversight: actor.oversight }, requests,
        employees: profiles.map(profile => ({ ...profile, eligibleFrom: policy.eligibleFrom(profile.joinedDate), balances: policy.balances(requests.filter(item => item.employeeId === profile.id), year, profile.joinedDate) })) };
    }));
  });
  router.post(base, async (req, res) => {
    res.json(await scoped(req, async (connection, actor, employees) => {
      const body = req.body || {};
      requireThat(body && typeof body === 'object' && !Array.isArray(body), 'Enter leave request details.');
      requireThat(body.note === undefined || typeof body.note === 'string', 'Enter a text decision note.');
      // Lock the employee row even before a profile exists; concurrent requests cannot overspend a balance.
      const targetId = body.action === 'joiningDate' ? Number(body.employeeId) : body.action === 'request' ? actor.id : null;
      let previous;
      if (targetId === null) {
        requireThat(typeof body.id === 'string' && /^[a-f0-9-]{36}$/.test(body.id), 'Choose a valid leave request.');
        const [[lookup]] = await connection.execute('SELECT employee_id FROM employee_leave_requests WHERE id=?', [body.id]);
        requireThat(lookup, 'Leave request unavailable.', 409);
        await connection.execute('SELECT id FROM employees WHERE id=? FOR UPDATE', [lookup.employee_id]);
        const [[row]] = await connection.execute('SELECT payload FROM employee_leave_requests WHERE id=? FOR UPDATE', [body.id]);
        previous = repository.parse(row.payload);
      } else {
        requireThat(employees.some(employee => employee.id === targetId), 'Choose an employee.');
        await connection.execute('SELECT id FROM employees WHERE id=? FOR UPDATE', [targetId]);
      }
      if (body.action === 'joiningDate') {
        requireThat(actor.manager || actor.oversight, 'Only management can record joining dates.', 403);
        policy.date(body.joinedDate);
        requireThat(body.joinedDate <= policy.today(), 'Joining date cannot be in the future.');
        const [existing] = await connection.execute('SELECT payload FROM employee_leave_requests WHERE employee_id=?', [targetId]);
        const eligible = policy.eligibleFrom(body.joinedDate);
        requireThat(!existing.map(row => repository.parse(row.payload)).some(item => policy.active(item) && item.from < eligible), 'This date conflicts with pending or approved leave. Resolve those requests first.');
        await connection.execute('INSERT INTO employee_leave_profiles(employee_id,joined_date,assumed) VALUES (?,?,FALSE) ON DUPLICATE KEY UPDATE joined_date=VALUES(joined_date),assumed=FALSE,updated_at=NOW(3)', [targetId, body.joinedDate]);
        await connection.execute('INSERT INTO login_events(employee_id,event,details) VALUES (?,?,?)', [actor.id, 'leave_joining_date_updated', JSON.stringify({ employeeId: targetId, joinedDate: body.joinedDate })]);
        return { saved: true };
      }
      let request;
      if (body.action === 'request') {
        const profile = (await readProfiles(connection, employees)).find(item => item.id === actor.id);
        const [rows] = await connection.execute('SELECT payload FROM employee_leave_requests WHERE employee_id=?', [actor.id]);
        const fields = policy.validateRequest(body, profile, rows.map(row => repository.parse(row.payload)));
        const hasManager = employees.some(employee => employee.manager && employee.id !== actor.id);
        requireThat(hasManager || (actor.manager && employees.some(employee => employee.oversight && employee.id !== actor.id)), 'No eligible reviewer is configured. Contact administration.');
        request = { ...fields, id: randomUUID(), employeeId: actor.id, employeeName: actor.name, status: hasManager ? 'Pending GM/SM' : 'Pending Chairman', revision: 1, events: [] };
      } else {
        requireThat(body.revision === previous.revision, 'This request changed. Reload before deciding.', 409);
        request = { ...previous, revision: previous.revision + 1, status: policy.transition(previous, body.action, actor, body.note) };
        if (body.action === 'escalate') requireThat(employees.some(employee => employee.oversight && employee.id !== request.employeeId), 'No Chairman reviewer is configured.');
      }
      request.events.push({ at: new Date().toISOString(), by: actor.id, name: actor.name, action: body.action, status: request.status, note: body.action === 'request' ? request.reason : body.note?.trim() || '' });
      await connection.execute('INSERT INTO employee_leave_requests(id,employee_id,revision,payload) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE revision=VALUES(revision),payload=VALUES(payload)', [request.id, request.employeeId, request.revision, JSON.stringify(request)]);
      const reviewers = employees.filter(employee => request.status === 'Pending Chairman' ? employee.oversight : employee.manager).map(employee => employee.id);
      await notify(connection, [request.employeeId, ...reviewers].filter(id => id !== actor.id), `Leave: ${request.status}`, `${request.employeeName}: ${request.type} leave, ${request.from} to ${request.to}. Open Requests & approvals to view the request and decision.`);
      return { request };
    }));
  });
};
