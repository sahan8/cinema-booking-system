const authService = require('../services/authService');
const { httpError } = authService;

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      throw httpError(400, 'Name, email and password are required');
    }
    if (password.length < 8) {
      throw httpError(400, 'Password must be at least 8 characters');
    }
    const user = await authService.register({ name, email, password });
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      throw httpError(400, 'Email and password are required');
    }
    const result = await authService.login({ email, password });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

function me(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, me };