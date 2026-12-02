// OPTIONAL demo data (FAKE people only) for screenshots and your presentation.
// Usage: npm run seed:demo      (run seed:admin first)
// Creates: verified doctor, 2 patients, caregiver and one prescription with doses.
// All demo accounts use the password "Demo@1234". Do not use this on a real production database.
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Prescription = require('../models/Prescription');
const CaregiverLink = require('../models/CaregiverLink');
const { createMedicationWithSchedule } = require('../services/scheduleService');
const { DateTime } = require('luxon');

(async () => {
  try {
    await connectDB();
    const PASS = 'Demo@1234';
    const mk = async (data) => (await User.findOne({ email: data.email })) || User.create({ password: PASS, ...data });

    const doctor = await mk({ name: 'Dr. Demo Doctor', email: 'doctor@demo.test', role: 'doctor', specialization: 'General Medicine', licenseNumber: 'DEMO-0001', isVerified: true });
    const patient = await mk({ name: 'Demo Patient', email: 'patient@demo.test', role: 'patient' });
    await mk({ name: 'Second Patient', email: 'patient2@demo.test', role: 'patient' });
    const caregiver = await mk({ name: 'Demo Caregiver', email: 'caregiver@demo.test', role: 'caregiver' });

    if (!(await Prescription.exists({ patient: patient._id, doctor: doctor._id }))) {
      // start 3 days ago so the demo shows taken/missed history
      const start = DateTime.now().setZone(patient.timezone).minus({ days: 3 }).startOf('day');
      const rx = await Prescription.create({ patient: patient._id, doctor: doctor._id, diagnosis: 'Type 2 diabetes (demo)', notes: 'Demo prescription', startDate: start.toJSDate() });
      await createMedicationWithSchedule({ prescription: rx, patient, startDate: start.toJSDate(), input: { name: 'Metformin', dosage: '500 mg', unitsPerDose: 1, frequencyPerDay: 2, timesOfDay: ['08:00', '20:00'], durationDays: 30, totalQuantity: 60, instructions: 'After meals' } });
      await createMedicationWithSchedule({ prescription: rx, patient, startDate: start.toJSDate(), input: { name: 'Vitamin D3', dosage: '1000 IU', unitsPerDose: 1, frequencyPerDay: 1, timesOfDay: ['13:00'], durationDays: 30, totalQuantity: 30 } });
    }
    await CaregiverLink.findOneAndUpdate({ patient: patient._id, caregiver: caregiver._id }, { status: 'accepted', requestedBy: patient._id }, { upsert: true });

    console.log('Demo data ready. Accounts (password Demo@1234): doctor@demo.test, patient@demo.test, patient2@demo.test, caregiver@demo.test');
  } catch (err) {
    console.error('Demo seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
