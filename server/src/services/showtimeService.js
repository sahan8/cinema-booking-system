const mongoose = require('mongoose');
const Showtime = require('../models/Showtime');
const Movie = require('../models/Movie');
const Hall = require('../models/Hall');
const { httpError } = require('./authService');
const { allSeatIds } = require('./seatLayout');
const SeatHold = require('../models/SeatHold');
const Booking = require('../models/Booking');

const CLEANING_MINUTES = 15; // gap between shows in the same hall
const CINEMA_UTC_OFFSET = process.env.CINEMA_UTC_OFFSET || '+05:30'; // Sri Lanka time

function checkId(id, what = 'showtime') {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, `Invalid ${what} id`);
}

function minutesLater(date, minutes) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

// A cinema day in local time, e.g. "2026-12-20" -> 20 Dec 00:00 to 21 Dec 00:00 (+05:30)
function dayRange(dateString) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) throw httpError(400, 'Date must be YYYY-MM-DD');
  const start = new Date(`${dateString}T00:00:00${CINEMA_UTC_OFFSET}`);
  return { start, end: minutesLater(start, 24 * 60) };
}

// Is the hall already busy between start and end? (ignores cancelled shows and, when editing, itself)
async function findClash(hallId, start, end, ignoreId) {
  const filter = {
    hall: hallId,
    status: 'scheduled',
    startTime: { $lt: end },
    endTime: { $gt: start },
  };
  if (ignoreId) filter._id = { $ne: ignoreId };
  return Showtime.findOne(filter);
}

async function loadMovieAndHall(movieId, hallId) {
  checkId(movieId, 'movie');
  checkId(hallId, 'hall');
  const [movie, hall] = await Promise.all([Movie.findById(movieId), Hall.findById(hallId)]);
  if (!movie) throw httpError(404, 'Movie not found');
  if (!hall) throw httpError(404, 'Hall not found');
  return { movie, hall };
}

function parseStart(value) {
  const start = new Date(value);
  if (!value || Number.isNaN(start.getTime())) throw httpError(400, 'Start time is not a valid date');
  if (start <= new Date()) throw httpError(400, 'Start time must be in the future');
  return start;
}

const populate = [
  { path: 'movie', select: 'title durationMins posterUrl genres' },
  { path: 'hall', select: 'name rows seatsPerRow' },
];

async function listShowtimes({ movieId, date } = {}) {
  const filter = { status: 'scheduled' };
  if (movieId) {
    checkId(movieId, 'movie');
    filter.movie = movieId;
  }
  if (date) {
    const { start, end } = dayRange(date);
    filter.startTime = { $gte: start, $lt: end };
  } else {
    filter.startTime = { $gte: new Date() }; // upcoming only
  }
  return Showtime.find(filter).sort({ startTime: 1 }).populate(populate);
}

async function getShowtime(id) {
  checkId(id);
  const showtime = await Showtime.findById(id).populate(populate);
  if (!showtime) throw httpError(404, 'Showtime not found');
  return showtime;
}

async function createShowtime({ movieId, hallId, startTime, price }) {
  const { movie, hall } = await loadMovieAndHall(movieId, hallId);
  const start = parseStart(startTime);
  const end = minutesLater(start, movie.durationMins + CLEANING_MINUTES);

  if (await findClash(hall.id, start, end)) {
    throw httpError(409, `${hall.name} already has a showtime at that time`);
  }
  const showtime = await Showtime.create({ movie: movie.id, hall: hall.id, startTime: start, endTime: end, price });
  return getShowtime(showtime.id);
}

async function updateShowtime(id, { hallId, startTime, price }) {
  checkId(id);
  const showtime = await Showtime.findById(id);
  if (!showtime) throw httpError(404, 'Showtime not found');
  if (showtime.status === 'cancelled') throw httpError(400, 'A cancelled showtime cannot be edited');

  if (hallId !== undefined || startTime !== undefined) {
    const { movie, hall } = await loadMovieAndHall(showtime.movie, hallId ?? showtime.hall);
    const start = startTime !== undefined ? parseStart(startTime) : showtime.startTime;
    const end = minutesLater(start, movie.durationMins + CLEANING_MINUTES);
    if (await findClash(hall.id, start, end, showtime.id)) {
      throw httpError(409, `${hall.name} already has a showtime at that time`);
    }
    showtime.hall = hall.id;
    showtime.startTime = start;
    showtime.endTime = end;
  }
  if (price !== undefined) showtime.price = price;

  await showtime.save();
  return getShowtime(showtime.id);
}

async function cancelShowtime(id) {
  checkId(id);
  const showtime = await Showtime.findById(id);
  if (!showtime) throw httpError(404, 'Showtime not found');
  showtime.status = 'cancelled'; // soft delete: the record stays for history
  await showtime.save();
  // Its bookings are cancelled too, and any seat holds removed
  await Booking.updateMany(
    { showtime: showtime.id, status: 'confirmed' },
    { status: 'cancelled', cancelReason: 'Showtime cancelled by the cinema' }
  );
  await SeatHold.deleteMany({ showtime: showtime.id });
  return getShowtime(showtime.id);
}

// Seat map for one showtime: every seat with its status (#3)
// status: free | blocked | booked | held (mine: true when the logged-in user holds it)
async function getSeatMap(id, userId) {
  const showtime = await getShowtime(id);
  if (showtime.status === 'cancelled') throw httpError(410, 'This showtime has been cancelled');

  const hall = await Hall.findById(showtime.hall._id);
  const blocked = new Set(hall.blockedSeats);
  const holds = await SeatHold.find({ showtime: showtime.id, expiresAt: { $gt: new Date() } });
  const holdFor = new Map(holds.map((h) => [h.seatId, h]));
  const bookings = await Booking.find({ showtime: showtime.id, status: 'confirmed' }, 'seats');
  const booked = new Set(bookings.flatMap((b) => b.seats));

  const seats = allSeatIds(hall.rows, hall.seatsPerRow).map((seatId) => {
    if (blocked.has(seatId)) return { id: seatId, status: 'blocked' };
    if (booked.has(seatId)) return { id: seatId, status: 'booked' };
    const hold = holdFor.get(seatId);
    if (hold) {
      // Your own holds include when they run out, so the page can show a countdown
      if (String(hold.user) === userId) return { id: seatId, status: 'held', mine: true, expiresAt: hold.expiresAt };
      return { id: seatId, status: 'held', mine: false };
    }
    return { id: seatId, status: 'free' };
  });

  return { showtimeId: showtime.id, rows: hall.rows, seatsPerRow: hall.seatsPerRow, seats };
}

// Used by movies and halls: are there shows still to come?
async function hasUpcomingShowtimes(filter) {
  const count = await Showtime.countDocuments({ ...filter, status: 'scheduled', startTime: { $gte: new Date() } });
  return count > 0;
}

module.exports = {
  listShowtimes,
  getShowtime,
  createShowtime,
  updateShowtime,
  cancelShowtime,
  getSeatMap,
  hasUpcomingShowtimes,
  CLEANING_MINUTES,
};
