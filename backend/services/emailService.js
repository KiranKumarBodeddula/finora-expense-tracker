
const nodemailer = require("nodemailer");

const createTransporter = () => {
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_APP_PASSWORD?.replace(/\s/g, "");
  const missingVariables = [];
  if (!user) missingVariables.push("EMAIL_USER");
  if (!pass) missingVariables.push("EMAIL_APP_PASSWORD");

  if (missingVariables.length) {
    const error = new Error("Email delivery is not configured.");
    error.code = "EMAIL_CONFIG_MISSING";
    error.missingVariables = missingVariables;
    throw error;
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass }
  });
};

const sendEmail = async (purpose, mailOptions) => {
  try {
    const transporter = createTransporter();
    await transporter.sendMail(mailOptions);
  } catch (error) {
    console.error("Finora email delivery failed.", {
      purpose,
      code: error.code || "UNKNOWN",
      missingVariables: error.missingVariables,
      responseCode: Number.isInteger(error.responseCode)
        ? error.responseCode
        : undefined
    });
    const deliveryError = new Error("Email delivery failed.");
    deliveryError.code = error.code === "EMAIL_CONFIG_MISSING"
      ? error.code
      : "EMAIL_DELIVERY_FAILED";
    throw deliveryError;
  }
};

// SEND EMAIL VERIFICATION OTP
const sendVerificationEmail = async (email, otp) => {
  const mailOptions = {
    from: `"Finora" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Finora - Email Verification Code",
    text: `Your Finora verification code is ${otp}. It is valid for 10 minutes. Do not share this code with anyone.`
  };

  await sendEmail("verification", mailOptions);
};

// SEND PASSWORD RESET OTP
const sendPasswordResetEmail = async (email, otp) => {
  const mailOptions = {
    from: `"Finora" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Finora - Password Reset Code",
    text: `Your Finora password reset code is ${otp}. It is valid for 10 minutes. Do not share this code with anyone. If you did not request this, please ignore this email.`
  };

  await sendEmail("password-reset", mailOptions);
};

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail
};
