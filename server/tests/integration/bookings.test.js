const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const { createUser } = require('../helpers/auth');
const Booking = require('../../src/models/Booking');
const SeatHold = require('../../src/models/SeatHold');
const seatHolds = require('../../src/services/seatHoldService');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const day = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

let admin;
let amal;
let nimal;
let showtimeId;

const as = (user, req) => req.set('Authorization', `Bearer ${user.token}`);
const hold = (user, seatId) => seatHolds.holdSeat({ showtimeId, seatId, userId: user.id });
const book = (user, seats) => as(user, request(app).post('/api/bookings')).send({ showtimeId, seats });
const seatStatus = async (seatId) =>
  (await request(app).get(`/api/showtimes/${showtimeId}/seats`)).body.seats.find((s) => s.id === seatId).status;

beforeEach(async () => {
  await Promise.all([Booking.init(), SeatHold.init()]);
  admin = await createUser({ email: 'admin@test.com', role: 'admin' });
  const movie = (await as(admin, request(app).post('/api/movies')).send({ title: 'Dune', durationMins: 150 })).body.movie;
  const hall = (await as(admin, request(app).post('/api/halls')).send({ name: 'Hall 1', rows: 3, seatsPerRow: 4 })).body.hall;
  showtimeId = (await as(admin, request(app).post('/api/showtimes')).send({
    movieId: movie._id, hallId: hall._id, startTime: `${day}T18:00:00+05:30`, price: 1500,
  })).body.showtime._id;
  amal = await createUser({ email: 'amal@test.com' });
  nimal = await createUser({ email: 'nimal@test.com' });
});

describe('Booking held seats (#5)', () => {
  it('books the seats you hold, with a ticket code and total price', async () => {
    await hold(amal, 'A1');
    await hold(amal, 'A2');

    const res = await book(amal, ['a1', 'a2']);

    expect(res.status).toBe(201);
    expect(res.body.booking.seats).toEqual(['A1', 'A2']);
    expect(res.body.booking.totalPrice).toBe(3000);
    expect(res.body.booking.ticketCode).toMatch(/^[0-9A-F]{10}$/);
    expect(res.body.booking.showtime.movie.title).toBe('Dune');
    expect(await SeatHold.countDocuments()).toBe(0); // holds turned into a booking
    expect(await seatStatus('A1')).toBe('booked');
  });

  it('refuses seats you are not holding', async () => {
    const res = await book(amal, ['A1']);
    expect(res.status).toBe(409);
  });

  it('refuses seats someone else is holding', async () => {
    await hold(nimal, 'A1');
    const res = await book(amal, ['A1']);
    expect(res.status).toBe(409);
  });

  it('refuses when your hold has expired', async () => {
    await hold(amal, 'A1');
    await SeatHold.updateOne({ seatId: 'A1' }, { expiresAt: new Date(Date.now() - 1000) });

    const res = await book(amal, ['A1']);

    expect(res.status).toBe(409);
  });

  it('does not let anyone hold a seat that is already booked', async () => {
    await hold(amal, 'A1');
    await book(amal, ['A1']);

    await expect(hold(nimal, 'A1')).rejects.toMatchObject({ status: 409 });
  });

  it('the database itself refuses two confirmed bookings for one seat', async () => {
    const base = { showtime: showtimeId, seats: ['B1'], totalPrice: 1500 };
    const results = await Promise.allSettled([
      Booking.create({ ...base, user: amal.id, ticketCode: 'AAAAAAAAAA' }),
      Booking.create({ ...base, user: nimal.id, ticketCode: 'BBBBBBBBBB' }),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected').reason.code).toBe(11000);
  });
});

describe('My bookings and cancelling (#11, #13)', () => {
  it('shows each customer only their own bookings', async () => {
    await hold(amal, 'A1');
    await book(amal, ['A1']);

    const amals = await as(amal, request(app).get('/api/bookings/me'));
    const nimals = await as(nimal, request(app).get('/api/bookings/me'));

    expect(amals.body.bookings).toHaveLength(1);
    expect(nimals.body.bookings).toHaveLength(0);
  });

  it('hides a booking from other customers', async () => {
    await hold(amal, 'A1');
    const booking = (await book(amal, ['A1'])).body.booking;

    const res = await as(nimal, request(app).get(`/api/bookings/${booking._id}`));
    const cancel = await as(nimal, request(app).patch(`/api/bookings/${booking._id}/cancel`));

    expect(res.status).toBe(404);
    expect(cancel.status).toBe(404);
  });

  it('cancelling frees the seats so someone else can book them', async () => {
    await hold(amal, 'A1');
    const booking = (await book(amal, ['A1'])).body.booking;

    const res = await as(amal, request(app).patch(`/api/bookings/${booking._id}/cancel`));

    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe('cancelled');
    expect(await seatStatus('A1')).toBe('free');
    await hold(nimal, 'A1');
    expect((await book(nimal, ['A1'])).status).toBe(201);
  });

  it('cancelling a showtime cancels its bookings', async () => {
    await hold(amal, 'A1');
    const booking = (await book(amal, ['A1'])).body.booking;

    await as(admin, request(app).patch(`/api/showtimes/${showtimeId}/cancel`));

    const res = await as(amal, request(app).get(`/api/bookings/${booking._id}`));
    expect(res.body.booking.status).toBe('cancelled');
  });
});

describe('Staff features (#15, #16)', () => {
  it('lets an admin see who booked a showtime, but not a customer', async () => {
    await hold(amal, 'A1');
    await book(amal, ['A1']);

    const forAdmin = await as(admin, request(app).get(`/api/showtimes/${showtimeId}/bookings`));
    const forCustomer = await as(amal, request(app).get(`/api/showtimes/${showtimeId}/bookings`));

    expect(forAdmin.status).toBe(200);
    expect(forAdmin.body.bookings[0].user.email).toBe('amal@test.com');
    expect(forCustomer.status).toBe(403);
  });

  it('accepts a ticket once at the entrance, then refuses it', async () => {
    await hold(amal, 'A1');
    const { ticketCode } = (await book(amal, ['A1'])).body.booking;

    const first = await as(admin, request(app).post('/api/bookings/verify')).send({ ticketCode });
    const second = await as(admin, request(app).post('/api/bookings/verify')).send({ ticketCode });

    expect(first.body).toMatchObject({ valid: true, seats: ['A1'], movie: 'Dune' });
    expect(second.body).toMatchObject({ valid: false, reason: 'Ticket already used' });
  });

  it('refuses a cancelled ticket and an unknown code', async () => {
    await hold(amal, 'A1');
    const booking = (await book(amal, ['A1'])).body.booking;
    await as(amal, request(app).patch(`/api/bookings/${booking._id}/cancel`));

    const cancelled = await as(admin, request(app).post('/api/bookings/verify')).send({ ticketCode: booking.ticketCode });
    const unknown = await as(admin, request(app).post('/api/bookings/verify')).send({ ticketCode: 'NOPE000000' });

    expect(cancelled.body).toMatchObject({ valid: false, reason: 'Booking was cancelled' });
    expect(unknown.status).toBe(404);
  });

  it('only staff can verify tickets', async () => {
    const res = await as(amal, request(app).post('/api/bookings/verify')).send({ ticketCode: 'ANYTHING00' });
    expect(res.status).toBe(403);
  });
});
