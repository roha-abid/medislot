const Medication = require('../models/Medication');
const Prescription = require('../models/Prescription');
const DoseLog = require('../models/DoseLog');
const RefillRequest = require('../models/RefillRequest');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { asyncHandler, sendSuccess, getPagination, buildMeta } = require('../utils/helpers');
const { assertCanViewPatient } = require('../services/accessService');
const { markOverdueDoses } = require('../services/doseService');
const { regenerateFutureDoses } = require('../services/scheduleService');

// GET /api/medications?status=&patientId=&page=&limit=
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.user.role === 'patient') {
    filter.patient = req.user._id;
  } else {
    if (!req.query.patientId) throw ApiError.badRequest('patientId is required', [{ field: 'patientId', message: 'patientId is required' }]);
    await assertCanViewPatient(req.user, req.query.patientId);
    filter.patient = req.query.patientId;
    if (req.user.role === 'doctor') {
      const rxIds = await Prescription.find({ doctor: req.user._id, patient: req.query.patientId }).distinct('_id');
      filter.prescription = { $in: rxIds }; // a doctor only sees the medicines they prescribed
    }
  }
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    Medication.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Medication.countDocuments(filter),
  ]);
  sendSuccess(res, items, 'Medicines loaded', 200, buildMeta(page, limit, total));
});

async function loadViewable(req) {
  const med = await Medication.findById(req.params.id);
  if (!med) throw ApiError.notFound('Medicine not found');
  await assertCanViewPatient(req.user, med.patient);
  if (req.user.role === 'doctor') {
    const rx = await Prescription.exists({ _id: med.prescription, doctor: req.user._id });
    if (!rx) throw ApiError.forbidden('This medicine was prescribed by another doctor');
  }
  return med;
}

// GET /api/medications/:id
exports.getOne = asyncHandler(async (req, res) => sendSuccess(res, await loadViewable(req)));

// PATCH /api/medications/:id   body: { status?: 'active'|'paused'|'stopped'|'completed', instructions?, refillThresholdDays? }
exports.update = asyncHandler(async (req, res) => {
  const med = await loadViewable(req);
  const { status, instructions, refillThresholdDays } = req.body;
  if (instructions !== undefined) med.instructions = instructions;
  if (refillThresholdDays !== undefined) med.refillThresholdDays = refillThresholdDays;

  if (status && status !== med.status) {
    if (['stopped', 'completed'].includes(med.status)) throw ApiError.conflict(`This medicine is already ${med.status}`);
    if (status === 'active') {
      // resume a paused medicine: create the future doses again
      const patient = await User.findById(med.patient).select('timezone');
      med.status = 'active';
      await regenerateFutureDoses(med, patient.timezone);
    } else {
      // pause / stop / complete: overdue doses are counted first, then future doses are removed
      await markOverdueDoses(med.patient);
      await DoseLog.deleteMany({ medication: med._id, status: 'pending' });
      await RefillRequest.updateMany({ medication: med._id, status: 'pending' }, { status: 'rejected', doctorNote: `Medicine ${status}`, resolvedAt: new Date() });
      med.status = status;
    }
  }
  await med.save();
  sendSuccess(res, med, 'Medicine updated');
});
