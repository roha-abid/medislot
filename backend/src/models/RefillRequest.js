const mongoose = require('mongoose');

const refillRequestSchema = new mongoose.Schema(
  {
    medication: { type: mongoose.Schema.Types.ObjectId, ref: 'Medication', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['auto', 'manual'], required: true },
    quantity: { type: Number, min: 1 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', required: true },
    doctorNote: { type: String, trim: true, maxlength: 300 },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

refillRequestSchema.index({ doctor: 1, status: 1 });
refillRequestSchema.index({ medication: 1, status: 1 });
// Only ONE pending request per medicine, even if two requests arrive at the same moment.
refillRequestSchema.index({ medication: 1 }, { unique: true, partialFilterExpression: { status: 'pending' }, name: 'one_pending_per_medication' });

module.exports = mongoose.model('RefillRequest', refillRequestSchema);
