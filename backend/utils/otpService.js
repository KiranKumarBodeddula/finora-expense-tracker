
const crypto = require("crypto");

// Generate a secure 6-digit OTP
const generateOtp = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

// Hash OTP before storing it in MongoDB
const hashOtp = (otp) => {
  return crypto
    .createHmac("sha256", process.env.JWT_SECRET)
    .update(otp)
    .digest("hex");
};

module.exports = {
  generateOtp,
  hashOtp
};
