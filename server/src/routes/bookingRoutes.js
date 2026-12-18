const express = require('express');
const { create, mine, get, cancel, verify } = require('../controllers/bookingController');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth); // every booking route needs a logged-in user

router.post('/', create);                       // #5 confirm a booking from held seats
router.get('/me', mine);                        // #11 booking history
router.post('/verify', requireAdmin, verify);   // #16 check a ticket at the entrance
router.get('/:id', get);                        // #5 one booking (owner or admin)
router.patch('/:id/cancel', cancel);            // #13 cancel an upcoming booking

module.exports = router;
