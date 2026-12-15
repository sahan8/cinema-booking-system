const mongoose = require('mongoose');

// A seat a customer has picked but not booked yet. It lasts a few minutes.
const seatHoldSchema = new mongoose.Schema(
  {
    showtime: { type: mongoose.Schema.Types.ObjectId, ref: 'Showtime', required: true },
    seatId: { type: String, required: true }, // e.g. "C5"
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// The key rule: one hold per seat per showtime. If two customers click the same
// seat at the same moment, MongoDB accepts the first insert and rejects the second
// with a duplicate-key error. The database prevents double holds, not app code.
seatHoldSchema.index({ showtime: 1, seatId: 1 }, { unique: true });

// Used by the expiry job to find old holds quickly
seatHoldSchema.index({ expiresAt: 1 });

module.exports = mongoose.model('SeatHold', seatHoldSchema);
