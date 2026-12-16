const socketAuth = require('./socketAuth');
const registerSeatHandlers = require('./seatHandlers');
const { setIO } = require('./io');

// Wires up Socket.IO: JWT check on connect, then the live seat events
function initSockets(io) {
  setIO(io);
  io.use(socketAuth);
  io.on('connection', (socket) => {
    registerSeatHandlers(io, socket);
  });
}

module.exports = initSockets;
