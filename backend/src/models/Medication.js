const mongoose = require('mongoose');

const medicationSchema = new mongoose.Schema(
  {
    prescription: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: [true, 'Medicine name is required'], trim: true, maxlength: 80 },
    dosage: { type: String, required: [true, 'Dosage is required'], trim: true, maxlength: 40 },
    unitsPerDose: { type: Number, required: true, default: 1, min: [0.01, 'Units per dose must be positive'] },
    frequencyPerDay: { type: Number, required: true, min: 1, max: 6 },
    timesOfDay: {
      type: [String],
      required: true,
      validate: {
        validator(v) {
          return Array.isArray(v) && v.length === this.frequencyPerDay && v.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
        },
        message: 'timesOfDay must be valid HH:mm values and match frequencyPerDay',
      },
    },
    durationDays: { type: Number, required: true, min: 1, max: 365 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    totalQuantity: { type: Number, required: true, min: [1, 'Quantity must be positive'] },
    remainingQuantity: { type: Number, required: true, min: 0 },
    refillThresholdDays: { type: Number, required: true, default: 5, min: 0 },
    consecutiveMissed: { type: Number, required: true, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'paused', 'completed', 'stopped'], default: 'active', required: true },
    instructions: { type: String, trim: true, maxlength: 120 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

medicationSchema.index({ patient: 1, status: 1 });
medicationSchema.index({ prescription: 1 });

// Days of supply = remaining units / units used per day
medicationSchema.virtual('daysOfSupply').get(function daysOfSupply() {
  const perDay = this.unitsPerDose * this.frequencyPerDay;
  return perDay > 0 ? Math.floor((this.remainingQuantity / perDay) * 10) / 10 : 0;
});

module.exports = mongoose.model('Medication', medicationSchema);
