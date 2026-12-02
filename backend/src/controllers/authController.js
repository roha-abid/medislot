const jwt = require('jsonwebtoken');
const { DateTime } = require('luxon');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { asyncHandler, sendSuccess } = require('../utils/helpers');

const signToken = (user) => jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

const assertTimezone = (tz) => {
  if (!DateTime.now().setZone(tz).isValid) throw ApiError.badRequest('Validation failed', [{ field: 'timezone', message: 'Invalid timezone' }]);
};

// POST /api/auth/register  (patient, doctor or caregiver only - admins come from the seed script)
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, specialization, licenseNumber, timezone } = req.body;
  if (timezone) assertTimezone(timezone);
  if (await User.exists({ email: String(email).toLowerCase() })) throw ApiError.conflict('Email is already registered');
  const user = await User.create({ name, email, password, role, phone, specialization, licenseNumber, timezone });
  const message = role === 'doctor' ? 'Registered. An admin must verify your account before you can write prescriptions.' : 'Registered successfully';
  sendSuccess(res, { token: signToken(user), user }, message, 201);
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email).toLowerCase() }).select('+password');
  if (!user || !(await user.matchPassword(req.body.password))) throw ApiError.unauthorized('Wrong email or password');
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');
  sendSuccess(res, { token: signToken(user), user }, 'Login successful');
});

// GET /api/auth/me
exports.me = asyncHandler(async (req, res) => sendSuccess(res, { user: req.user }));

// PUT /api/auth/profile
exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, timezone } = req.body;
  if (timezone) assertTimezone(timezone);
  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (timezone !== undefined) req.user.timezone = timezone;
  await req.user.save();
  sendSuccess(res, { user: req.user }, 'Profile updated');
});

// PUT /api/auth/change-password
exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(req.body.currentPassword))) throw ApiError.unauthorized('Current password is wrong');
  user.password = req.body.newPassword;
  await user.save();
  sendSuccess(res, null, 'Password changed');
});
