const RefillRequest = require('../models/RefillRequest');
const { asyncHandler, sendSuccess, getPagination, buildMeta } = require('../utils/helpers');
const { createManualRefill, approveRefill, rejectRefill } = require('../services/refillService');

// POST /api/refills   body: { medicationId }
exports.create = asyncHandler(async (req, res) => {
  const request = await createManualRefill(req.user, req.body.medicationId);
  sendSuccess(res, request, 'Refill request sent to your doctor', 201);
});

// GET /api/refills?status=&page=&limit=
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = req.user.role === 'doctor' ? { doctor: req.user._id } : { patient: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    RefillRequest.find(filter)
      .sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('medication', 'name dosage remainingQuantity unitsPerDose frequencyPerDay')
      .populate('patient', 'name email'),
    RefillRequest.countDocuments(filter),
  ]);
  sendSuccess(res, items, 'Refill requests loaded', 200, buildMeta(page, limit, total));
});

// PATCH /api/refills/:id/approve   body: { quantity, doctorNote? }
exports.approve = asyncHandler(async (req, res) => {
  const result = await approveRefill(req.params.id, req.user, req.body.quantity, req.body.doctorNote);
  sendSuccess(res, result, 'Refill approved and schedule extended');
});

// PATCH /api/refills/:id/reject   body: { doctorNote }
exports.reject = asyncHandler(async (req, res) => {
  sendSuccess(res, await rejectRefill(req.params.id, req.user, req.body.doctorNote), 'Refill rejected');
});
