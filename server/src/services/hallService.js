const mongoose = require('mongoose');
const Hall = require('../models/Hall');
const { httpError } = require('./authService');
const { hasUpcomingShowtimes } = require('./showtimeService');
const { allSeatIds, isValidSeat } = require('./seatLayout');

const EDITABLE_FIELDS = ['name', 'rows', 'seatsPerRow', 'blockedSeats'];

function pickEditable(data) {
  const result = {};
  for (const field of EDITABLE_FIELDS) {
    if (data[field] !== undefined) result[field] = data[field];
  }
  return result;
}

function checkId(id) {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, 'Invalid hall id');
}

// Blocked seats must be real seats in this hall, e.g. no "Z99" in a 5-row hall
function checkBlockedSeats({ rows, seatsPerRow, blockedSeats = [] }) {
  const unique = [...new Set(blockedSeats.map((s) => String(s).toUpperCase()))];
  const bad = unique.filter((seat) => !isValidSeat(seat, rows, seatsPerRow));
  if (bad.length > 0) throw httpError(400, `Seats not in this hall: ${bad.join(', ')}`);
  return unique;
}

// Adds the full seat list so the frontend can draw the seat map
function withSeatMap(hall) {
  const data = hall.toObject();
  data.seats = allSeatIds(hall.rows, hall.seatsPerRow);
  return data;
}

async function listHalls() {
  const halls = await Hall.find().sort({ name: 1 });
  return halls.map(withSeatMap);
}

async function getHall(id) {
  checkId(id);
  const hall = await Hall.findById(id);
  if (!hall) throw httpError(404, 'Hall not found');
  return withSeatMap(hall);
}

async function createHall(data) {
  const fields = pickEditable(data);
  fields.blockedSeats = checkBlockedSeats(fields);
  const hall = await Hall.create(fields);
  return withSeatMap(hall);
}

async function updateHall(id, data) {
  checkId(id);
  const hall = await Hall.findById(id);
  if (!hall) throw httpError(404, 'Hall not found');

  Object.assign(hall, pickEditable(data));
  // Re-check blocked seats against the (possibly new) size
  hall.blockedSeats = checkBlockedSeats(hall);
  await hall.save();
  return withSeatMap(hall);
}

async function deleteHall(id) {
  checkId(id);
  if (await hasUpcomingShowtimes({ hall: id })) {
    throw httpError(409, 'This hall has upcoming showtimes. Cancel them first.');
  }
  const hall = await Hall.findByIdAndDelete(id);
  if (!hall) throw httpError(404, 'Hall not found');
}

module.exports = { listHalls, getHall, createHall, updateHall, deleteHall };
