const { removeExpiredHolds } = require('../services/seatHoldService');
const { broadcastSeat } = require('../sockets/io');

const INTERVAL_MS = 30 * 1000; // every 30 seconds

// One run: delete expired holds and tell viewers those seats are free again
async function runHoldExpiry(now = new Date()) {
  const freed = await removeExpiredHolds(now);
  for (const { showtimeId, seatId } of freed) {
    broadcastSeat(showtimeId, 'seat:released', { seatId });
  }
  return freed;
}

// Runs every 30 seconds until stopped. Returns a function that stops it.
function startHoldExpiryJob(intervalMs = INTERVAL_MS) {
  const timer = setInterval(() => {
    runHoldExpiry().catch((err) => console.error('Hold expiry job failed:', err.message));
  }, intervalMs);
  timer.unref(); // don't keep the process alive just for this timer
  return () => clearInterval(timer);
}

module.exports = { runHoldExpiry, startHoldExpiryJob };
