const userService = require('../services/userService');
const { httpError } = require('../services/authService');

async function updateMe(req, res, next) {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) throw httpError(400, 'Name is required');

    const user = await userService.updateProfile(req.user.id, { name });
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const users = await userService.listUsers();
    res.json({ users });
  } catch (err) {
    next(err);
  }
}

async function setStatus(req, res, next) {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') throw httpError(400, 'isActive must be true or false');

    const user = await userService.setStatus(req.user.id, req.params.id, isActive);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

module.exports = { updateMe, list, setStatus };
