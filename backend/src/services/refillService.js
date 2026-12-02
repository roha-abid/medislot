const Medication = require('../models/Medication');
const Prescription = require('../models/Prescription');
const RefillRequest = require('../models/RefillRequest');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { notify } = require('./notificationService');
const { extendSchedule } = require('./scheduleService');

/** daysOfSupply = remainingQuantity / (unitsPerDose x frequencyPerDay). Pure function. */
function calcDaysOfSupply({ remainingQuantity, unitsPerDose, frequencyPerDay }) {
  const perDay = unitsPerDose * frequencyPerDay;
  return perDay > 0 ? remainingQuantity / perDay : 0;
}

/** Rule 9.5: should the system create an automatic refill request? Pure function. */
function needsAutoRefill(med, hasPending) {
  return med.status === 'active' && !hasPending && calcDaysOfSupply(med) <= med.refillThresholdDays;
}

async function getDoctorId(medication) {
  const rx = await Prescription.findById(medication.prescription).select('doctor');
  return rx ? rx.doctor : null;
}

/** Called after every dose is taken. Creates an auto refill request when stock is low. */
async function checkAndCreateAutoRefill(medication) {
  const hasPending = !!(await RefillRequest.exists({ medication: medication._id, status: 'pending' }));
  if (!needsAutoRefill(medication, hasPending)) return null;
  const doctor = await getDoctorId(medication);
  if (!doctor) return null;

  let request;
  try {
    request = await RefillRequest.create({ medication: medication._id, patient: medication.patient, doctor, type: 'auto' });
  } catch (err) {
    if (err.code === 11000) return null; // another request already created it at the same moment
    throw err;
  }
  const days = Math.max(Math.floor(calcDaysOfSupply(medication)), 0);
  await notify(medication.patient, 'low_stock', `${medication.name} is running low (about ${days} day(s) left). A refill request was sent to your doctor.`, { medication: medication._id });
  await notify(doctor, 'low_stock', `A patient's ${medication.name} is running low. A refill request is waiting for you.`, { patient: medication.patient, medication: medication._id });
  return request;
}

async function createManualRefill(patient, medicationId) {
  const medication = await Medication.findById(medicationId);
  if (!medication || String(medication.patient) !== String(patient._id)) throw ApiError.notFound('Medicine not found');
  if (medication.status !== 'active') throw ApiError.badRequest('Refills can only be requested for active medicines');
  const doctor = await getDoctorId(medication);
  if (!doctor) throw ApiError.notFound('Prescribing doctor not found');
  try {
    const request = await RefillRequest.create({ medication: medication._id, patient: patient._id, doctor, type: 'manual' });
    await notify(doctor, 'low_stock', `${patient.name} asked for a refill of ${medication.name}.`, { patient: patient._id, medication: medication._id });
    return request;
  } catch (err) {
    if (err.code === 11000) throw ApiError.conflict('A refill request is already pending for this medicine');
    throw err;
  }
}

async function approveRefill(requestId, doctor, quantity, note) {
  const request = await RefillRequest.findOneAndUpdate(
    { _id: requestId, doctor: doctor._id, status: 'pending' },
    { status: 'approved', quantity, doctorNote: note, resolvedAt: new Date() },
    { new: true }
  );
  if (!request) {
    const existing = await RefillRequest.findById(requestId);
    if (!existing || String(existing.doctor) !== String(doctor._id)) throw ApiError.notFound('Refill request not found');
    throw ApiError.conflict('This refill request has already been answered');
  }

  const medication = await Medication.findById(request.medication);
  const patient = await User.findById(request.patient).select('timezone');
  // 1) stock goes up by Q
  medication.remainingQuantity += quantity;
  medication.totalQuantity += quantity;
  // 2) course is extended by Q / (units x frequency) whole days and extra dose records are created
  const extraDays = Math.floor(quantity / (medication.unitsPerDose * medication.frequencyPerDay));
  await extendSchedule(medication, extraDays, patient ? patient.timezone : 'Asia/Karachi');
  if (medication.status === 'completed') medication.status = 'active';
  await medication.save();
  // 3) patient is told
  await notify(request.patient, 'refill_approved', `Your refill of ${medication.name} was approved (${quantity} units added).`, { medication: medication._id });
  return { request, medication };
}

async function rejectRefill(requestId, doctor, note) {
  const request = await RefillRequest.findOneAndUpdate(
    { _id: requestId, doctor: doctor._id, status: 'pending' },
    { status: 'rejected', doctorNote: note, resolvedAt: new Date() },
    { new: true }
  );
  if (!request) {
    const existing = await RefillRequest.findById(requestId);
    if (!existing || String(existing.doctor) !== String(doctor._id)) throw ApiError.notFound('Refill request not found');
    throw ApiError.conflict('This refill request has already been answered');
  }
  const medication = await Medication.findById(request.medication).select('name');
  await notify(request.patient, 'refill_rejected', `Your refill of ${medication ? medication.name : 'a medicine'} was not approved. Note: ${note}`, { medication: request.medication });
  return request;
}

module.exports = { calcDaysOfSupply, needsAutoRefill, checkAndCreateAutoRefill, createManualRefill, approveRefill, rejectRefill };
