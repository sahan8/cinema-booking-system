const mongoose = require('mongoose');

const movieSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true },
    description: { type: String, trim: true, default: '' },
    genres: { type: [String], default: [] },
    durationMins: {
      type: Number,
      required: [true, 'Duration is required'],
      min: [1, 'Duration must be at least 1 minute'],
    },
    posterUrl: { type: String, trim: true, default: '' },
    releaseDate: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Movie', movieSchema);
