const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const { createUser } = require('../helpers/auth');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

describe('PUT /api/users/me', () => {
  it('lets a user change their name', async () => {
    const { token } = await createUser({ email: 'amal@test.com' });

    const res = await request(app)
      .put('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Amal Perera' });

    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Amal Perera');
  });

  it('rejects an empty name with 400', async () => {
    const { token } = await createUser({ email: 'amal@test.com' });

    const res = await request(app)
      .put('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '   ' });

    expect(res.status).toBe(400);
  });
});

describe('Admin user management', () => {
  it('blocks a customer from listing users with 403', async () => {
    const customer = await createUser({ email: 'customer@test.com' });

    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${customer.token}`);

    expect(res.status).toBe(403);
  });

  it('lets an admin list users without password hashes', async () => {
    const admin = await createUser({ email: 'admin@test.com', role: 'admin' });
    await createUser({ email: 'customer@test.com' });

    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${admin.token}`);

    expect(res.status).toBe(200);
    expect(res.body.users).toHaveLength(2);
    expect(res.body.users[0].passwordHash).toBeUndefined();
  });

  it('a disabled user can no longer log in', async () => {
    const admin = await createUser({ email: 'admin@test.com', role: 'admin' });
    const customer = await createUser({ email: 'customer@test.com' });

    const disable = await request(app)
      .patch(`/api/users/${customer.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isActive: false });
    expect(disable.status).toBe(200);
    expect(disable.body.user.isActive).toBe(false);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'customer@test.com', password: 'password123' });
    expect(login.status).toBe(401);
  });

  it('stops an admin from disabling their own account', async () => {
    const admin = await createUser({ email: 'admin@test.com', role: 'admin' });

    const res = await request(app)
      .patch(`/api/users/${admin.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isActive: false });

    expect(res.status).toBe(400);
  });
});
