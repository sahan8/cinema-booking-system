const movieService = require('../services/movieService');

async function list(req, res, next) {
  try {
    const movies = await movieService.listMovies({ genre: req.query.genre });
    res.json({ movies });
  } catch (err) {
    next(err);
  }
}

async function get(req, res, next) {
  try {
    const movie = await movieService.getMovie(req.params.id);
    res.json({ movie });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const movie = await movieService.createMovie(req.body);
    res.status(201).json({ movie });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const movie = await movieService.updateMovie(req.params.id, req.body);
    res.json({ movie });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await movieService.deleteMovie(req.params.id);
    res.json({ message: 'Movie deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, get, create, update, remove };
