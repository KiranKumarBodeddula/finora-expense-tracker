
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Wallet,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  UserRound,
  Mail,
  Lock,
  Check,
  CircleCheck
} from "lucide-react";

import API from "../api/axios";
import "./Signup.css";

function Signup() {
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const passwordChecks = [
    { label: "At least 8 characters", valid: password.length >= 8 },
    { label: "One uppercase letter", valid: /[A-Z]/.test(password) },
    { label: "One lowercase letter", valid: /[a-z]/.test(password) },
    { label: "One number", valid: /\d/.test(password) },
    { label: "One special character", valid: /[^A-Za-z0-9]/.test(password) }
  ];

  const strength = passwordChecks.filter((item) => item.valid).length;

  const passwordStrength =
    strength <= 2 ? "Weak" : strength <= 4 ? "Good" : "Strong";

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const response = await API.post("/auth/register", {
        name: cleanName,
        email: cleanEmail,
        password
      });

      if (response.data.success && response.data.requiresVerification) {
        navigate("/verify-email", {
          state: { email: cleanEmail, from: location.state?.from }
        });
        return;
      }

      setError(
        "Your account was created, but verification could not be started. Please contact support."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to create your account. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="signup-page">

      {/* LEFT BRAND SECTION */}

      <section className="signup-showcase">

        <Link to="/signup" className="signup-brand">
          <span className="signup-brand-icon">
            <Wallet size={25} />
          </span>
          <span>finora<span className="signup-brand-dot">.</span></span>
        </Link>

        <div className="signup-showcase-content">

          <span className="signup-overline">
            A CLEARER WAY TO MANAGE YOUR MONEY
          </span>

          <h1>
            Take control of
            <br />
            your money.
            <br />
            <span>Build your future.</span>
          </h1>

          <p className="signup-showcase-description">
            From everyday expenses to business finances,
            bring everything together and make better
            financial decisions with Finora.
          </p>

          <div className="signup-benefits">

            <div className="signup-benefit">
              <span className="signup-benefit-icon">
                <TrendingUp size={21} />
              </span>
              <div>
                <strong>Personal finance</strong>
                <p>Monitor income, expenses and savings.</p>
              </div>
            </div>

            <div className="signup-benefit">
              <span className="signup-benefit-icon">
                <BriefcaseBusiness size={21} />
              </span>
              <div>
                <strong>Business finances</strong>
                <p>Organize business transactions and records.</p>
              </div>
            </div>

            <div className="signup-benefit">
              <span className="signup-benefit-icon">
                <ChartNoAxesCombined size={21} />
              </span>
              <div>
                <strong>Financial insights</strong>
                <p>Understand your financial performance.</p>
              </div>
            </div>

          </div>

          <div className="signup-trust-note">
            <ShieldCheck size={19} />
            <span>Your financial journey starts with a secure account.</span>
          </div>

        </div>

        <p className="signup-showcase-footer">
          © 2026 Finora. Finance made clearer.
        </p>

      </section>

      {/* RIGHT FORM SECTION */}

      <section className="signup-form-section">

        <div className="signup-form-container">

          <div className="signup-mobile-brand">
            <span className="signup-brand-icon">
              <Wallet size={23} />
            </span>
            <span>finora<span className="signup-brand-dot">.</span></span>
          </div>

          <div className="signup-heading">
            <span className="signup-form-overline">
              YOUR FINANCIAL FUTURE STARTS HERE
            </span>

            <h2>Create your account</h2>

            <p>
              Create a secure account to bring your personal and
              business finances into focus.
            </p>
          </div>

          <form className="signup-form" onSubmit={handleSubmit}>

            <div className="signup-field">
              <label htmlFor="signup-name">Full name</label>

              <div className="signup-input-wrapper">
                <UserRound size={18} />

                <input
                  id="signup-name"
                  type="text"
                  placeholder="Enter your full name"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  required
                />
              </div>
            </div>

            <div className="signup-field">
              <label htmlFor="signup-email">Email address</label>

              <div className="signup-input-wrapper">
                <Mail size={18} />

                <input
                  id="signup-email"
                  type="email"
                  placeholder="name@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="signup-field">
              <label htmlFor="signup-password">Password</label>

              <div className="signup-input-wrapper">
                <Lock size={18} />

                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />

                <button
                  type="button"
                  className="signup-eye-button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>

              {password.length > 0 && (
                <div className="signup-strength">
                  <div className="signup-strength-top">
                    <span>Password strength</span>
                    <strong>{passwordStrength}</strong>
                  </div>

                  <div className="signup-strength-bars">
                    {[1, 2, 3, 4, 5].map((bar) => (
                      <span
                        key={bar}
                        className={bar <= strength ? "active" : ""}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="signup-password-rules">
              {passwordChecks.map((item) => (
                <div
                  key={item.label}
                  className={item.valid ? "rule-valid" : ""}
                >
                  {item.valid ? (
                    <CircleCheck size={14} />
                  ) : (
                    <Check size={14} />
                  )}
                  <span>{item.label}</span>
                </div>
              ))}
            </div>

            <div className="signup-field">
              <label htmlFor="signup-confirm-password">
                Confirm password
              </label>

              <div className="signup-input-wrapper">
                <Lock size={18} />

                <input
                  id="signup-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Enter your password again"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />

                <button
                  type="button"
                  className="signup-eye-button"
                  onClick={() =>
                    setShowConfirmPassword((value) => !value)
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

              {confirmPassword.length > 0 && (
                <p
                  className={
                    password === confirmPassword
                      ? "signup-match success"
                      : "signup-match error"
                  }
                >
                  {password === confirmPassword
                    ? "Passwords match"
                    : "Passwords do not match"}
                </p>
              )}
            </div>

            {error && (
              <div className="signup-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="signup-submit"
              disabled={loading}
            >
              {loading ? "Creating your account..." : "Create my account"}
              {!loading && <ArrowRight size={19} />}
            </button>

          </form>

          <div className="signup-terms">
            <ShieldCheck size={17} />
            <p>
              Your password is securely processed by Finora.
              We will send a verification code to your email.
            </p>
          </div>

          <p className="signup-login-link">
            Already have an account?
            <Link to="/login" state={{ from: location.state?.from }}> Sign in</Link>
          </p>

          <p className="signup-copyright">
            By creating an account, you agree to Finora's
            terms and privacy policy.
          </p>

        </div>

      </section>

    </main>
  );
}

export default Signup;
