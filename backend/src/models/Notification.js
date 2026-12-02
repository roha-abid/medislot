const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: ['missed_doses', 'low_stock', 'refill_approved', 'refill_rejected', 'caregiver_invite', 'doctor_verified'],
      required: true,
    },
    message: { type: String, required: true, maxlength: 300 },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    medication: { type: mongoose.Schema.Types.ObjectId, ref: 'Medication' },
    isRead: { type: Boolean, default: false, required: true },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
