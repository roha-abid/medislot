const mongoose = require('mongoose');

const doseLogSchema = new mongoose.Schema(
  {
    medication: { type: mongoose.Schema.Types.ObjectId, ref: 'Medication', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    scheduledAt: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'taken', 'missed'], default: 'pending', required: true },
    takenAt: { type: Date },
  },
  { timestamps: true }
);

// No duplicate doses; fast search for today's doses and adherence
doseLogSchema.index({ medication: 1, scheduledAt: 1 }, { unique: true });
doseLogSchema.index({ patient: 1, scheduledAt: 1, status: 1 });

module.exports = mongoose.model('DoseLog', doseLogSchema);
