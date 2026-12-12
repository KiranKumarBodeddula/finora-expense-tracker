
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD
  }
});

// SEND EMAIL VERIFICATION OTP
const sendVerificationEmail = async (email, otp) => {
  const mailOptions = {
    from: `"Finora" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Finora - Email Verification Code",
    text: `Your Finora verification code is ${otp}. It is valid for 10 minutes. Do not share this code with anyone.`
  };

  await transporter.sendMail(mailOptions);
};

// SEND PASSWORD RESET OTP
const sendPasswordResetEmail = async (email, otp) => {
  const mailOptions = {
    from: `"Finora" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Finora - Password Reset Code",
    text: `Your Finora password reset code is ${otp}. It is valid for 10 minutes. Do not share this code with anyone. If you did not request this, please ignore this email.`
  };

  await transporter.sendMail(mailOptions);
};

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail
};
