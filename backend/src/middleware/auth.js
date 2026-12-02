const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');

// protect: checks the JWT and loads the user from the database on EVERY request,
// so a deactivated user or a changed role is blocked at once.
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) throw ApiError.unauthorized('Login required: token missing');
  const token = header.slice(7).trim();

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    throw ApiError.unauthorized(err.name === 'TokenExpiredError' ? 'Token expired, please log in again' : 'Invalid token');
  }

  const user = await User.findById(payload.id);
  if (!user) throw ApiError.unauthorized('User no longer exists');
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');
  req.user = user;
  next();
});

// authorize('doctor', 'admin'): the user must have one of these roles.
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(ApiError.forbidden(`Role '${req.user ? req.user.role : 'none'}' cannot access this resource`));
  }
  next();
};

// Doctors must be verified by an admin before they can use doctor features.
const requireVerifiedDoctor = (req, res, next) => {
  if (req.user.role === 'doctor' && !req.user.isVerified) {
    return next(ApiError.forbidden('Your doctor account is waiting for admin verification'));
  }
  next();
};

const doctorOnly = [authorize('doctor'), requireVerifiedDoctor];

module.exports = { protect, authorize, requireVerifiedDoctor, doctorOnly };
