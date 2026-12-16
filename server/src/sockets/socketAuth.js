const jwt = require('jsonwebtoken');

// Runs once when a socket connects (io.use). Same JWT as the REST API,
// sent by the client as io(url, { auth: { token } }).
// - valid token   -> socket.data.user = { id, role }
// - no token      -> guest: can watch seat maps live, but cannot hold seats
// - invalid token -> connection refused
function socketAuth(socket, next) {
  const token = socket.handshake.auth?.token;
  if (!token) {
    socket.data.user = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    socket.data.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    next(new Error('Invalid or expired token'));
  }
}

module.exports = socketAuth;
