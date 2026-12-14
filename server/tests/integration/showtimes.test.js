const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const { createUser } = require('../helpers/auth');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

// A date two days from now, and a time on that day in Sri Lanka time
const day = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const at = (hhmm) => `${day}T${hhmm}:00+05:30`;

let token;
let movie;
let hall;

function admin(req) {
  return req.set('Authorization', `Bearer ${token}`);
}

async function addShowtime(fields = {}) {
  return admin(request(app).post('/api/showtimes')).send({
    movieId: movie._id,
    hallId: hall._id,
    startTime: at('18:00'),
    price: 1500,
    ...fields,
  });
}

beforeEach(async () => {
  token = (await createUser({ email: 'admin@test.com', role: 'admin' })).token;
  movie = (await admin(request(app).post('/api/movies')).send({ title: 'Dune: Part Three', durationMins: 150 })).body.movie;
  hall = (await admin(request(app).post('/api/halls')).send({ name: 'Hall 1', rows: 3, seatsPerRow: 4, blockedSeats: ['B2'] })).body.hall;
});

describe('Creating showtimes (admin)', () => {
  it('creates a showtime and works out when it ends', async () => {
    const res = await addShowtime();

    expect(res.status).toBe(201);
    // 150 min film + 15 min cleaning = 165 min after the start
    const minutes = (new Date(res.body.showtime.endTime) - new Date(res.body.showtime.startTime)) / 60000;
    expect(minutes).toBe(165);
  });

  it('blocks a customer with 403', async () => {
    const customer = await createUser({ email: 'customer@test.com' });

    const res = await request(app)
      .post('/api/showtimes')
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ movieId: movie._id, hallId: hall._id, startTime: at('18:00'), price: 1500 });

    expect(res.status).toBe(403);
  });

  it('refuses an overlapping showtime in the same hall with 409', async () => {
    await addShowtime({ startTime: at('18:00') }); // runs until 20:45

    const res = await addShowtime({ startTime: at('20:00') });

    expect(res.status).toBe(409);
  });

  it('allows a showtime once the hall is free again', async () => {
    await addShowtime({ startTime: at('18:00') }); // hall busy until 20:45

    const res = await addShowtime({ startTime: at('20:45') });

    expect(res.status).toBe(201);
  });

  it('refuses a start time in the past', async () => {
    const res = await addShowtime({ startTime: '2020-01-01T18:00:00+05:30' });

    expect(res.status).toBe(400);
  });
});

describe('Browsing showtimes (public)', () => {
  it('lists showtimes for a movie on a date', async () => {
    await addShowtime();

    const res = await request(app).get(`/api/showtimes?movieId=${movie._id}&date=${day}`);

    expect(res.status).toBe(200);
    expect(res.body.showtimes).toHaveLength(1);
    expect(res.body.showtimes[0].hall.name).toBe('Hall 1');
  });

  it('shows the seat map with blocked seats marked', async () => {
    const showtime = (await addShowtime()).body.showtime;

    const res = await request(app).get(`/api/showtimes/${showtime._id}/seats`);

    expect(res.status).toBe(200);
    expect(res.body.seats).toHaveLength(12);
    expect(res.body.seats.find((s) => s.id === 'B2').status).toBe('blocked');
    expect(res.body.seats.find((s) => s.id === 'A1').status).toBe('free');
  });
});

describe('Editing and cancelling (admin)', () => {
  it('changes the price', async () => {
    const showtime = (await addShowtime()).body.showtime;

    const res = await admin(request(app).put(`/api/showtimes/${showtime._id}`)).send({ price: 1800 });

    expect(res.status).toBe(200);
    expect(res.body.showtime.price).toBe(1800);
  });

  it('cancelled showtimes disappear from the listing', async () => {
    const showtime = (await addShowtime()).body.showtime;

    const cancel = await admin(request(app).patch(`/api/showtimes/${showtime._id}/cancel`));
    expect(cancel.status).toBe(200);
    expect(cancel.body.showtime.status).toBe('cancelled');

    const list = await request(app).get(`/api/showtimes?movieId=${movie._id}&date=${day}`);
    expect(list.body.showtimes).toHaveLength(0);
  });
});

describe('Protecting movies and halls that are in use', () => {
  it('refuses to delete a movie with an upcoming showtime', async () => {
    await addShowtime();

    const res = await admin(request(app).delete(`/api/movies/${movie._id}`));

    expect(res.status).toBe(409);
  });

  it('refuses to delete a hall with an upcoming showtime', async () => {
    await addShowtime();

    const res = await admin(request(app).delete(`/api/halls/${hall._id}`));

    expect(res.status).toBe(409);
  });
});
