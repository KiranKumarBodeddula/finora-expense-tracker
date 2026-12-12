
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Wallet, Mail, ArrowRight, ArrowLeft } from "lucide-react";
import API from "../api/axios";
import "./ForgotPassword.css";

function ForgotPassword() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    try {
      setLoading(true);

      const response = await API.post("/auth/forgot-password", {
        email: email.trim().toLowerCase()
      });

      setSuccess(response.data.message);

      // Continue to OTP verification
      navigate("/verify-reset-otp", {
        state: {
          email: email.trim().toLowerCase()
        }
      });

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to process your request. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-page">
      <div className="forgot-brand">
        <div className="forgot-logo">
          <Wallet size={25} />
        </div>
        <span>Finora</span>
      </div>

      <div className="forgot-card">
        <div className="forgot-icon">
          <Mail size={30} />
        </div>

        <div className="forgot-heading">
          <span className="forgot-eyebrow">ACCOUNT RECOVERY</span>
          <h1>Forgot your password?</h1>
          <p>
            Don't worry. Enter your registered email address
            and we'll send you a password reset code.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="forgot-form">
          <label htmlFor="forgot-email">Email address</label>

          <input
            id="forgot-email"
            type="email"
            placeholder="Enter your email address"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />

          {error && <p className="forgot-error">{error}</p>}

          {success && <p className="forgot-success">{success}</p>}

          <button
            type="submit"
            className="forgot-submit"
            disabled={loading}
          >
            {loading ? "Sending code..." : "Send reset code"}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <Link to="/login" className="forgot-back">
          <ArrowLeft size={17} />
          Back to Login
        </Link>
      </div>

      <p className="forgot-footer">
        © 2026 Finora. Personal finance, made simple.
      </p>
    </div>
  );
}

export default ForgotPassword;
