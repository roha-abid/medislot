const { DateTime } = require("luxon");
const DoseLog = require("../models/DoseLog");
const Medication = require("../models/Medication");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const { notify, notifyMany } = require("./notificationService");
const { acceptedCaregiverIds } = require("./accessService");
const { checkAndCreateAutoRefill } = require("./refillService");

const GRACE_MS = 2 * 60 * 60 * 1000; // a pending dose becomes "missed" after 2 hours
const EARLY_MS = 60 * 60 * 1000; // can be taken from 60 minutes before ...
const LATE_MS = 24 * 60 * 60 * 1000; // ... until 24 hours after the scheduled time
const WARN_AT = 3; // warn after exactly 3 missed doses in a row

/** Is `now` inside the time window in which a dose may be marked as taken? Pure function. */
function isWithinTakeWindow(scheduledAt, now = new Date()) {
  const diff = now.getTime() - new Date(scheduledAt).getTime();
  return diff >= -EARLY_MS && diff <= LATE_MS;
}

/**
 * Rule 9.2: no background timer (serverless hosting), so overdue doses are
 * marked as missed whenever dose or adherence data is requested.
 * Oldest first so consecutiveMissed stays correct.
 */
async function markOverdueDoses(patientId) {
  const cutoff = new Date(Date.now() - GRACE_MS);
  const overdue = await DoseLog.find({
    patient: patientId,
    status: "pending",
    scheduledAt: { $lte: cutoff },
  }).sort({ scheduledAt: 1 });
  let count = 0;
  for (const dose of overdue) {
    // the status condition makes this safe if two requests run at the same time
    const updated = await DoseLog.findOneAndUpdate(
      { _id: dose._id, status: "pending" },
      { status: "missed" },
    );
    if (!updated) continue;
    count += 1;
    const med = await Medication.findByIdAndUpdate(
      dose.medication,
      { $inc: { consecutiveMissed: 1 } },
      { new: true },
    );
    if (med && med.consecutiveMissed === WARN_AT) await sendMissedWarning(med);
  }
  return count;
}

async function sendMissedWarning(med) {
  const patient = await User.findById(med.patient).select("name");
  await notify(
    med.patient,
    "missed_doses",
    `You missed ${WARN_AT} doses of ${med.name} in a row. Please take your medicine as prescribed.`,
    { medication: med._id },
  );
  const caregivers = await acceptedCaregiverIds(med.patient);
  await notifyMany(
    caregivers,
    "missed_doses",
    `${patient ? patient.name : "Your patient"} missed ${WARN_AT} doses of ${med.name} in a row.`,
    { patient: med.patient, medication: med._id },
  );
}

async function getTodayDoses(user) {
  await markOverdueDoses(user._id);
  const zone = user.timezone || "Asia/Karachi";
  const start = DateTime.now().setZone(zone).startOf("day");
  const end = start.plus({ days: 1 });
  return DoseLog.find({
    patient: user._id,
    scheduledAt: { $gte: start.toJSDate(), $lt: end.toJSDate() },
  })
    .sort({ scheduledAt: 1 })
    .populate(
      "medication",
      "name dosage unitsPerDose frequencyPerDay instructions status remainingQuantity",
    );
}

/** Rule 9.3: mark a dose as taken. */
async function takeDose(user, doseId) {
  await markOverdueDoses(user._id);
  const dose = await DoseLog.findById(doseId);
  if (!dose) throw ApiError.notFound("Dose not found");
  if (String(dose.patient) !== String(user._id))
    throw ApiError.forbidden("This dose belongs to another patient");
  if (dose.status === "taken")
    throw ApiError.conflict("This dose is already marked as taken");

  const med = await Medication.findById(dose.medication);
  if (!med || med.status !== "active")
    throw ApiError.badRequest("This medicine is not active");

  const now = new Date();
  if (!isWithinTakeWindow(dose.scheduledAt, now)) {
    throw ApiError.badRequest(
      "A dose can only be marked from 60 minutes before to 24 hours after its scheduled time",
    );
  }

  // Atomic: only one request can move this dose to "taken" (double click = 409)
  const taken = await DoseLog.findOneAndUpdate(
    { _id: dose._id, status: { $in: ["pending", "missed"] } },
    { status: "taken", takenAt: now },
    { new: true },
  );
  if (!taken) throw ApiError.conflict("This dose is already marked as taken");

  // Atomic stock update in ONE database step; never goes below zero.
  const updatedMed = await Medication.findByIdAndUpdate(
    med._id,
    [
      {
        $set: {
          remainingQuantity: {
            $max: [0, { $subtract: ["$remainingQuantity", "$unitsPerDose"] }],
          },
          consecutiveMissed: 0,
        },
      },
    ],
    { new: true },
  );
  const refill = await checkAndCreateAutoRefill(updatedMed);
  return { dose: taken, medication: updatedMed, refillRequested: !!refill };
}

module.exports = {
  markOverdueDoses,
  getTodayDoses,
  takeDose,
  isWithinTakeWindow,
  GRACE_MS,
  WARN_AT,
};
