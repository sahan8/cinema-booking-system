const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const { createUser } = require('../helpers/auth');
const SeatHold = require('../../src/models/SeatHold');
const seatHolds = require('../../src/services/seatHoldService');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const day = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

let showtimeId;
let amal;
let nimal;

beforeEach(async () => {
  await SeatHold.init(); // the unique index must exist before testing it

  const admin = await createUser({ email: 'admin@test.com', role: 'admin' });
  const asAdmin = (req) => req.set('Authorization', `Bearer ${admin.token}`);

  const movie = (await asAdmin(request(app).post('/api/movies')).send({ title: 'Dune', durationMins: 150 })).body.movie;
  const hall = (await asAdmin(request(app).post('/api/halls')).send({ name: 'Hall 1', rows: 3, seatsPerRow: 4, blockedSeats: ['B2'] })).body.hall;
  const showtime = (await asAdmin(request(app).post('/api/showtimes')).send({
    movieId: movie._id,
    hallId: hall._id,
    startTime: `${day}T18:00:00+05:30`,
    price: 1500,
  })).body.showtime;

  showtimeId = showtime._id;
  amal = await createUser({ email: 'amal@test.com' });
  nimal = await createUser({ email: 'nimal@test.com' });
});

function seatMap(token) {
  const req = request(app).get(`/api/showtimes/${showtimeId}/seats`);
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
}

describe('Holding seats (#4)', () => {
  it('holds a free seat for 5 minutes', async () => {
    const hold = await seatHolds.holdSeat({ showtimeId, seatId: 'c4', userId: amal.id });

    expect(hold.seatId).toBe('C4'); // stored in upper case
    const minutes = (hold.expiresAt - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(4.9);
    expect(minutes).toBeLessThanOrEqual(5);
  });

  it('refuses a seat that does not exist in the hall', async () => {
    // Rows have 4 seats, so there is no C5
    await expect(seatHolds.holdSeat({ showtimeId, seatId: 'C5', userId: amal.id }))
      .rejects.toMatchObject({ status: 400 });
  });

  it('refuses a seat someone else holds with 409', async () => {
    await seatHolds.holdSeat({ showtimeId, seatId: 'A1', userId: amal.id });

    await expect(seatHolds.holdSeat({ showtimeId, seatId: 'A1', userId: nimal.id }))
      .rejects.toMatchObject({ status: 409 });
  });

  it('lets only one of two customers win when they click the same seat at the same moment', async () => {
    // Repeat a few times: a race that passes once could be luck
    for (const seatId of ['A1', 'A2', 'A3', 'A4', 'C1']) {
      const results = await Promise.allSettled([
        seatHolds.holdSeat({ showtimeId, seatId, userId: amal.id }),
        seatHolds.holdSeat({ showtimeId, seatId, userId: nimal.id }),
      ]);

      const won = results.filter((r) => r.status === 'fulfilled');
      const lost = results.filter((r) => r.status === 'rejected');
      expect(won).toHaveLength(1);
      expect(lost).toHaveLength(1);
      expect(lost[0].reason.status).toBe(409);
      expect(await SeatHold.countDocuments({ showtime: showtimeId, seatId })).toBe(1);
    }
  });

  it('refuses a blocked seat', async () => {
    await expect(seatHolds.holdSeat({ showtimeId, seatId: 'B2', userId: amal.id }))
      .rejects.toMatchObject({ status: 400 });
  });

  it('limits how many seats one person can hold', async () => {
    const seats = ['A1', 'A2', 'A3', 'A4', 'B1', 'B3', 'B4', 'C1', 'C2', 'C3'];
    for (const seatId of seats) {
      await seatHolds.holdSeat({ showtimeId, seatId, userId: amal.id });
    }

    await expect(seatHolds.holdSeat({ showtimeId, seatId: 'C4', userId: amal.id }))
      .rejects.toMatchObject({ status: 400 });
  });
});

describe('Releasing and expiry', () => {
  it('frees a seat when its holder releases it', async () => {
    await seatHolds.holdSeat({ showtimeId, seatId: 'A1', userId: amal.id });

    expect(await seatHolds.releaseSeat({ showtimeId, seatId: 'A1', userId: amal.id })).toBe(true);
    await expect(seatHolds.holdSeat({ showtimeId, seatId: 'A1', userId: nimal.id })).resolves.toBeDefined();
  });

  it('does not let one customer release another customer\'s seat', async () => {
    await seatHolds.holdSeat({ showtimeId, seatId: 'A1', userId: amal.id });

    expect(await seatHolds.releaseSeat({ showtimeId, seatId: 'A1', userId: nimal.id })).toBe(false);
    expect(await SeatHold.countDocuments({ seatId: 'A1' })).toBe(1);
  });

  it('treats an expired hold as free, even before the expiry job runs', async () => {
    await seatHolds.holdSeat({ showtimeId, seatId: 'A1', userId: amal.id });
    await SeatHold.updateOne({ seatId: 'A1' }, { expiresAt: new Date(Date.now() - 1000) });

    const hold = await seatHolds.holdSeat({ showtimeId, seatId: 'A1', userId: nimal.id });

    expect(String(hold.user)).toBe(nimal.id);
  });

  it('removeExpiredHolds deletes old holds and reports which seats were freed', async () => {
    await seatHolds.holdSeat({ showtimeId, seatId: 'A1', userId: amal.id });
    await seatHolds.holdSeat({ showtimeId, seatId: 'A2', userId: amal.id });
    await SeatHold.updateOne({ seatId: 'A1' }, { expiresAt: new Date(Date.now() - 1000) });

    const freed = await seatHolds.removeExpiredHolds();

    expect(freed).toEqual([{ showtimeId: String(showtimeId), seatId: 'A1' }]);
    expect(await SeatHold.countDocuments()).toBe(1);
  });
});

describe('Seat map shows holds (#3)', () => {
  it('shows a held seat, and tells the holder it is theirs', async () => {
    await seatHolds.holdSeat({ showtimeId, seatId: 'A1', userId: amal.id });

    const forAmal = (await seatMap(amal.token)).body.seats.find((s) => s.id === 'A1');
    const forNimal = (await seatMap(nimal.token)).body.seats.find((s) => s.id === 'A1');
    const forGuest = (await seatMap()).body.seats.find((s) => s.id === 'A1');

    expect(forAmal).toMatchObject({ id: 'A1', status: 'held', mine: true });
    expect(new Date(forAmal.expiresAt) > new Date()).toBe(true);
    expect(forNimal).toEqual({ id: 'A1', status: 'held', mine: false });
    expect(forGuest.status).toBe('held');
  });
});
