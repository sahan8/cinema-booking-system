const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const { createUser } = require('../helpers/auth');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const dune = { title: 'Dune: Part Three', genres: ['Sci-Fi', 'Adventure'], durationMins: 155 };
const sokari = { title: 'Eka Gei Sokari', genres: ['Drama'], durationMins: 110 };

async function adminToken() {
  const admin = await createUser({ email: 'admin@test.com', role: 'admin' });
  return admin.token;
}

async function addMovie(token, movie) {
  const res = await request(app)
    .post('/api/movies')
    .set('Authorization', `Bearer ${token}`)
    .send(movie);
  return res.body.movie;
}

describe('Browsing movies (public)', () => {
  it('lists movies without logging in', async () => {
    const token = await adminToken();
    await addMovie(token, dune);
    await addMovie(token, sokari);

    const res = await request(app).get('/api/movies');

    expect(res.status).toBe(200);
    expect(res.body.movies).toHaveLength(2);
  });

  it('filters by genre, ignoring upper or lower case', async () => {
    const token = await adminToken();
    await addMovie(token, dune);
    await addMovie(token, sokari);

    const res = await request(app).get('/api/movies?genre=drama');

    expect(res.body.movies).toHaveLength(1);
    expect(res.body.movies[0].title).toBe('Eka Gei Sokari');
  });

  it('returns 404 for a movie that does not exist', async () => {
    const res = await request(app).get('/api/movies/64b000000000000000000000');
    expect(res.status).toBe(404);
  });

  it('returns 400 for an invalid id', async () => {
    const res = await request(app).get('/api/movies/not-an-id');
    expect(res.status).toBe(400);
  });
});

describe('Managing movies (admin)', () => {
  it('blocks a customer from adding a movie with 403', async () => {
    const customer = await createUser({ email: 'customer@test.com' });

    const res = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(dune);

    expect(res.status).toBe(403);
  });

  it('lets an admin add a movie', async () => {
    const token = await adminToken();

    const res = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${token}`)
      .send(dune);

    expect(res.status).toBe(201);
    expect(res.body.movie.title).toBe(dune.title);
  });

  it('rejects a movie without a title with 400', async () => {
    const token = await adminToken();

    const res = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${token}`)
      .send({ durationMins: 100 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Title is required');
  });

  it('rejects a duration of 0 minutes when editing', async () => {
    const token = await adminToken();
    const movie = await addMovie(token, dune);

    const res = await request(app)
      .put(`/api/movies/${movie._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ durationMins: 0 });

    expect(res.status).toBe(400);
  });

  it('lets an admin edit and then delete a movie', async () => {
    const token = await adminToken();
    const movie = await addMovie(token, dune);

    const edit = await request(app)
      .put(`/api/movies/${movie._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ durationMins: 160 });
    expect(edit.status).toBe(200);
    expect(edit.body.movie.durationMins).toBe(160);

    const del = await request(app)
      .delete(`/api/movies/${movie._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);

    const after = await request(app).get(`/api/movies/${movie._id}`);
    expect(after.status).toBe(404);
  });
});
