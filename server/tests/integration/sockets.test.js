const http = require('http');
const request = require('supertest');
const { Server } = require('socket.io');
const { io: connectClient } = require('socket.io-client');
const app = require('../../src/app');
const initSockets = require('../../src/sockets');
const { runHoldExpiry } = require('../../src/jobs/holdExpiryJob');
const SeatHold = require('../../src/models/SeatHold');
const db = require('../helpers/db');
const { createUser } = require('../helpers/auth');

let httpServer;
let io;
let url;
const clients = [];

// Start a real server with Socket.IO on a random free port
beforeAll(async () => {
  await db.connect();
  httpServer = http.createServer(app);
  io = new Server(httpServer);
  initSockets(io);
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${httpServer.address().port}`;
});

afterEach(async () => {
  clients.splice(0).forEach((c) => c.close());
  await db.clear();
});

afterAll(async () => {
  io.close();
  await db.close();
});

// Connect a client (optionally logged in) and wait until it is connected or refused
function connect(token) {
  const socket = connectClient(url, { auth: token ? { token } : {}, transports: ['websocket'], forceNew: true });
  clients.push(socket);
  return new Promise((resolve, reject) => {
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
}

// Wait for one event, or fail after 2 seconds
function next(socket, event) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`No ${event} received`)), 2000);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

let showtimeId;
let amal;
let nimal;

beforeEach(async () => {
  await SeatHold.init();
  const admin = await createUser({ email: 'admin@test.com', role: 'admin' });
  const asAdmin = (req) => req.set('Authorization', `Bearer ${admin.token}`);
  const day = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const movie = (await asAdmin(request(app).post('/api/movies')).send({ title: 'Dune', durationMins: 150 })).body.movie;
  const hall = (await asAdmin(request(app).post('/api/halls')).send({ name: 'Hall 1', rows: 3, seatsPerRow: 4 })).body.hall;
  showtimeId = (await asAdmin(request(app).post('/api/showtimes')).send({
    movieId: movie._id, hallId: hall._id, startTime: `${day}T18:00:00+05:30`, price: 1500,
  })).body.showtime._id;

  amal = await createUser({ email: 'amal@test.com' });
  nimal = await createUser({ email: 'nimal@test.com' });
});

describe('Socket connection (JWT check)', () => {
  it('refuses a connection with an invalid token', async () => {
    await expect(connect('not-a-real-token')).rejects.toThrow('Invalid or expired token');
  });

  it('lets a guest watch but not hold seats', async () => {
    const guest = await connect();
    expect(await guest.emitWithAck('showtime:join', { showtimeId })).toEqual({ ok: true });

    const res = await guest.emitWithAck('seat:hold', { showtimeId, seatId: 'A1' });
    expect(res).toMatchObject({ ok: false, status: 401 });
  });
});

describe('Live seat updates (#3, #4)', () => {
  it('shows a seat as held on other screens straight away', async () => {
    const a = await connect(amal.token);
    const b = await connect(nimal.token);
    await a.emitWithAck('showtime:join', { showtimeId });
    await b.emitWithAck('showtime:join', { showtimeId });

    const seenByNimal = next(b, 'seat:held');
    const res = await a.emitWithAck('seat:hold', { showtimeId, seatId: 'A1' });

    expect(res.ok).toBe(true);
    expect(await seenByNimal).toEqual({ seatId: 'A1' });
  });

  it('tells the second customer the seat is taken', async () => {
    const a = await connect(amal.token);
    const b = await connect(nimal.token);
    await a.emitWithAck('seat:hold', { showtimeId, seatId: 'A1' });

    const res = await b.emitWithAck('seat:hold', { showtimeId, seatId: 'A1' });

    expect(res).toMatchObject({ ok: false, status: 409 });
  });

  it('frees the seat for everyone when the holder lets it go', async () => {
    const a = await connect(amal.token);
    const b = await connect(nimal.token);
    await b.emitWithAck('showtime:join', { showtimeId });
    await a.emitWithAck('seat:hold', { showtimeId, seatId: 'A1' });

    const seenByNimal = next(b, 'seat:released');
    await a.emitWithAck('seat:unhold', { showtimeId, seatId: 'A1' });

    expect(await seenByNimal).toEqual({ seatId: 'A1' });
  });

  it('only people watching that showtime are told', async () => {
    const a = await connect(amal.token);
    const b = await connect(nimal.token); // never joins the room

    let told = false;
    b.on('seat:held', () => { told = true; });
    await a.emitWithAck('seat:hold', { showtimeId, seatId: 'A1' });
    await new Promise((r) => setTimeout(r, 200));

    expect(told).toBe(false);
  });
});

describe('Hold Expiry Job', () => {
  it('releases expired holds and tells everyone watching', async () => {
    const a = await connect(amal.token);
    const b = await connect(nimal.token);
    await b.emitWithAck('showtime:join', { showtimeId });
    await a.emitWithAck('seat:hold', { showtimeId, seatId: 'A1' });
    await SeatHold.updateOne({ seatId: 'A1' }, { expiresAt: new Date(Date.now() - 1000) });

    const seenByNimal = next(b, 'seat:released');
    const freed = await runHoldExpiry();

    expect(freed).toHaveLength(1);
    expect(await seenByNimal).toEqual({ seatId: 'A1' });
  });
});
