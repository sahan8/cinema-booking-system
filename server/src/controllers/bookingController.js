const bookingService = require('../services/bookingService');

function handle(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (err) {
      next(err);
    }
  };
}

const create = handle(async (req, res) => {
  const { showtimeId, seats } = req.body;
  const booking = await bookingService.createBooking({ userId: req.user.id, showtimeId, seatIds: seats });
  res.status(201).json({ booking });
});

const mine = handle(async (req, res) => {
  res.json({ bookings: await bookingService.listMyBookings(req.user.id) });
});

const get = handle(async (req, res) => {
  res.json({ booking: await bookingService.getBooking(req.params.id, req.user) });
});

const cancel = handle(async (req, res) => {
  res.json({ booking: await bookingService.cancelBooking(req.params.id, req.user) });
});

const forShowtime = handle(async (req, res) => {
  res.json({ bookings: await bookingService.listForShowtime(req.params.id) });
});

const verify = handle(async (req, res) => {
  res.json(await bookingService.verifyTicket(req.body.ticketCode));
});

module.exports = { create, mine, get, cancel, forShowtime, verify };
