// Keeps a reference to the Socket.IO server so other parts of the app
// (the expiry job now, bookings later) can broadcast seat changes.
let ioInstance = null;

function setIO(io) {
  ioInstance = io;
}

function getIO() {
  return ioInstance;
}

function roomFor(showtimeId) {
  return `showtime:${showtimeId}`;
}

// Tell everyone watching a showtime that a seat changed
function broadcastSeat(showtimeId, event, payload) {
  if (ioInstance) ioInstance.to(roomFor(showtimeId)).emit(event, payload);
}

module.exports = { setIO, getIO, roomFor, broadcastSeat };
