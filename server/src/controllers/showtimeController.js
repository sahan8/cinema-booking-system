const showtimeService = require('../services/showtimeService');

function handle(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (err) {
      next(err);
    }
  };
}

const list = handle(async (req, res) => {
  const showtimes = await showtimeService.listShowtimes({ movieId: req.query.movieId, date: req.query.date });
  res.json({ showtimes });
});

const get = handle(async (req, res) => {
  res.json({ showtime: await showtimeService.getShowtime(req.params.id) });
});

const seats = handle(async (req, res) => {
  res.json(await showtimeService.getSeatMap(req.params.id, req.user?.id));
});

const create = handle(async (req, res) => {
  res.status(201).json({ showtime: await showtimeService.createShowtime(req.body) });
});

const update = handle(async (req, res) => {
  res.json({ showtime: await showtimeService.updateShowtime(req.params.id, req.body) });
});

const cancel = handle(async (req, res) => {
  res.json({ showtime: await showtimeService.cancelShowtime(req.params.id) });
});

module.exports = { list, get, seats, create, update, cancel };
