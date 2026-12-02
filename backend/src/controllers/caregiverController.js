const CaregiverLink = require('../models/CaregiverLink');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { asyncHandler, sendSuccess } = require('../utils/helpers');
const { notify } = require('../services/notificationService');

// POST /api/caregiver-links   body: { email }   (patient invites a caregiver)
exports.invite = asyncHandler(async (req, res) => {
  const caregiver = await User.findOne({ email: String(req.body.email).toLowerCase(), role: 'caregiver', isActive: true });
  if (!caregiver) throw ApiError.notFound('No caregiver account found with this email. Ask them to register as a caregiver first.');

  let link = await CaregiverLink.findOne({ patient: req.user._id, caregiver: caregiver._id });
  if (link && link.status !== 'revoked') throw ApiError.conflict(link.status === 'accepted' ? 'This caregiver is already linked' : 'An invitation is already pending');
  if (link) {
    link.status = 'pending';
    link.requestedBy = req.user._id;
    await link.save();
  } else {
    link = await CaregiverLink.create({ patient: req.user._id, caregiver: caregiver._id, requestedBy: req.user._id });
  }
  await notify(caregiver._id, 'caregiver_invite', `${req.user.name} invited you to follow their medicines.`, { patient: req.user._id });
  sendSuccess(res, link, 'Invitation sent', 201);
});

// GET /api/caregiver-links
exports.list = asyncHandler(async (req, res) => {
  const isPatient = req.user.role === 'patient';
  const links = await CaregiverLink.find({ [isPatient ? 'patient' : 'caregiver']: req.user._id, status: { $ne: 'revoked' } })
    .sort({ createdAt: -1 })
    .populate(isPatient ? 'caregiver' : 'patient', 'name email');
  sendSuccess(res, links);
});

// PATCH /api/caregiver-links/:id/accept
exports.accept = asyncHandler(async (req, res) => {
  const link = await CaregiverLink.findOneAndUpdate(
    { _id: req.params.id, caregiver: req.user._id, status: 'pending' },
    { status: 'accepted' },
    { new: true }
  );
  if (!link) throw ApiError.notFound('Pending invitation not found');
  await notify(link.patient, 'caregiver_invite', `${req.user.name} accepted your caregiver invitation.`);
  sendSuccess(res, link, 'Invitation accepted');
});

// DELETE /api/caregiver-links/:id   (patient removes, or caregiver declines/leaves)
exports.remove = asyncHandler(async (req, res) => {
  const link = await CaregiverLink.findById(req.params.id);
  const isParty = link && [String(link.patient), String(link.caregiver)].includes(String(req.user._id));
  if (!link || !isParty) throw ApiError.notFound('Link not found');
  link.status = 'revoked';
  await link.save();
  sendSuccess(res, null, 'Caregiver access removed');
});
