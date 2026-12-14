const hallService = require('../services/hallService');

async function list(req, res, next) {
  try {
    res.json({ halls: await hallService.listHalls() });
  } catch (err) {
    next(err);
  }
}

async function get(req, res, next) {
  try {
    res.json({ hall: await hallService.getHall(req.params.id) });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    res.status(201).json({ hall: await hallService.createHall(req.body) });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    res.json({ hall: await hallService.updateHall(req.params.id, req.body) });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await hallService.deleteHall(req.params.id);
    res.json({ message: 'Hall deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, get, create, update, remove };
