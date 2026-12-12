
const express = require("express");
const router = express.Router();

const {
  registerUser,
  verifyEmail,
  resendVerificationOtp,
  forgotPassword,
  verifyPasswordResetOtp,
  resetPassword,
  loginUser
} = require("../controllers/authController");

// Registration
router.post("/register", registerUser);

// Email verification
router.post("/verify-email", verifyEmail);

// Resend email verification OTP
router.post("/resend-otp", resendVerificationOtp);

// Forgot password
router.post("/forgot-password", forgotPassword);

// Verify password reset OTP
router.post("/verify-reset-otp", verifyPasswordResetOtp);

// Reset password
router.post("/reset-password", resetPassword);

// Login
router.post("/login", loginUser);

module.exports = router;
