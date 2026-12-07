const repository = require('../tasks/repository');
const { requireThat } = require('../tasks/policy');
const policy = require('./plans-policy');
const base = '/api/auth/workspace/plans';
module.exports = (router, { pool }) => {
  const scoped = (req, callback) => repository.context(pool, req.session, callback);
  router.get(base, async (req, res) => {
    const result = await scoped(req, async (connection, actor, employees) => {
      const employeeId = String(req.query.employeeId || actor.id);
      policy.authorize(actor, employeeId);
      requireThat(employees.some(employee => String(employee.id) === employeeId), 'Employee not found.', 404);
      const [from, to] = policy.range(req.query.from, req.query.to);
      const [rows] = await connection.execute('SELECT payload FROM employee_plans WHERE employee_id=? AND starts_at<? AND ends_at>? ORDER BY starts_at,id LIMIT 501', [employeeId, to, from]);
      requireThat(rows.length <= 500, 'Too many plans. Choose a shorter calendar range.');
      return { plans: rows.map(row => repository.parse(row.payload)), canEdit: String(actor.id) === employeeId && actor.execute };
    });
    res.set('Cache-Control', 'no-store').json(result);
  });
  router.post(base, async (req, res) => {
    const result = await scoped(req, async (connection, actor) => {
      policy.authorize(actor, actor.id, true);
      const body = req.body || {};
      requireThat(typeof body.id === 'string' && /^[a-f0-9-]{36}$/.test(body.id), 'Choose a valid plan.');
      const [[row]] = await connection.execute('SELECT payload FROM employee_plans WHERE id=? FOR UPDATE', [body.id]);
      const previous = row && repository.parse(row.payload);
      if (previous) {
        policy.authorize(actor, previous.employeeId, true);
        requireThat(body.revision === previous.revision, 'This plan changed. Reload the calendar before saving.', 409);
      } else requireThat(body.revision === 0 && body.action !== 'delete', 'Plan no longer exists. Reload the calendar.', 409);
      if (body.action === 'delete') {
        await connection.execute('DELETE FROM employee_plans WHERE id=? AND employee_id=?', [body.id, actor.id]);
        return { deleted: true };
      }
      requireThat(body.action === 'save', 'Choose a valid calendar action.');
      const fields = policy.validate(body);
      requireThat(!previous || (previous.period || 'day') === fields.period, 'Keep daily and weekly plans separate.', 409);
      if (fields.period === 'week') {
        const [existing] = await connection.execute("SELECT id FROM employee_plans WHERE employee_id=? AND starts_at=? AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.period'))='week' AND id<>? FOR UPDATE", [actor.id, new Date(fields.startsAt), body.id]);
        requireThat(!existing.length, 'Weekly plans already exist. Reload and edit the saved set.', 409);
      }
      if (fields.taskId) {
        const task = await repository.getTask(connection, fields.taskId, actor);
        requireThat(String(task.ownerId) === String(actor.id) || task.contributorIds?.includes(actor.id), 'Link a task assigned to you.');
        fields.taskTitle = task.title;
      }
      const plan = { ...fields, id: body.id, employeeId: actor.id, revision: (previous?.revision || 0) + 1,
        updatedAt: new Date().toISOString() };
      await connection.execute('INSERT INTO employee_plans(id,employee_id,revision,starts_at,ends_at,payload) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE revision=VALUES(revision),starts_at=VALUES(starts_at),ends_at=VALUES(ends_at),payload=VALUES(payload)',
        [plan.id, actor.id, plan.revision, new Date(plan.startsAt), new Date(plan.endsAt), JSON.stringify(plan)]);
      return { plan };
    });
    res.json(result);
  });
};
