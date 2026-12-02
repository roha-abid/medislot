const User = require('../models/User');
const Prescription = require('../models/Prescription');
const DoseLog = require('../models/DoseLog');
const RefillRequest = require('../models/RefillRequest');
const ApiError = require('../utils/ApiError');
const { asyncHandler, sendSuccess, getPagination, buildMeta, escapeRegex } = require('../utils/helpers');
const { notify } = require('../services/notificationService');

// GET /api/admin/users?search=&role=&isVerified=&isActive=&page=&limit=
exports.listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.isVerified !== undefined) filter.isVerified = req.query.isVerified === 'true';
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search).slice(0, 60)), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  sendSuccess(res, users, 'Users loaded', 200, buildMeta(page, limit, total));
});

// PATCH /api/admin/users/:id/verify
exports.verifyDoctor = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (user.role !== 'doctor') throw ApiError.badRequest('Only doctor accounts can be verified');
  user.isVerified = true;
  await user.save();
  await notify(user._id, 'doctor_verified', 'Your doctor account has been verified. You can now write prescriptions.');
  sendSuccess(res, user, 'Doctor verified');
});

// PATCH /api/admin/users/:id/status   body: { isActive: true|false }
exports.setStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (String(user._id) === String(req.user._id)) throw ApiError.badRequest('You cannot deactivate your own account');
  if (user.role === 'admin') throw ApiError.forbidden('Admin accounts cannot be changed here');
  user.isActive = req.body.isActive;
  await user.save();
  sendSuccess(res, user, user.isActive ? 'User activated' : 'User deactivated');
});

// GET /api/admin/stats  (counts only - no patient dose records)
exports.stats = asyncHandler(async (req, res) => {
  const [usersByRole, unverifiedDoctors, inactiveUsers, activePrescriptions, doseStatus, pendingRefills] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    User.countDocuments({ role: 'doctor', isVerified: false }),
    User.countDocuments({ isActive: false }),
    Prescription.countDocuments({ status: 'active' }),
    DoseLog.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    RefillRequest.countDocuments({ status: 'pending' }),
  ]);
  const toMap = (rows) => rows.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {});
  sendSuccess(res, {
    users: { total: usersByRole.reduce((s, r) => s + r.count, 0), byRole: toMap(usersByRole), unverifiedDoctors, inactive: inactiveUsers },
    activePrescriptions,
    doses: { pending: 0, taken: 0, missed: 0, ...toMap(doseStatus) },
    pendingRefills,
  });
});
