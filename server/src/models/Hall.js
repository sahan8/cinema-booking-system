const mongoose = require('mongoose');

const hallSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, unique: true },
    // Number of rows; rows are lettered A, B, C ... so at most 26
    rows: {
      type: Number,
      required: [true, 'Rows is required'],
      min: [1, 'A hall needs at least 1 row'],
      max: [26, 'A hall can have at most 26 rows (A to Z)'],
    },
    seatsPerRow: {
      type: Number,
      required: [true, 'Seats per row is required'],
      min: [1, 'A row needs at least 1 seat'],
      max: [40, 'A row can have at most 40 seats'],
    },
    // Seats that can never be booked, e.g. ['A1', 'C7'] (a pillar, a broken seat)
    blockedSeats: { type: [String], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Hall', hallSchema);
