const Prescription = require('../models/Prescription');
const User = require('../models/User');
const { asyncHandler, sendSuccess } = require('../utils/helpers');
const { assertCanViewPatient } = require('../services/accessService');
const { getAdherence, getSummaryForPatients, getActiveWarnings } = require('../services/adherenceService');

const rangeFrom = (q) => ({ days: q.days, from: q.from, to: q.to });

// GET /api/adherence/me?days=30
exports.mine = asyncHandler(async (req, res) => {
  const [adherence, warnings] = await Promise.all([getAdherence(req.user._id, rangeFrom(req.query)), getActiveWarnings(req.user._id)]);
  sendSuccess(res, { ...adherence, warnings });
});

// GET /api/adherence/patients   (doctor: summary of own patients)
exports.patients = asyncHandler(async (req, res) => {
  const ids = await Prescription.find({ doctor: req.user._id }).distinct('patient');
  const [users, summaries] = await Promise.all([User.find({ _id: { $in: ids } }).select('name email'), getSummaryForPatients(ids, Number(req.query.days) || 30)]);
  const byId = Object.fromEntries(summaries.map((s) => [String(s.patientId), s]));
  sendSuccess(res, users.map((u) => ({ patient: u, ...byId[String(u._id)] })));
});

// GET /api/adherence/patients/:patientId   (doctor who prescribed, or linked caregiver)
exports.patientDetail = asyncHandler(async (req, res) => {
  await assertCanViewPatient(req.user, req.params.patientId);
  const [patient, adherence, warnings] = await Promise.all([
    User.findById(req.params.patientId).select('name email'),
    getAdherence(req.params.patientId, rangeFrom(req.query)),
    getActiveWarnings(req.params.patientId),
  ]);
  sendSuccess(res, { patient, ...adherence, warnings });
});
