const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');

// Registers a user (optionally making them an admin) and returns { id, token }
async function createUser({ name = 'Test User', email, password = 'password123', role = 'customer' }) {
  const reg = await request(app).post('/api/auth/register').send({ name, email, password });
  if (role !== 'customer') {
    await User.findByIdAndUpdate(reg.body.user.id, { role });
  }
  const login = await request(app).post('/api/auth/login').send({ email, password });
  return { id: reg.body.user.id, token: login.body.token };
}

module.exports = { createUser };
