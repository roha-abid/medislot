const rateLimit = require('express-rate-limit');

// Limits login/register attempts (returns 429 in our common JSON format).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'production' ? 30 : 500, // strict in production, relaxed for local testing
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in 15 minutes.' },
});

module.exports = { authLimiter };
