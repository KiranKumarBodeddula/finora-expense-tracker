
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Wallet,
  MailCheck,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  CheckCircle2
} from "lucide-react";

import API from "../api/axios";
import "./VerifyEmail.css";

function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();

  const email = location.state?.email || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [countdown, setCountdown] = useState(60);

  useEffect(() => {
    if (countdown <= 0) return;

    const timer = setTimeout(() => {
      setCountdown((current) => current - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  async function handleVerify(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid six-digit verification code.");
      return;
    }

    try {
      setLoading(true);

      const response = await API.post("/auth/verify-email", {
        email,
        otp
      });

      setSuccess(response.data.message || "Email verified successfully.");

      setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: {
            message: "Your email is verified. Please sign in.",
            from: location.state?.from
          }
        });
      }, 1500);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError("");
    setSuccess("");

    try {
      setResending(true);

      const response = await API.post("/auth/resend-otp", {
        email
      });

      setSuccess(response.data.message || "A new OTP has been sent.");
      setOtp("");
      setCountdown(60);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to resend the verification code."
      );
    } finally {
      setResending(false);
    }
  }

  if (!email) {
    return (
      <main className="verify-page">
        <div className="verify-card verify-missing">
          <Wallet size={35} />
          <h2>Verification session not found</h2>
          <p>Please register again to receive your verification code.</p>
          <Link to="/signup" state={{ from: location.state?.from }}>Go to Sign Up</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="verify-page">

      <Link to="/login" state={{ from: location.state?.from }} className="verify-brand">
        <span className="verify-brand-icon">
          <Wallet size={24} />
        </span>
        <span>finora<span>.</span></span>
      </Link>

      <section className="verify-card">

        <div className="verify-icon">
          <MailCheck size={34} />
        </div>

        <span className="verify-overline">ACCOUNT SECURITY</span>

        <h1>Verify your email</h1>

        <p className="verify-description">
          We've sent a six-digit verification code to:
        </p>

        <div className="verify-email">
          {email}
        </div>

        <form onSubmit={handleVerify} className="verify-form">

          <label htmlFor="verify-otp">
            Enter verification code
          </label>

          <input
            id="verify-otp"
            className="verify-otp-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            maxLength={6}
            value={otp}
            onChange={(event) =>
              setOtp(event.target.value.replace(/\D/g, ""))
            }
            required
          />

          <p className="verify-hint">
            Enter the code from your email inbox.
          </p>

          {error && (
            <div className="verify-error" role="alert">
              {error}
            </div>
          )}

          {success && (
            <div className="verify-success" role="status">
              <CheckCircle2 size={17} />
              {success}
            </div>
          )}

          <button
            type="submit"
            className="verify-submit"
            disabled={loading || !!success}
          >
            {loading ? "Verifying..." : "Verify email"}
            {!loading && <ArrowRight size={18} />}
          </button>

        </form>

        <div className="verify-resend">
          <p>Didn't receive the code?</p>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending || countdown > 0 || !!success}
          >
            <RefreshCw size={15} />
            {resending
              ? "Sending..."
              : countdown > 0
                ? `Resend code in ${countdown}s`
                : "Resend verification code"}
          </button>
        </div>

        <div className="verify-security">
          <ShieldCheck size={17} />
          <span>Never share your verification code with anyone.</span>
        </div>

        <p className="verify-footer">
          © 2026 Finora. Your finances, your control.
        </p>

      </section>

    </main>
  );
}

export default VerifyEmail;
