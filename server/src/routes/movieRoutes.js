const express = require('express');
const { list, get, create, update, remove } = require('../controllers/movieController');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Public: anyone can browse movies (#2, #18)
router.get('/', list);
router.get('/:id', get);

// Admin only: manage movies (#6)
router.post('/', requireAuth, requireAdmin, create);
router.put('/:id', requireAuth, requireAdmin, update);
router.delete('/:id', requireAuth, requireAdmin, remove);

module.exports = router;
