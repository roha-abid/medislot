const CaregiverLink = require('../models/CaregiverLink');
const Prescription = require('../models/Prescription');
const ApiError = require('../utils/ApiError');

/**
 * Who may see a patient's data?
 *  - the patient themself
 *  - a doctor who wrote a prescription for that patient
 *  - a caregiver whose link is ACCEPTED
 * Admins can NOT see dose data.
 */
async function assertCanViewPatient(user, patientId) {
  const pid = String(patientId);
  if (user.role === 'patient') {
    if (String(user._id) !== pid) throw ApiError.forbidden('You can only view your own data');
    return;
  }
  if (user.role === 'doctor') {
    const ok = await Prescription.exists({ doctor: user._id, patient: pid });
    if (!ok) throw ApiError.forbidden('This patient is not one of your patients');
    return;
  }
  if (user.role === 'caregiver') {
    const ok = await CaregiverLink.exists({ caregiver: user._id, patient: pid, status: 'accepted' });
    if (!ok) throw ApiError.forbidden('You do not have access to this patient');
    return;
  }
  throw ApiError.forbidden('Your role cannot view patient data');
}

const acceptedCaregiverIds = async (patientId) =>
  (await CaregiverLink.find({ patient: patientId, status: 'accepted' }).select('caregiver')).map((l) => l.caregiver);

module.exports = { assertCanViewPatient, acceptedCaregiverIds };
