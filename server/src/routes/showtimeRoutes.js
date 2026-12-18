const express = require('express');
const { list, get, seats, create, update, cancel } = require('../controllers/showtimeController');
const { requireAuth, requireAdmin, optionalAuth } = require('../middleware/auth');
const { forShowtime } = require('../controllers/bookingController');

const router = express.Router();

// Public: browse showtimes and see the seat map (#2, #3, #12)
router.get('/', list);
router.get('/:id', get);
router.get('/:id/seats', optionalAuth, seats);

// Admin only: create, edit and cancel showtimes (#8, #9)
router.post('/', requireAuth, requireAdmin, create);
router.put('/:id', requireAuth, requireAdmin, update);
router.patch('/:id/cancel', requireAuth, requireAdmin, cancel);
router.get('/:id/bookings', requireAuth, requireAdmin, forShowtime); // #15

module.exports = router;
