const mongoose = require('mongoose');

const caregiverLinkSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    caregiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'accepted', 'revoked'], default: 'pending', required: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

caregiverLinkSchema.index({ patient: 1, caregiver: 1 }, { unique: true });
caregiverLinkSchema.index({ caregiver: 1, status: 1 });

module.exports = mongoose.model('CaregiverLink', caregiverLinkSchema);
