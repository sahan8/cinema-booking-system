const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    showtime: { type: mongoose.Schema.Types.ObjectId, ref: 'Showtime', required: true },
    seats: { type: [String], required: true }, // e.g. ['C5', 'C6']
    totalPrice: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
    // Short random code shown as a QR e-ticket and checked at the entrance (#5, #16)
    ticketCode: { type: String, required: true, unique: true },
    checkedInAt: { type: Date, default: null },
    cancelReason: { type: String, default: '' },
  },
  { timestamps: true }
);

// No double booking: a seat can be in only one CONFIRMED booking per showtime.
// On an array field MongoDB indexes every seat, so this unique index covers each seat.
// Cancelled bookings are left out, so a cancelled seat can be booked again.
bookingSchema.index(
  { showtime: 1, seats: 1 },
  { unique: true, partialFilterExpression: { status: 'confirmed' } }
);
bookingSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Booking', bookingSchema);
