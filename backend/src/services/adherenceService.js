const mongoose = require('mongoose');
const DoseLog = require('../models/DoseLog');
const Medication = require('../models/Medication');
const { markOverdueDoses } = require('./doseService');

/** adherence % = taken / (taken + missed) x 100. Pending doses are NOT counted. Pure function. */
function calcAdherence(taken = 0, missed = 0) {
  const total = taken + missed;
  if (total === 0) return null; // "no data" (not 0%)
  return Math.round((taken / total) * 1000) / 10;
}

function resolveRange({ days, from, to }) {
  const end = to ? new Date(to) : new Date();
  let start;
  if (from) start = new Date(from);
  else start = new Date(end.getTime() - (Number(days) || 30) * 86400000);
  return { start, end };
}

/** Adherence for one patient: overall + per medicine + per day, using MongoDB aggregation. */
async function getAdherence(patientId, range = {}) {
  await markOverdueDoses(patientId);
  const { start, end } = resolveRange(range);
  const pid = new mongoose.Types.ObjectId(String(patientId));
  const match = { patient: pid, scheduledAt: { $gte: start, $lte: end }, status: { $in: ['taken', 'missed'] } };

  const [byMedication, byDay] = await Promise.all([
    DoseLog.aggregate([{ $match: match }, { $group: { _id: { medication: '$medication', status: '$status' }, count: { $sum: 1 } } }]),
    DoseLog.aggregate([
      { $match: match },
      { $group: { _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$scheduledAt' } }, status: '$status' }, count: { $sum: 1 } } },
    ]),
  ]);

  const perMed = {};
  let taken = 0;
  let missed = 0;
  for (const row of byMedication) {
    const id = String(row._id.medication);
    perMed[id] = perMed[id] || { taken: 0, missed: 0 };
    perMed[id][row._id.status] = row.count;
    if (row._id.status === 'taken') taken += row.count; else missed += row.count;
  }
  const meds = await Medication.find({ _id: { $in: Object.keys(perMed) } }).select('name dosage status');
  const medications = meds.map((m) => ({
    medicationId: m._id,
    name: m.name,
    dosage: m.dosage,
    status: m.status,
    ...perMed[String(m._id)],
    adherence: calcAdherence(perMed[String(m._id)].taken, perMed[String(m._id)].missed),
  }));

  const dayMap = {};
  for (const row of byDay) {
    dayMap[row._id.day] = dayMap[row._id.day] || { date: row._id.day, taken: 0, missed: 0 };
    dayMap[row._id.day][row._id.status] = row.count;
  }
  const daily = Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date)).map((d) => ({ ...d, adherence: calcAdherence(d.taken, d.missed) }));

  return { from: start, to: end, overall: { taken, missed, adherence: calcAdherence(taken, missed) }, medications, daily };
}

/** Quick 30-day summary for many patients (doctor's patient list). */
async function getSummaryForPatients(patientIds, days = 30) {
  await Promise.all(patientIds.map((id) => markOverdueDoses(id)));
  const start = new Date(Date.now() - days * 86400000);
  const rows = await DoseLog.aggregate([
    { $match: { patient: { $in: patientIds.map((i) => new mongoose.Types.ObjectId(String(i))) }, scheduledAt: { $gte: start, $lte: new Date() }, status: { $in: ['taken', 'missed'] } } },
    { $group: { _id: { patient: '$patient', status: '$status' }, count: { $sum: 1 } } },
  ]);
  const map = {};
  for (const r of rows) {
    const id = String(r._id.patient);
    map[id] = map[id] || { taken: 0, missed: 0 };
    map[id][r._id.status] = r.count;
  }
  return patientIds.map((id) => {
    const s = map[String(id)] || { taken: 0, missed: 0 };
    return { patientId: id, taken: s.taken, missed: s.missed, adherence: calcAdherence(s.taken, s.missed) };
  });
}

/** Medicines of a patient with 3 or more missed doses in a row (shown as warnings). */
async function getActiveWarnings(patientId) {
  return Medication.find({ patient: patientId, status: 'active', consecutiveMissed: { $gte: 3 } }).select('name dosage consecutiveMissed');
}

module.exports = { calcAdherence, getAdherence, getSummaryForPatients, getActiveWarnings };
