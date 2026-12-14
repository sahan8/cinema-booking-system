const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const { createUser } = require('../helpers/auth');
const Hall = require('../../src/models/Hall');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const hallOne = { name: 'Hall 1', rows: 3, seatsPerRow: 4, blockedSeats: ['a1'] };

async function adminToken() {
  return (await createUser({ email: 'admin@test.com', role: 'admin' })).token;
}

function asAdmin(req, token) {
  return req.set('Authorization', `Bearer ${token}`);
}

describe('Halls (admin only)', () => {
  it('blocks a customer with 403', async () => {
    const customer = await createUser({ email: 'customer@test.com' });

    const res = await request(app)
      .get('/api/halls')
      .set('Authorization', `Bearer ${customer.token}`);

    expect(res.status).toBe(403);
  });

  it('creates a hall with its full seat map', async () => {
    const token = await adminToken();

    const res = await asAdmin(request(app).post('/api/halls'), token).send(hallOne);

    expect(res.status).toBe(201);
    expect(res.body.hall.seats).toHaveLength(12); // 3 rows x 4 seats
    expect(res.body.hall.blockedSeats).toEqual(['A1']); // stored in upper case
  });

  it('rejects a blocked seat that is not in the hall', async () => {
    const token = await adminToken();

    const res = await asAdmin(request(app).post('/api/halls'), token).send({ ...hallOne, blockedSeats: ['Z99'] });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Z99');
  });

  it('rejects more than 26 rows', async () => {
    const token = await adminToken();

    const res = await asAdmin(request(app).post('/api/halls'), token).send({ ...hallOne, rows: 27 });

    expect(res.status).toBe(400);
  });

  it('rejects two halls with the same name with 409', async () => {
    await Hall.init(); // make sure the unique index on name exists before testing it
    const token = await adminToken();
    await asAdmin(request(app).post('/api/halls'), token).send(hallOne);

    const res = await asAdmin(request(app).post('/api/halls'), token).send(hallOne);

    expect(res.status).toBe(409);
  });

  it('refuses to shrink a hall below its blocked seats', async () => {
    const token = await adminToken();
    const created = await asAdmin(request(app).post('/api/halls'), token).send({ ...hallOne, blockedSeats: ['C4'] });

    const res = await asAdmin(request(app).put(`/api/halls/${created.body.hall._id}`), token).send({ rows: 2 });

    expect(res.status).toBe(400); // C4 would no longer exist
  });

  it('edits and deletes a hall', async () => {
    const token = await adminToken();
    const created = await asAdmin(request(app).post('/api/halls'), token).send(hallOne);
    const id = created.body.hall._id;

    const edit = await asAdmin(request(app).put(`/api/halls/${id}`), token).send({ seatsPerRow: 6 });
    expect(edit.status).toBe(200);
    expect(edit.body.hall.seats).toHaveLength(18);

    const del = await asAdmin(request(app).delete(`/api/halls/${id}`), token);
    expect(del.status).toBe(200);

    const after = await asAdmin(request(app).get(`/api/halls/${id}`), token);
    expect(after.status).toBe(404);
  });
});
