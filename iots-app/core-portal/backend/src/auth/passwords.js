const { argon2, argon2Sync, scrypt, randomBytes, timingSafeEqual } = require('node:crypto');

if (typeof argon2 !== 'function' || typeof argon2Sync !== 'function') {
  throw new Error('IOTS password security requires Node.js 24.7 or newer with Argon2 support.');
}
const policy = { memory: 65536, passes: 3, parallelism: 1, tagLength: 32 };
const encode = (value) => value.toString('base64').replace(/=+$/, '');
function format(salt, key) {
  return `$argon2id$v=19$m=${policy.memory},t=${policy.passes},p=${policy.parallelism}$${encode(salt)}$${encode(key)}`;
}
function input(password) {
  if (typeof password !== 'string' || password.length > 200) throw new TypeError('Invalid password.');
  return password;
}
// Synchronous hashing is retained for the existing seed/fixture API only.
function hash(password) {
  const salt = randomBytes(16);
  return format(salt, argon2Sync('argon2id', { ...policy, nonce: salt, message: input(password) }));
}
let active = 0;
const waiting = [];
async function limited(action) {
  if (active >= 4) {
    if (waiting.length >= 32) throw Object.assign(new Error('Sign-in is busy. Please try again shortly.'), { status: 429 });
    await new Promise(resolve => waiting.push(resolve));
  } else active++;
  try { return await action(); }
  finally { if (waiting.length) waiting.shift()(); else active--; }
}
const derive = (password, salt, parameters) => new Promise((resolve, reject) => {
  argon2('argon2id', { ...parameters, nonce: salt, message: password }, (error, key) => error ? reject(error) : resolve(key));
});
async function hashPassword(password) {
  input(password);
  return limited(async () => {
    const salt = randomBytes(16);
    return format(salt, await derive(password, salt, policy));
  });
}
function parse(stored) {
  if (typeof stored !== 'string') return null;
  const match = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]{22})\$([A-Za-z0-9+/]{43})$/.exec(stored);
  if (!match) return null;
  const parameters = { memory: Number(match[1]), passes: Number(match[2]), parallelism: Number(match[3]), tagLength: 32 };
  // Bound stored work factors before invoking the KDF.
  if (parameters.memory < 8192 || parameters.memory > 65536 || parameters.passes < 1 || parameters.passes > 6 || parameters.parallelism < 1 || parameters.parallelism > 4) return null;
  const salt = Buffer.from(match[4], 'base64'), key = Buffer.from(match[5], 'base64');
  if (salt.length !== 16 || key.length !== 32 || encode(salt) !== match[4] || encode(key) !== match[5]) return null;
  return { parameters, salt, key };
}
const legacyPattern = /^[a-f0-9]{32}:[a-f0-9]{128}$/;
const dummy = hash(randomBytes(32).toString('hex'));
async function verify(password, stored = dummy) {
  if (typeof password !== 'string' || password.length > 200) return false;
  return limited(async () => {
    const parsed = parse(stored);
    if (parsed) {
      const actual = await derive(password, parsed.salt, parsed.parameters);
      return timingSafeEqual(actual, parsed.key);
    }
    if (typeof stored === 'string' && legacyPattern.test(stored)) {
      const [salt, key] = stored.split(':');
      const actual = await new Promise((resolve, reject) => scrypt(password, salt, 64, (error, result) => error ? reject(error) : resolve(result)));
      return timingSafeEqual(actual, Buffer.from(key, 'hex'));
    }
    const fallback = parse(dummy);
    await derive(password, fallback.salt, policy);
    return false;
  });
}
function needsUpgrade(stored) {
  const parsed = parse(stored);
  return !parsed || ['memory', 'passes', 'parallelism'].some(key => parsed.parameters[key] !== policy[key]);
}
// Call only after successful verification. Compare-and-swap preserves concurrent resets.
async function upgradeVerifiedPassword(database, employee, password) {
  if (!needsUpgrade(employee.password_hash)) return;
  const replacement = await hashPassword(password);
  const [result] = await database.execute(
    'UPDATE employees SET password_hash=? WHERE id=? AND password_hash=?',
    [replacement, employee.id, employee.password_hash],
  );
  if (result.affectedRows !== 1) throw Object.assign(new Error('Your password changed. Please sign in again.'), { status: 401 });
  employee.password_hash = replacement;
}
module.exports = { hash, hashPassword, verify, needsUpgrade, upgradeVerifiedPassword };
