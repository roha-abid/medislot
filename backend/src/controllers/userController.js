const User = require('../models/User');
const { asyncHandler, sendSuccess } = require('../utils/helpers');

// GET /api/users/patients/search?email=   (exact email match only, to protect privacy)
exports.searchPatient = asyncHandler(async (req, res) => {
  const patient = await User.findOne({ email: String(req.query.email).toLowerCase().trim(), role: 'patient', isActive: true }).select('name email timezone');
  sendSuccess(res, patient ? [patient] : [], patient ? 'Patient found' : 'No patient found with this email');
});
