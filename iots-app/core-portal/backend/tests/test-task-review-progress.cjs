const test = require('node:test');
const assert = require('node:assert/strict');
const { applyAction } = require('../src/tasks/policy');

test('submission and approval require employee-reported 100% progress', () => {
  for (const action of ['submit', 'approve', 'review-start']) {
    const task = { revision: 1, status: action === 'submit' ? 'In progress' : 'In review', progress: 99, ownerId: 1 };
    const actor = { id: 1, execute: true, manager: true };
    assert.throws(() => applyAction(task, actor, { revision: 1, action }, []), /100% progress/);
    assert.equal(task.status, action === 'submit' ? 'In progress' : 'In review');
    assert.equal(task.progress, 99);
  }
});
