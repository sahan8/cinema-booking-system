const crypto = require('crypto');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const SeatHold = require('../models/SeatHold');
const Showtime = require('../models/Showtime');
const { httpError } = require('./authService');
const { broadcastSeat } = require('../sockets/io');

const DUPLICATE_KEY = 11000;

const populate = {
  path: 'showtime',
  select: 'startTime endTime price status movie hall',
  populate: [
    { path: 'movie', select: 'title posterUrl durationMins' },
    { path: 'hall', select: 'name' },
  ],
};

function checkId(id, what = 'booking') {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, `Invalid ${what} id`);
}

function newTicketCode() {
  return crypto.randomBytes(5).toString('hex').toUpperCase(); // e.g. "3F9A1C07B2"
}

function cleanSeatList(seatIds) {
  if (!Array.isArray(seatIds) || seatIds.length === 0) throw httpError(400, 'Choose at least one seat');
  return [...new Set(seatIds.map((s) => String(s).toUpperCase()))];
}

// Confirm a booking from the seats the customer is holding (#5).
// Payment is a mock step in this version (#21), so confirming = paying.
async function createBooking({ userId, showtimeId, seatIds }) {
  checkId(showtimeId, 'showtime');
  const seats = cleanSeatList(seatIds);

  const showtime = await Showtime.findById(showtimeId);
  if (!showtime || showtime.status !== 'scheduled') throw httpError(404, 'Showtime not available');
  if (showtime.startTime <= new Date()) throw httpError(400, 'This showtime has already started');

  // The customer must still hold every seat (the hold may have expired)
  const holds = await SeatHold.find({
    showtime: showtimeId,
    user: userId,
    seatId: { $in: seats },
    expiresAt: { $gt: new Date() },
  });
  const held = new Set(holds.map((h) => h.seatId));
  const missing = seats.filter((s) => !held.has(s));
  if (missing.length > 0) {
    throw httpError(409, `You are not holding ${missing.join(', ')}. Your hold may have expired.`);
  }

  let booking;
  try {
    booking = await Booking.create({
      user: userId,
      showtime: showtimeId,
      seats,
      totalPrice: showtime.price * seats.length,
      ticketCode: newTicketCode(),
    });
  } catch (err) {
    // The unique index is the last line of defence against double booking
    if (err.code === DUPLICATE_KEY) throw httpError(409, 'One of these seats has just been booked');
    throw err;
  }

  await SeatHold.deleteMany({ _id: { $in: holds.map((h) => h._id) } });
  for (const seatId of seats) broadcastSeat(showtimeId, 'seat:booked', { seatId });

  return Booking.findById(booking.id).populate(populate);
}

// Booking history (#11), newest first
async function listMyBookings(userId) {
  return Booking.find({ user: userId }).sort({ createdAt: -1 }).populate(populate);
}

// Owners see their own bookings; admins see any. Others get 404 so they
// cannot even find out that the booking exists.
async function getBooking(id, user) {
  checkId(id);
  const booking = await Booking.findById(id).populate(populate);
  if (!booking) throw httpError(404, 'Booking not found');
  if (user.role !== 'admin' && String(booking.user) !== user.id) throw httpError(404, 'Booking not found');
  return booking;
}

// Customer cancels an upcoming booking; the seats are freed live (#13)
async function cancelBooking(id, user) {
  const booking = await getBooking(id, user);
  if (booking.status === 'cancelled') throw httpError(400, 'This booking is already cancelled');
  if (booking.showtime.startTime <= new Date()) throw httpError(400, 'This showtime has already started');

  booking.status = 'cancelled';
  booking.cancelReason = 'Cancelled by customer';
  await booking.save();

  for (const seatId of booking.seats) broadcastSeat(booking.showtime.id, 'seat:released', { seatId });
  return booking;
}

// Admin: everyone booked on one showtime (#15)
async function listForShowtime(showtimeId) {
  checkId(showtimeId, 'showtime');
  return Booking.find({ showtime: showtimeId })
    .sort({ createdAt: 1 })
    .populate({ path: 'user', select: 'name email' });
}

// Admin at the entrance: is this e-ticket valid? Each ticket works once (#16).
async function verifyTicket(ticketCode) {
  const code = String(ticketCode || '').trim().toUpperCase();
  if (!code) throw httpError(400, 'Ticket code is required');

  const booking = await Booking.findOne({ ticketCode: code }).populate(populate);
  if (!booking) throw httpError(404, 'Ticket not found');

  const summary = {
    ticketCode: booking.ticketCode,
    movie: booking.showtime.movie?.title,
    hall: booking.showtime.hall?.name,
    startTime: booking.showtime.startTime,
    seats: booking.seats,
  };
  if (booking.status !== 'confirmed') return { valid: false, reason: 'Booking was cancelled', ...summary };
  if (booking.checkedInAt) return { valid: false, reason: 'Ticket already used', ...summary };
  if (booking.showtime.endTime <= new Date()) return { valid: false, reason: 'Showtime has ended', ...summary };

  booking.checkedInAt = new Date();
  await booking.save();
  return { valid: true, ...summary };
}

module.exports = {
  createBooking,
  listMyBookings,
  getBooking,
  cancelBooking,
  listForShowtime,
  verifyTicket,
};
