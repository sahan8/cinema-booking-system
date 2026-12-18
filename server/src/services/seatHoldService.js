const mongoose = require('mongoose');
const SeatHold = require('../models/SeatHold');
const Showtime = require('../models/Showtime');
const Hall = require('../models/Hall');
const { httpError } = require('./authService');
const { isValidSeat } = require('./seatLayout');
const Booking = require('../models/Booking');

const HOLD_MINUTES = 5;
const MAX_HOLDS_PER_USER = 10; // per showtime, so one person can't hold a whole hall

const DUPLICATE_KEY = 11000;

// Checks the showtime can be booked and the seat exists and is not blocked
async function checkSeat(showtimeId, seatId) {
  if (!mongoose.isValidObjectId(showtimeId)) throw httpError(400, 'Invalid showtime id');
  const showtime = await Showtime.findById(showtimeId);
  if (!showtime || showtime.status !== 'scheduled') throw httpError(404, 'Showtime not available');
  if (showtime.startTime <= new Date()) throw httpError(400, 'This showtime has already started');

  const hall = await Hall.findById(showtime.hall);
  const seat = String(seatId || '').toUpperCase();
  if (!isValidSeat(seat, hall.rows, hall.seatsPerRow)) throw httpError(400, `Seat ${seat} does not exist`);
  if (hall.blockedSeats.includes(seat)) throw httpError(400, `Seat ${seat} cannot be booked`);
  if (await Booking.exists({ showtime: showtimeId, seats: seat, status: 'confirmed' })) {
    throw httpError(409, `Seat ${seat} is already booked`);
  }
  return seat;
}

// Hold a seat for 5 minutes (#4). Returns the hold, or throws 409 if someone else has it.
async function holdSeat({ showtimeId, seatId, userId }) {
  const seat = await checkSeat(showtimeId, seatId);
  const now = new Date();

  // An expired hold may still be in the database until the expiry job runs: clear it first
  await SeatHold.deleteOne({ showtime: showtimeId, seatId: seat, expiresAt: { $lte: now } });

  // Already mine? Just extend it.
  const mine = await SeatHold.findOne({ showtime: showtimeId, seatId: seat, user: userId });
  if (mine) {
    mine.expiresAt = new Date(now.getTime() + HOLD_MINUTES * 60 * 1000);
    await mine.save();
    return mine;
  }

  const count = await SeatHold.countDocuments({ showtime: showtimeId, user: userId, expiresAt: { $gt: now } });
  if (count >= MAX_HOLDS_PER_USER) throw httpError(400, `You can hold at most ${MAX_HOLDS_PER_USER} seats`);

  try {
    return await SeatHold.create({
      showtime: showtimeId,
      seatId: seat,
      user: userId,
      expiresAt: new Date(now.getTime() + HOLD_MINUTES * 60 * 1000),
    });
  } catch (err) {
    if (err.code === DUPLICATE_KEY) throw httpError(409, `Seat ${seat} is already taken`);
    throw err;
  }
}

// Let go of a seat the user holds. Returns true if something was released.
async function releaseSeat({ showtimeId, seatId, userId }) {
  const result = await SeatHold.deleteOne({
    showtime: showtimeId,
    seatId: String(seatId || '').toUpperCase(),
    user: userId,
  });
  return result.deletedCount > 0;
}

// Active holds for a showtime (used by the seat map)
async function activeHolds(showtimeId) {
  return SeatHold.find({ showtime: showtimeId, expiresAt: { $gt: new Date() } });
}

// Deletes expired holds and returns what was removed, so the caller can tell viewers
// the seats are free again (the Hold Expiry Job uses this).
async function removeExpiredHolds(now = new Date()) {
  const expired = await SeatHold.find({ expiresAt: { $lte: now } });
  if (expired.length === 0) return [];
  await SeatHold.deleteMany({ _id: { $in: expired.map((h) => h._id) } });
  return expired.map((h) => ({ showtimeId: String(h.showtime), seatId: h.seatId }));
}

module.exports = { holdSeat, releaseSeat, activeHolds, removeExpiredHolds, HOLD_MINUTES, MAX_HOLDS_PER_USER };
