const { DateTime } = require('luxon');
const Medication = require('../models/Medication');
const DoseLog = require('../models/DoseLog');
const ApiError = require('../utils/ApiError');

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Checks medicine input (rules FR-08). Returns a list of {field, message}. Pure function. */
function validateMedicationInput(m) {
  const errors = [];
  const add = (field, message) => errors.push({ field, message });
  if (!m || typeof m !== 'object') return [{ field: 'medication', message: 'Medicine data is required' }];
  if (!m.name || typeof m.name !== 'string' || !m.name.trim()) add('name', 'Medicine name is required');
  if (!m.dosage || typeof m.dosage !== 'string' || !m.dosage.trim()) add('dosage', 'Dosage is required');
  const units = m.unitsPerDose === undefined ? 1 : Number(m.unitsPerDose);
  if (!(units > 0)) add('unitsPerDose', 'Units per dose must be a positive number');
  const freq = Number(m.frequencyPerDay);
  if (!Number.isInteger(freq) || freq < 1 || freq > 6) add('frequencyPerDay', 'Frequency per day must be a whole number from 1 to 6');
  if (!Array.isArray(m.timesOfDay) || m.timesOfDay.length === 0) {
    add('timesOfDay', 'Times of day are required');
  } else {
    if (m.timesOfDay.some((t) => typeof t !== 'string' || !TIME_RE.test(t))) add('timesOfDay', 'Every time must be in HH:mm format');
    else if (new Set(m.timesOfDay).size !== m.timesOfDay.length) add('timesOfDay', 'Times of day must be different from each other');
    if (Number.isInteger(freq) && m.timesOfDay.length !== freq) add('timesOfDay', 'Number of times must equal frequency per day');
  }
  const days = Number(m.durationDays);
  if (!Number.isInteger(days) || days < 1 || days > 365) add('durationDays', 'Duration must be a whole number of days from 1 to 365');
  const qty = Number(m.totalQuantity);
  if (!(qty >= 1)) add('totalQuantity', 'Quantity must be a positive number');
  return errors;
}

/**
 * Builds the exact UTC due time of every dose. Pure function.
 * @param {string|Date} startDate  first day of the course (calendar day in the patient's timezone)
 * @param {string[]} timesOfDay    ['08:00','20:00']
 * @param {number} durationDays    number of days
 * @param {string} timezone        IANA zone, e.g. Asia/Karachi
 * @param {number} dayOffset       skip this many days from startDate (used when extending a course)
 */
function buildDoseTimes({ startDate, timesOfDay, durationDays, timezone, dayOffset = 0 }) {
  const zone = timezone || 'Asia/Karachi';
  const base = startDate instanceof Date
    ? DateTime.fromJSDate(startDate, { zone }).startOf('day')
    : DateTime.fromISO(String(startDate), { zone }).startOf('day');
  if (!base.isValid) throw ApiError.badRequest('Invalid start date or timezone');
  const times = [...timesOfDay].sort();
  const out = [];
  for (let d = 0; d < durationDays; d += 1) {
    const day = base.plus({ days: dayOffset + d });
    for (const t of times) {
      const [h, m] = t.split(':').map(Number);
      out.push(day.set({ hour: h, minute: m, second: 0, millisecond: 0 }).toUTC().toJSDate());
    }
  }
  return out;
}

/** End of the last day of the course, in the patient's timezone (saved as UTC). */
function computeEndDate(startDate, durationDays, timezone) {
  const base = DateTime.fromJSDate(new Date(startDate), { zone: timezone }).startOf('day');
  return base.plus({ days: durationDays }).minus({ milliseconds: 1 }).toUTC().toJSDate();
}

/** Creates the Medication and ALL its dose records (frequencyPerDay x durationDays). */
async function createMedicationWithSchedule({ prescription, patient, input, startDate }) {
  const errors = validateMedicationInput(input);
  if (errors.length) throw ApiError.badRequest('Validation failed', errors);

  const timezone = patient.timezone;
  const times = [...input.timesOfDay].sort();
  const durationDays = Number(input.durationDays);
  const frequencyPerDay = Number(input.frequencyPerDay);
  const start = DateTime.fromJSDate(new Date(startDate), { zone: timezone }).startOf('day');

  const medication = await Medication.create({
    prescription: prescription._id,
    patient: patient._id,
    name: input.name,
    dosage: input.dosage,
    unitsPerDose: input.unitsPerDose === undefined ? 1 : Number(input.unitsPerDose),
    frequencyPerDay,
    timesOfDay: times,
    durationDays,
    startDate: start.toUTC().toJSDate(),
    endDate: computeEndDate(start.toJSDate(), durationDays, timezone),
    totalQuantity: Number(input.totalQuantity),
    remainingQuantity: Number(input.totalQuantity),
    refillThresholdDays: input.refillThresholdDays === undefined ? 5 : Number(input.refillThresholdDays),
    instructions: input.instructions,
  });

  try {
    const dueTimes = buildDoseTimes({ startDate: start.toJSDate(), timesOfDay: times, durationDays, timezone });
    await DoseLog.insertMany(
      dueTimes.map((scheduledAt) => ({ medication: medication._id, patient: patient._id, scheduledAt, status: 'pending' }))
    );
  } catch (err) {
    await Medication.deleteOne({ _id: medication._id });
    await DoseLog.deleteMany({ medication: medication._id });
    throw err;
  }
  return medication;
}

/** Extends an existing course by `extraDays` days after the current end (or from today if it already ended). */
async function extendSchedule(medication, extraDays, timezone) {
  if (extraDays < 1) return 0;
  const afterEnd = DateTime.fromJSDate(medication.endDate, { zone: timezone }).plus({ milliseconds: 1 }).startOf('day');
  const today = DateTime.now().setZone(timezone).startOf('day');
  const from = afterEnd < today ? today : afterEnd;
  const dueTimes = buildDoseTimes({ startDate: from.toJSDate(), timesOfDay: medication.timesOfDay, durationDays: extraDays, timezone });
  // ordered:false + unique index = duplicates are skipped safely
  await DoseLog.insertMany(
    dueTimes.map((scheduledAt) => ({ medication: medication._id, patient: medication.patient, scheduledAt, status: 'pending' })),
    { ordered: false }
  ).catch((err) => { if (err.code !== 11000 && !err.writeErrors) throw err; });
  medication.endDate = computeEndDate(from.toJSDate(), extraDays, timezone);
  medication.durationDays += extraDays;
  return extraDays;
}

/** Re-creates future pending doses (used when a paused medicine is resumed). */
async function regenerateFutureDoses(medication, timezone) {
  const now = new Date();
  const days = Math.ceil((medication.endDate - medication.startDate) / 86400000) + 1;
  const all = buildDoseTimes({ startDate: medication.startDate, timesOfDay: medication.timesOfDay, durationDays: days, timezone })
    .filter((d) => d > now && d <= medication.endDate);
  if (!all.length) return 0;
  await DoseLog.insertMany(
    all.map((scheduledAt) => ({ medication: medication._id, patient: medication.patient, scheduledAt, status: 'pending' })),
    { ordered: false }
  ).catch((err) => { if (err.code !== 11000 && !err.writeErrors) throw err; });
  return all.length;
}

module.exports = { validateMedicationInput, buildDoseTimes, computeEndDate, createMedicationWithSchedule, extendSchedule, regenerateFutureDoses };
