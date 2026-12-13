const express = require('express');
const { updateMe, list, setStatus } = require('../controllers/userController');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth); // every /api/users route needs a logged-in user

router.put('/me', updateMe);                              // #14 update own profile
router.get('/', requireAdmin, list);                      // #17 admin: list users
router.patch('/:id/status', requireAdmin, setStatus);     // #17 admin: disable or enable

module.exports = router;
