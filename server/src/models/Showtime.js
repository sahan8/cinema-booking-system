const mongoose = require('mongoose');

const showtimeSchema = new mongoose.Schema(
  {
    movie: { type: mongoose.Schema.Types.ObjectId, ref: 'Movie', required: true },
    hall: { type: mongoose.Schema.Types.ObjectId, ref: 'Hall', required: true },
    startTime: { type: Date, required: [true, 'Start time is required'] },
    // Worked out from the movie's length plus cleaning time; used to stop overlaps
    endTime: { type: Date, required: true },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    status: { type: String, enum: ['scheduled', 'cancelled'], default: 'scheduled' },
  },
  { timestamps: true }
);

// Speeds up "what is showing in this hall around this time?"
showtimeSchema.index({ hall: 1, startTime: 1 });

module.exports = mongoose.model('Showtime', showtimeSchema);
