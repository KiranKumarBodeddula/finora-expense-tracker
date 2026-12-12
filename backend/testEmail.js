
require("dotenv").config();

const {
  sendVerificationEmail
} = require("./services/emailService");

const testEmail = async () => {
  try {
    await sendVerificationEmail(
      process.env.EMAIL_USER,
      "123456"
    );

    console.log("Test email sent successfully!");
  } catch (error) {
    console.error("Email sending failed:", error.message);
  }
};

testEmail();
