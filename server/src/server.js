require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const connectDB = require('./config/db');
const initSockets = require('./sockets');
const { startHoldExpiryJob } = require('./jobs/holdExpiryJob');

const PORT = process.env.PORT || 5000;
const httpServer = http.createServer(app); // Express and Socket.IO share one server
const io = new Server(httpServer);

initSockets(io);

connectDB()
  .then(() => {
    startHoldExpiryJob();
    httpServer.listen(PORT, () => console.log(`API running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
