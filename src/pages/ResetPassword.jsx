
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Wallet,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck
} from "lucide-react";

import API from "../api/axios";
import "./ResetPassword.css";

function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();

  const resetToken = location.state?.resetToken || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      await API.post("/auth/reset-password", {
        resetToken,
        newPassword: password,
        confirmPassword
      });

      navigate("/login", {
        replace: true,
        state: {
          message: "Your password has been reset successfully. Please sign in."
        }
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to reset your password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!resetToken) {
    return (
      <main className="reset-password-page">
        <section className="reset-password-card">
          <h2>Reset session not found</h2>
          <p>Please verify your OTP again to continue.</p>
          <Link to="/forgot-password">Start password recovery</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="reset-password-page">
      <Link to="/login" className="reset-password-brand">
        <span className="reset-password-logo">
          <Wallet size={24} />
        </span>
        Finora<span className="reset-password-dot">.</span>
      </Link>

      <section className="reset-password-card">
        <div className="reset-password-icon">
          <LockKeyhole size={30} />
        </div>

        <span className="reset-password-label">ACCOUNT SECURITY</span>

        <h1>Create a new password</h1>

        <p className="reset-password-description">
          Choose a strong password to protect your Finora account.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="new-password">New password</label>

          <div className="reset-password-input-wrapper">
            <input
              id="new-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter new password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            <button
              type="button"
              className="reset-password-toggle"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>

          <label htmlFor="confirm-password">Confirm new password</label>

          <div className="reset-password-input-wrapper">
            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Confirm new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />

            <button
              type="button"
              className="reset-password-toggle"
              onClick={() =>
                setShowConfirmPassword((current) => !current)
              }
              aria-label={
                showConfirmPassword ? "Hide password" : "Show password"
              }
            >
              {showConfirmPassword ? (
                <EyeOff size={19} />
              ) : (
                <Eye size={19} />
              )}
            </button>
          </div>

          <p className="reset-password-hint">
            Use at least 8 characters.
          </p>

          {error && (
            <p className="reset-password-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="reset-password-submit"
            disabled={loading}
          >
            {loading ? "Updating password..." : "Reset password"}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <div className="reset-password-security">
          <ShieldCheck size={18} />
          <span>Your new password will be securely hashed before storage.</span>
        </div>
      </section>

      <p className="reset-password-footer">
        © 2026 Finora. Your finances, your control.
      </p>
    </main>
  );
}

export default ResetPassword;

