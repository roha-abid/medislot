const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, minlength: 2, maxlength: 60 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    password: { type: String, required: [true, 'Password is required'], select: false },
    role: { type: String, enum: ['patient', 'doctor', 'caregiver', 'admin'], required: true },
    phone: { type: String, trim: true, maxlength: 20 },
    specialization: {
      type: String,
      trim: true,
      maxlength: 80,
      required: [function () { return this.role === 'doctor'; }, 'Specialization is required for doctors'],
    },
    licenseNumber: {
      type: String,
      trim: true,
      maxlength: 40,
      required: [function () { return this.role === 'doctor'; }, 'License number is required for doctors'],
    },
    // Doctors start unverified; every other role is verified automatically.
    isVerified: { type: Boolean, default: function () { return this.role !== 'doctor'; } },
    isActive: { type: Boolean, default: true },
    timezone: { type: String, default: 'Asia/Karachi', required: true },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.matchPassword = function matchPassword(plain) {
  return bcrypt.compare(plain, this.password);
};

// Never send the password hash back in any response.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
