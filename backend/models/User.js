
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 8,
      select: false
    },

    // Legacy users have no flag; new registrations explicitly set it false.
    emailVerified: {
      type: Boolean,
      default: true
    },

    // Hashed OTP, not the original OTP
    emailVerificationOtpHash: {
      type: String,
      select: false
    },

    // OTP expiry time
    emailVerificationOtpExpires: {
      type: Date,
      select: false
    },

    // Incorrect OTP attempts
    emailVerificationAttempts: {
      type: Number,
      default: 0,
      select: false
    },

    // Last OTP sent time
    emailVerificationLastSentAt: {
      type: Date,
      select: false
    },
        // Password reset OTP (store only its hash)
    passwordResetOtpHash: {
      type: String,
      select: false
    },

    // Password reset OTP expiry
    passwordResetOtpExpires: {
      type: Date,
      select: false
    },

    // Incorrect password reset OTP attempts
    passwordResetAttempts: {
      type: Number,
      default: 0,
      select: false
    },

    // Last password reset OTP sent time
    passwordResetLastSentAt: {
      type: Date,
      select: false
    }
  },
  {
    timestamps: true
  }
);

const User = mongoose.model("User", userSchema);

module.exports = User;
