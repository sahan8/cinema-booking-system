const mongoose = require('mongoose');
const User = require('../models/User');
const { httpError } = require('./authService');

// What an admin sees about a user (never the password hash)
function toAdminView(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

async function updateProfile(userId, { name }) {
  const user = await User.findById(userId);
  if (!user) throw httpError(404, 'User not found');

  user.name = name.trim();
  await user.save();
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

async function listUsers() {
  const users = await User.find().sort({ createdAt: -1 });
  return users.map(toAdminView);
}

async function setStatus(adminId, userId, isActive) {
  if (!mongoose.isValidObjectId(userId)) throw httpError(400, 'Invalid user id');
  if (adminId === userId) throw httpError(400, 'You cannot change your own account status');

  const user = await User.findById(userId);
  if (!user) throw httpError(404, 'User not found');

  user.isActive = isActive;
  await user.save();
  return toAdminView(user);
}

module.exports = { updateProfile, listUsers, setStatus };
