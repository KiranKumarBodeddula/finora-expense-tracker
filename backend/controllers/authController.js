const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { generateOtp, hashOtp } = require("../utils/otpService");
const { sendVerificationEmail, sendPasswordResetEmail } = require("../services/emailService");
const OTP_TTL = 10 * 60 * 1000;
const RESEND_WAIT = 60 * 1000;
const MAX_ATTEMPTS = 5;
const emailOf = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";
const otpData = () => ({ code: generateOtp(), expires: new Date(Date.now() + OTP_TTL), sentAt: new Date() });
const emailDeliveryUnavailable = (res) => res.status(503).json({
  success: false,
  message: "Email delivery is unavailable right now. Please try again later."
});

async function issueVerificationOtp(user) {
  const otp = otpData();
  user.emailVerificationOtpHash = hashOtp(otp.code);
  user.emailVerificationOtpExpires = otp.expires;
  user.emailVerificationLastSentAt = otp.sentAt;
  user.emailVerificationAttempts = 0;
  await user.save();
  try {
    await sendVerificationEmail(user.email, otp.code);
  } catch (error) {
    user.emailVerificationLastSentAt = undefined;
    await user.save();
    throw error;
  }
}

const registerUser = async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = emailOf(req.body.email);
    const password = req.body.password;
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof password !== "string" || password.length < 8)
      return res.status(400).json({ success: false, message: "Please provide a valid name, email, and password of at least 8 characters." });
    let user = await User.findOne({ email }).select("+emailVerificationOtpHash +emailVerificationOtpExpires +emailVerificationAttempts +emailVerificationLastSentAt");
    if (user?.emailVerified) return res.status(409).json({ success: false, message: "An account with this email already exists." });
    const hashedPassword = await bcrypt.hash(password, 12);
    if (user) {
      user.name = name;
      user.password = hashedPassword;
      user.emailVerified = false;
    } else {
      user = new User({
        name,
        email,
        password: hashedPassword,
        emailVerified: false
      });
    }
    await issueVerificationOtp(user);
    return res.status(201).json({ success: true, requiresVerification: true, message: "Account created. Check your email for the verification code." });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "An account with this email already exists." });
    if (error.code === "EMAIL_CONFIG_MISSING" || error.code === "EMAIL_DELIVERY_FAILED") return emailDeliveryUnavailable(res);
    return res.status(500).json({ success: false, message: "Unable to create your account or send the verification email." });
  }
};

const verifyEmail = async (req, res) => {
  try {
    const email = emailOf(req.body.email);
    const otp = typeof req.body.otp === "string" ? req.body.otp.trim() : "";
    const user = await User.findOne({ email }).select("+emailVerificationOtpHash +emailVerificationOtpExpires +emailVerificationAttempts");
    if (!user) return res.status(404).json({ success: false, message: "Account not found. Please register again." });
    if (user.emailVerified) return res.status(200).json({ success: true, message: "Email is already verified." });
    if (!/^\d{6}$/.test(otp)) return res.status(400).json({ success: false, message: "Enter a valid six-digit verification code." });
    if (user.emailVerificationAttempts >= MAX_ATTEMPTS) return res.status(429).json({ success: false, message: "Too many incorrect attempts. Request a new code." });
    if (!user.emailVerificationOtpHash || !user.emailVerificationOtpExpires || user.emailVerificationOtpExpires <= Date.now()) return res.status(400).json({ success: false, message: "This verification code has expired. Request a new one." });
    if (hashOtp(otp) !== user.emailVerificationOtpHash) {
      user.emailVerificationAttempts += 1; await user.save();
      return res.status(400).json({ success: false, message: "The verification code is incorrect." });
    }
    user.emailVerified = true;
    user.emailVerificationOtpHash = undefined;
    user.emailVerificationOtpExpires = undefined;
    user.emailVerificationAttempts = 0;
    await user.save();
    return res.status(200).json({ success: true, message: "Email verified successfully." });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to verify your email." }); }
};

const resendVerificationOtp = async (req, res) => {
  try {
    const user = await User.findOne({ email: emailOf(req.body.email) }).select("+emailVerificationOtpHash +emailVerificationOtpExpires +emailVerificationAttempts +emailVerificationLastSentAt");
    if (!user) return res.status(404).json({ success: false, message: "Account not found. Please register again." });
    if (user.emailVerified) return res.status(400).json({ success: false, message: "This email is already verified. Please sign in." });
    if (user.emailVerificationLastSentAt && Date.now() - user.emailVerificationLastSentAt.getTime() < RESEND_WAIT) return res.status(429).json({ success: false, message: "Please wait before requesting another code." });
    await issueVerificationOtp(user);
    return res.status(200).json({ success: true, message: "A new verification code has been sent." });
  } catch (error) {
    if (error.code === "EMAIL_CONFIG_MISSING" || error.code === "EMAIL_DELIVERY_FAILED") return emailDeliveryUnavailable(res);
    return res.status(500).json({ success: false, message: "Unable to send the verification email." });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const user = await User.findOne({ email: emailOf(req.body.email) }).select("+passwordResetOtpHash +passwordResetOtpExpires +passwordResetAttempts +passwordResetLastSentAt");
    if (!user) return res.status(200).json({ success: true, message: "If an account exists for this email, a reset code has been sent." });
    if (!user.emailVerified) return res.status(400).json({ success: false, requiresVerification: true, message: "Please verify your email before resetting your password." });
    if (user.passwordResetLastSentAt && Date.now() - user.passwordResetLastSentAt.getTime() < RESEND_WAIT) return res.status(429).json({ success: false, message: "Please wait before requesting another code." });
    const otp = otpData();
    user.passwordResetOtpHash = hashOtp(otp.code);
    user.passwordResetOtpExpires = otp.expires;
    user.passwordResetLastSentAt = otp.sentAt;
    user.passwordResetAttempts = 0;
    await user.save();
    try {
      await sendPasswordResetEmail(user.email, otp.code);
    } catch (error) {
      user.passwordResetLastSentAt = undefined;
      await user.save();
      throw error;
    }
    return res.status(200).json({ success: true, message: "If an account exists for this email, a reset code has been sent." });
  } catch (error) {
    if (error.code === "EMAIL_CONFIG_MISSING" || error.code === "EMAIL_DELIVERY_FAILED") return emailDeliveryUnavailable(res);
    return res.status(500).json({ success: false, message: "Unable to send the password reset code." });
  }
};

const verifyPasswordResetOtp = async (req, res) => {
  try {
    const email = emailOf(req.body.email);
    const otp = typeof req.body.otp === "string" ? req.body.otp.trim() : "";
    const user = await User.findOne({ email }).select("+passwordResetOtpHash +passwordResetOtpExpires +passwordResetAttempts");
    if (!user) return res.status(400).json({ success: false, message: "The code is invalid or expired. Request a new code." });
    if (!/^\d{6}$/.test(otp)) return res.status(400).json({ success: false, message: "Enter a valid six-digit code." });
    if (user.passwordResetAttempts >= MAX_ATTEMPTS) return res.status(429).json({ success: false, message: "Too many incorrect attempts. Request a new code." });
    if (!user.passwordResetOtpHash || !user.passwordResetOtpExpires || user.passwordResetOtpExpires <= Date.now()) return res.status(400).json({ success: false, message: "The code has expired. Request a new code." });
    if (hashOtp(otp) !== user.passwordResetOtpHash) {
      user.passwordResetAttempts += 1; await user.save();
      return res.status(400).json({ success: false, message: "The code is incorrect." });
    }
    const resetToken = jwt.sign({ id: user._id.toString(), purpose: "password-reset" }, process.env.JWT_SECRET, { expiresIn: "15m" });
    return res.status(200).json({ success: true, resetToken });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to verify the reset code." }); }
};

const resetPassword = async (req, res) => {
  try {
    const { resetToken, newPassword, confirmPassword } = req.body;
    if (typeof resetToken !== "string" || typeof newPassword !== "string" || newPassword.length < 8 || newPassword !== confirmPassword) return res.status(400).json({ success: false, message: "Provide a valid reset session and matching passwords of at least 8 characters." });
    let decoded;
    try { decoded = jwt.verify(resetToken, process.env.JWT_SECRET); }
    catch (error) { return res.status(400).json({ success: false, message: "Your reset session has expired. Request a new code." }); }
    if (decoded.purpose !== "password-reset") return res.status(400).json({ success: false, message: "Invalid password reset session." });
    const user = await User.findById(decoded.id).select("+passwordResetOtpHash +passwordResetOtpExpires");
    if (!user || !user.passwordResetOtpHash || !user.passwordResetOtpExpires || user.passwordResetOtpExpires <= Date.now()) return res.status(400).json({ success: false, message: "Your reset code has expired. Request a new code." });
    user.password = await bcrypt.hash(newPassword, 12);
    user.passwordResetOtpHash = undefined;
    user.passwordResetOtpExpires = undefined;
    user.passwordResetAttempts = 0;
    await user.save();
    return res.status(200).json({ success: true, message: "Password reset successfully." });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to reset your password." }); }
};

const loginUser = async (req, res) => {
  try {
    const user = await User.findOne({ email: emailOf(req.body.email) }).select("+password");
    if (!user || typeof req.body.password !== "string" || !(await bcrypt.compare(req.body.password, user.password))) return res.status(401).json({ success: false, message: "Invalid email or password." });
    if (!user.emailVerified) return res.status(403).json({ success: false, requiresVerification: true, message: "Please verify your email before signing in." });
    const token = jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: "7d" });
    return res.status(200).json({ success: true, token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to sign in." }); }
};

module.exports = { registerUser, verifyEmail, resendVerificationOtp, forgotPassword, verifyPasswordResetOtp, resetPassword, loginUser };
