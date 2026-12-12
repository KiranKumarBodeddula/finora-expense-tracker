
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Wallet, ShieldCheck, ArrowRight } from "lucide-react";
import API from "../api/axios";
import "./VerifyResetOtp.css";

function VerifyResetOtp() {
  const navigate = useNavigate();
  const location = useLocation();

  const email = location.state?.email || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid six-digit OTP.");
      return;
    }

    try {
      setLoading(true);

      const response = await API.post("/auth/verify-reset-otp", {
        email,
        otp
      });

      if (!response.data.resetToken) {
        setError("Unable to verify your reset session. Please try again.");
        return;
      }

      navigate("/reset-password", {
        state: {
          resetToken: response.data.resetToken
        },
        replace: true
      });

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "OTP verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!email) {
    return (
      <div className="reset-otp-page">
        <div className="reset-otp-card">
          <h2>Verification session not found</h2>
          <p>Please request a new password reset code.</p>
          <Link to="/forgot-password">Try again</Link>
        </div>
      </div>
    );
  }

  return (
    <main className="reset-otp-page">
      <Link to="/login" className="reset-otp-brand">
        <span className="reset-otp-logo">
          <Wallet size={24} />
        </span>
        Finora<span className="reset-otp-dot">.</span>
      </Link>

      <section className="reset-otp-card">
        <div className="reset-otp-icon">
          <ShieldCheck size={30} />
        </div>

        <span className="reset-otp-label">PASSWORD RECOVERY</span>

        <h1>Verify your email</h1>

        <p className="reset-otp-description">
          Enter the six-digit code sent to
          <strong> {email}</strong>.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="reset-otp">Verification code</label>

          <input
            id="reset-otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChange={(event) =>
              setOtp(event.target.value.replace(/\D/g, ""))
            }
            required
          />

          {error && <p className="reset-otp-error">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Verifying..." : "Verify code"}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <Link to="/forgot-password" className="reset-otp-back">
          Request a new code
        </Link>
      </section>

      <p className="reset-otp-footer">
        © 2026 Finora. Your finances, your control.
      </p>
    </main>
  );
}

export default VerifyResetOtp;
