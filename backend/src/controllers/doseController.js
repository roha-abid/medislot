const DoseLog = require('../models/DoseLog');
const Prescription = require('../models/Prescription');
const Medication = require('../models/Medication');
const ApiError = require('../utils/ApiError');
const { asyncHandler, sendSuccess, getPagination, buildMeta } = require('../utils/helpers');
const { assertCanViewPatient } = require('../services/accessService');
const { getTodayDoses, takeDose, markOverdueDoses } = require('../services/doseService');

// GET /api/doses/today
exports.today = asyncHandler(async (req, res) => {
  sendSuccess(res, await getTodayDoses(req.user), "Today's doses loaded");
});

// GET /api/doses?from=&to=&medication=&status=&patientId=&page=&limit=
exports.history = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  let patientId = req.user._id;
  if (req.user.role !== 'patient') {
    if (!req.query.patientId) throw ApiError.badRequest('patientId is required', [{ field: 'patientId', message: 'patientId is required' }]);
    await assertCanViewPatient(req.user, req.query.patientId);
    patientId = req.query.patientId;
  }
  await markOverdueDoses(patientId);
  const filter = { patient: patientId };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.medication) filter.medication = req.query.medication;
  if (req.query.from || req.query.to) {
    filter.scheduledAt = {};
    if (req.query.from) filter.scheduledAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.scheduledAt.$lte = new Date(req.query.to);
  }
  if (req.user.role === 'doctor') {
    const meds = await Prescription.find({ doctor: req.user._id, patient: patientId }).distinct('_id');
    const medIds = await Medication.find({ prescription: { $in: meds } }).distinct('_id');
    filter.medication = filter.medication ? { $in: medIds.filter((id) => String(id) === String(filter.medication)) } : { $in: medIds };
  }
  const [items, total] = await Promise.all([
    DoseLog.find(filter).sort({ scheduledAt: -1 }).skip(skip).limit(limit).populate('medication', 'name dosage'),
    DoseLog.countDocuments(filter),
  ]);
  sendSuccess(res, items, 'Dose history loaded', 200, buildMeta(page, limit, total));
});

// PATCH /api/doses/:id/take
exports.take = asyncHandler(async (req, res) => {
  const result = await takeDose(req.user, req.params.id);
  sendSuccess(res, result, 'Dose marked as taken');
});
