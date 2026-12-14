const mongoose = require('mongoose');
const Movie = require('../models/Movie');
const { httpError } = require('./authService');
const { hasUpcomingShowtimes } = require('./showtimeService');

// Only these fields can be set from a request (stops clients setting anything else)
const EDITABLE_FIELDS = ['title', 'description', 'genres', 'durationMins', 'posterUrl', 'releaseDate'];

function pickEditable(data) {
  const result = {};
  for (const field of EDITABLE_FIELDS) {
    if (data[field] !== undefined) result[field] = data[field];
  }
  return result;
}

function checkId(id) {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, 'Invalid movie id');
}

async function listMovies({ genre } = {}) {
  const filter = {};
  // Case-insensitive exact match on one genre, e.g. ?genre=drama
  if (genre) filter.genres = new RegExp(`^${genre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  return Movie.find(filter).sort({ releaseDate: -1, title: 1 });
}

async function getMovie(id) {
  checkId(id);
  const movie = await Movie.findById(id);
  if (!movie) throw httpError(404, 'Movie not found');
  return movie;
}

async function createMovie(data) {
  return Movie.create(pickEditable(data));
}

async function updateMovie(id, data) {
  checkId(id);
  const movie = await Movie.findByIdAndUpdate(id, pickEditable(data), {
    returnDocument: 'after', // return the updated movie
    runValidators: true, // apply the schema rules on update too
  });
  if (!movie) throw httpError(404, 'Movie not found');
  return movie;
}

async function deleteMovie(id) {
  checkId(id);
  if (await hasUpcomingShowtimes({ movie: id })) {
    throw httpError(409, 'This movie has upcoming showtimes. Cancel them first.');
  }
  const movie = await Movie.findByIdAndDelete(id);
  if (!movie) throw httpError(404, 'Movie not found');
}

module.exports = { listMovies, getMovie, createMovie, updateMovie, deleteMovie };
