const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

//  Error that carries an HTTP status code
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Turn a user document into a safe object 
function toPublicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

async function register({ name, email, password }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw httpError(409, 'Email already registered');

  const passwordHash = await bcrypt.hash(password, 10); // 10 = salt rounds
  const user = await User.create({ name, email, passwordHash });
  return toPublicUser(user);
}

async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() });

  // Same message for every failure so attackers can't tell which emails exist
  const valid = user && user.isActive && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) throw httpError(401, 'Invalid email or password');

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
  return { token, user: toPublicUser(user) };
}

module.exports = { register, login, httpError };