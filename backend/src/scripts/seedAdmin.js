// Creates the first admin account ONCE. Usage: npm run seed:admin
// Reads ADMIN_EMAIL and ADMIN_PASSWORD from .env. Admins cannot register from the website.
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

(async () => {
  try {
    const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first');
    if (ADMIN_PASSWORD.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters');
    await connectDB();
    const existing = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
    if (existing) {
      console.log('Admin already exists:', existing.email);
    } else {
      await User.create({ name: 'MediSlot Admin', email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
      console.log('Admin created:', ADMIN_EMAIL.toLowerCase());
    }
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
