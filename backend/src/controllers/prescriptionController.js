const { DateTime } = require('luxon');
const Prescription = require('../models/Prescription');
const Medication = require('../models/Medication');
const DoseLog = require('../models/DoseLog');
const RefillRequest = require('../models/RefillRequest');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { asyncHandler, sendSuccess, getPagination, buildMeta } = require('../utils/helpers');
const { validateMedicationInput, createMedicationWithSchedule } = require('../services/scheduleService');
const { markOverdueDoses } = require('../services/doseService');

async function cleanupPrescription(id) {
  const meds = await Medication.find({ prescription: id }).select('_id');
  await DoseLog.deleteMany({ medication: { $in: meds.map((m) => m._id) } });
  await Medication.deleteMany({ prescription: id });
  await Prescription.deleteOne({ _id: id });
}

// POST /api/prescriptions   body: { patientId, diagnosis, notes, startDate, medications: [...] }
exports.create = asyncHandler(async (req, res) => {
  const { patientId, diagnosis, notes, medications } = req.body;
  const patient = await User.findOne({ _id: patientId, role: 'patient', isActive: true });
  if (!patient) throw ApiError.notFound('Patient not found');

  // validate EVERY medicine before writing anything to the database
  const allErrors = [];
  medications.forEach((m, i) => validateMedicationInput(m).forEach((e) => allErrors.push({ field: `medications[${i}].${e.field}`, message: e.message })));
  if (allErrors.length) throw ApiError.badRequest('Validation failed', allErrors);

  const startDate = req.body.startDate ? DateTime.fromISO(req.body.startDate, { zone: patient.timezone }).startOf('day') : DateTime.now().setZone(patient.timezone).startOf('day');
  if (!startDate.isValid) throw ApiError.badRequest('Validation failed', [{ field: 'startDate', message: 'Invalid start date' }]);

  const prescription = await Prescription.create({ patient: patient._id, doctor: req.user._id, diagnosis, notes, startDate: startDate.toJSDate() });
  const created = [];
  try {
    for (const input of medications) {
      created.push(await createMedicationWithSchedule({ prescription, patient, input, startDate: startDate.toJSDate() }));
    }
  } catch (err) {
    await cleanupPrescription(prescription._id);
    throw err;
  }
  sendSuccess(res, { prescription, medications: created }, 'Prescription created and dose schedule generated', 201);
});

// GET /api/prescriptions?status=&page=&limit=
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = req.user.role === 'doctor' ? { doctor: req.user._id } : { patient: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    Prescription.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('patient', 'name email').populate('doctor', 'name specialization'),
    Prescription.countDocuments(filter),
  ]);
  const counts = await Medication.aggregate([{ $match: { prescription: { $in: items.map((p) => p._id) } } }, { $group: { _id: '$prescription', count: { $sum: 1 } } }]);
  const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  const data = items.map((p) => ({ ...p.toObject(), medicationCount: countMap[String(p._id)] || 0 }));
  sendSuccess(res, data, 'Prescriptions loaded', 200, buildMeta(page, limit, total));
});

async function loadOwned(req) {
  const rx = await Prescription.findById(req.params.id).populate('patient', 'name email timezone').populate('doctor', 'name specialization');
  if (!rx) throw ApiError.notFound('Prescription not found');
  const ownerField = req.user.role === 'doctor' ? 'doctor' : 'patient';
  const ownerId = rx[ownerField]._id || rx[ownerField];
  if (!['doctor', 'patient'].includes(req.user.role) || String(ownerId) !== String(req.user._id)) throw ApiError.notFound('Prescription not found');
  return rx;
}

// GET /api/prescriptions/:id
exports.getOne = asyncHandler(async (req, res) => {
  const rx = await loadOwned(req);
  const medications = await Medication.find({ prescription: rx._id });
  sendSuccess(res, { prescription: rx, medications });
});

// PATCH /api/prescriptions/:id   body: { notes?, diagnosis?, status?: 'cancelled'|'completed' }
exports.update = asyncHandler(async (req, res) => {
  const rx = await loadOwned(req);
  if (req.user.role !== 'doctor') throw ApiError.forbidden();
  const { notes, diagnosis, status } = req.body;
  if (status && rx.status !== 'active') throw ApiError.conflict(`Prescription is already ${rx.status}`);
  if (notes !== undefined) rx.notes = notes;
  if (diagnosis !== undefined) rx.diagnosis = diagnosis;
  if (status) {
    rx.status = status;
    const medStatus = status === 'cancelled' ? 'stopped' : 'completed';
    const meds = await Medication.find({ prescription: rx._id, status: { $in: ['active', 'paused'] } });
    for (const m of meds) {
      await markOverdueDoses(m.patient);
      await DoseLog.deleteMany({ medication: m._id, status: 'pending' }); // future doses removed
      await RefillRequest.updateMany({ medication: m._id, status: 'pending' }, { status: 'rejected', doctorNote: `Prescription ${status}`, resolvedAt: new Date() });
      m.status = medStatus;
      await m.save();
    }
  }
  await rx.save();
  sendSuccess(res, rx, 'Prescription updated');
});

// POST /api/prescriptions/:id/medications
exports.addMedication = asyncHandler(async (req, res) => {
  const rx = await loadOwned(req);
  if (rx.status !== 'active') throw ApiError.conflict('Medicines can only be added to an active prescription');
  const patient = await User.findById(rx.patient._id);
  const startDate = req.body.startDate
    ? DateTime.fromISO(req.body.startDate, { zone: patient.timezone }).startOf('day')
    : DateTime.now().setZone(patient.timezone).startOf('day');
  const medication = await createMedicationWithSchedule({ prescription: rx, patient, input: req.body, startDate: startDate.toJSDate() });
  sendSuccess(res, medication, 'Medicine added and schedule generated', 201);
});
