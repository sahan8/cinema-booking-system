// End-to-end booking flow: one test that walks through the whole system
// the way two real customers and a member of staff would use it, over
// the REST API and live WebSockets together.
const http = require('http');
const request = require('supertest');
const { Server } = require('socket.io');
const { io: connectClient } = require('socket.io-client');
const app = require('../../src/app');
const initSockets = require('../../src/sockets');
const Booking = require('../../src/models/Booking');
const SeatHold = require('../../src/models/SeatHold');
const User = require('../../src/models/User');
const db = require('../helpers/db');

let httpServer;
let io;
let url;
const sockets = [];

beforeAll(async () => {
  await db.connect();
  await Promise.all([Booking.init(), SeatHold.init()]);
  httpServer = http.createServer(app);
  io = new Server(httpServer);
  initSockets(io);
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${httpServer.address().port}`;
});

afterAll(async () => {
  sockets.forEach((s) => s.close());
  io.close();
  await db.close();
});

function connect(token) {
  const socket = connectClient(url, { auth: { token }, transports: ['websocket'], forceNew: true });
  sockets.push(socket);
  return new Promise((resolve, reject) => {
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
}

function next(socket, event) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`No ${event} received`)), 2000);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

async function registerAndLogin(name, email) {
  await request(app).post('/api/auth/register').send({ name, email, password: 'password123' });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'password123' });
  return res.body.token;
}

it('two customers book, see each other live, and staff check the ticket', async () => {
  // 1. Staff set up a film, a hall and a showtime
  await registerAndLogin('Staff', 'staff@test.com');
  await User.updateOne({ email: 'staff@test.com' }, { role: 'admin' });
  // log in again so the token carries the admin role
  const staff = (await request(app).post('/api/auth/login').send({ email: 'staff@test.com', password: 'password123' })).body.token;
  const asStaff = (req) => req.set('Authorization', `Bearer ${staff}`);

  const movie = (await asStaff(request(app).post('/api/movies')).send({ title: 'Little Tusker', genres: ['Family'], durationMins: 95 })).body.movie;
  const hall = (await asStaff(request(app).post('/api/halls')).send({ name: 'Hall 2', rows: 4, seatsPerRow: 6 })).body.hall;
  const day = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await asStaff(request(app).post('/api/showtimes')).send({
    movieId: movie._id, hallId: hall._id, startTime: `${day}T14:00:00+05:30`, price: 1200,
  });

  // 2. Two customers register and browse to the same showtime
  const amal = await registerAndLogin('Amal', 'amal@test.com');
  const nimal = await registerAndLogin('Nimal', 'nimal@test.com');
  const movies = (await request(app).get('/api/movies?genre=family')).body.movies;
  expect(movies[0].title).toBe('Little Tusker');
  const showtimes = (await request(app).get(`/api/showtimes?movieId=${movies[0]._id}&date=${day}`)).body.showtimes;
  expect(showtimes).toHaveLength(1);
  const showtimeId = showtimes[0]._id;

  // 3. Both open the live seat map
  const amalSocket = await connect(amal);
  const nimalSocket = await connect(nimal);
  await amalSocket.emitWithAck('showtime:join', { showtimeId });
  await nimalSocket.emitWithAck('showtime:join', { showtimeId });

  // 4. Amal picks two seats; Nimal sees them turn grey
  const nimalSeesC3 = next(nimalSocket, 'seat:held');
  expect((await amalSocket.emitWithAck('seat:hold', { showtimeId, seatId: 'C3' })).ok).toBe(true);
  expect(await nimalSeesC3).toEqual({ seatId: 'C3' });
  await amalSocket.emitWithAck('seat:hold', { showtimeId, seatId: 'C4' });

  // 5. Nimal tries one of them and is told it is taken
  const clash = await nimalSocket.emitWithAck('seat:hold', { showtimeId, seatId: 'C4' });
  expect(clash).toMatchObject({ ok: false, status: 409 });

  // 6. Amal confirms (mock payment); Nimal sees the seats become booked
  const nimalSeesBooked = next(nimalSocket, 'seat:booked');
  const booking = (await request(app)
    .post('/api/bookings')
    .set('Authorization', `Bearer ${amal}`)
    .send({ showtimeId, seats: ['C3', 'C4'] })).body.booking;
  expect(booking.totalPrice).toBe(2400);
  expect(await nimalSeesBooked).toEqual({ seatId: 'C3' });

  // 7. The booking appears in Amal's history, and the seat map agrees
  const history = (await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${amal}`)).body.bookings;
  expect(history.map((b) => b.ticketCode)).toEqual([booking.ticketCode]);
  const seatMap = (await request(app).get(`/api/showtimes/${showtimeId}/seats`)).body.seats;
  expect(seatMap.find((s) => s.id === 'C3').status).toBe('booked');

  // 8. At the entrance, staff scan the ticket once
  const scan = await asStaff(request(app).post('/api/bookings/verify')).send({ ticketCode: booking.ticketCode });
  expect(scan.body).toMatchObject({ valid: true, seats: ['C3', 'C4'], movie: 'Little Tusker', hall: 'Hall 2' });
});
