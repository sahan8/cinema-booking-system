const mongoose = require('mongoose');
const seatHolds = require('../services/seatHoldService');
const { roomFor } = require('./io');

// ack may be missing if the client did not ask for a reply
function reply(ack, payload) {
  if (typeof ack === 'function') ack(payload);
}

function fail(ack, err) {
  reply(ack, { ok: false, status: err.status || 500, message: err.status ? err.message : 'Server error' });
}

function registerSeatHandlers(io, socket) {
  // Start watching a showtime's seat map (#3)
  socket.on('showtime:join', ({ showtimeId } = {}, ack) => {
    if (!mongoose.isValidObjectId(showtimeId)) return fail(ack, { status: 400, message: 'Invalid showtime id' });
    socket.join(roomFor(showtimeId));
    reply(ack, { ok: true });
  });

  socket.on('showtime:leave', ({ showtimeId } = {}, ack) => {
    socket.leave(roomFor(showtimeId));
    reply(ack, { ok: true });
  });

  // Hold a seat for 5 minutes (#4). Only the result goes back to the sender;
  // everyone else in the room is told the seat is now held.
  socket.on('seat:hold', async ({ showtimeId, seatId } = {}, ack) => {
    const user = socket.data.user;
    if (!user) return fail(ack, { status: 401, message: 'Log in to choose seats' });
    try {
      const hold = await seatHolds.holdSeat({ showtimeId, seatId, userId: user.id });
      socket.to(roomFor(showtimeId)).emit('seat:held', { seatId: hold.seatId });
      reply(ack, { ok: true, seatId: hold.seatId, expiresAt: hold.expiresAt });
    } catch (err) {
      fail(ack, err);
    }
  });

  // Give a seat back before the 5 minutes are up
  socket.on('seat:unhold', async ({ showtimeId, seatId } = {}, ack) => {
    const user = socket.data.user;
    if (!user) return fail(ack, { status: 401, message: 'Log in to choose seats' });
    try {
      const seat = String(seatId || '').toUpperCase();
      const released = await seatHolds.releaseSeat({ showtimeId, seatId: seat, userId: user.id });
      if (released) socket.to(roomFor(showtimeId)).emit('seat:released', { seatId: seat });
      reply(ack, { ok: true, released });
    } catch (err) {
      fail(ack, err);
    }
  });
}

module.exports = registerSeatHandlers;
