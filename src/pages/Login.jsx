
import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Wallet,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  BriefcaseBusiness,
  ChartNoAxesCombined
} from "lucide-react";

import API from "../api/axios";
import "./Login.css";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(location.state?.message || "");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setError("Please enter your email address and password.");
      return;
    }

    try {
      setLoading(true);

      const response = await API.post("/auth/login", {
        email: cleanEmail,
        password
      });

      if (response.data.requiresVerification) {
        navigate("/verify-email", {
          state: { email: cleanEmail, from: location.state?.from }
        });
        return;
      }

      if (!response.data.token) {
        setError("Login was unsuccessful. Please try again.");
        return;
      }

      localStorage.setItem("finora_token", response.data.token);
      localStorage.setItem(
        "finora_user",
        JSON.stringify(response.data.user)
      );

      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      if (err.response?.data?.requiresVerification) {
        navigate("/verify-email", {
          state: { email: cleanEmail, from: location.state?.from }
        });
        return;
      }

      setError(
        err.response?.data?.message ||
        "Unable to sign in. Please check your details and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-showcase">
        <Link to="/login" className="login-brand">
          <span className="login-brand-icon">
            <Wallet size={25} />
          </span>
          <span>finora<span className="brand-dot">.</span></span>
        </Link>

        <div className="login-showcase-content">
          <span className="login-overline">YOUR MONEY. YOUR BUSINESS. YOUR CONTROL.</span>

          <h1>
            Make smarter
            <br />
            decisions with
            <br />
            <span>every rupee.</span>
          </h1>

          <p className="login-showcase-description">
            One simple platform to understand your finances,
            manage your business, and plan your next move.
          </p>

          <div className="login-feature-list">
            <div className="login-feature">
              <span className="login-feature-icon">
                <TrendingUp size={20} />
              </span>
              <div>
                <strong>Personal finance</strong>
                <p>Track income, expenses, savings and budgets.</p>
              </div>
            </div>

            <div className="login-feature">
              <span className="login-feature-icon">
                <BriefcaseBusiness size={20} />
              </span>
              <div>
                <strong>Business management</strong>
                <p>Keep business records and finances organized.</p>
              </div>
            </div>

            <div className="login-feature">
              <span className="login-feature-icon">
                <ChartNoAxesCombined size={20} />
              </span>
              <div>
                <strong>Clear financial insights</strong>
                <p>Understand where your money goes.</p>
              </div>
            </div>
          </div>
        </div>

        <p className="login-showcase-footer">
          A clearer view of your financial future.
        </p>
      </section>

      <section className="login-form-section">
        <div className="login-form-container">
          <div className="login-mobile-brand">
            <span className="login-brand-icon">
              <Wallet size={23} />
            </span>
            <span>finora<span className="brand-dot">.</span></span>
          </div>

          <div className="login-heading">
            <span className="login-form-overline">WELCOME BACK</span>
            <h2>Sign in to your account</h2>
            <p>
              Enter your details to continue managing your finances.
            </p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="login-field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                placeholder="name@example.com"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="login-field">
              <div className="login-password-label">
                <label htmlFor="login-password">Password</label>
                <Link to="/forgot-password" className="login-forgot-link">
                  Forgot password?
                </Link>
              </div>

              <div className="login-password-wrapper">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />

                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            {success && (
              <div className="login-success" role="status">
                {success}
              </div>
            )}

            {error && (
              <div className="login-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? "Signing you in..." : "Sign in to Finora"}
              {!loading && <ArrowRight size={19} />}
            </button>
          </form>

          <div className="login-security-note">
            <ShieldCheck size={19} />
            <span>Your account connection is protected by authentication.</span>
          </div>

          <p className="login-signup-text">
            New to Finora? <Link to="/signup" state={{ from: location.state?.from }}>Create an account</Link>
          </p>

          <p className="login-copyright">
            © 2026 Finora. Personal and business finance, made clearer.
          </p>
        </div>
      </section>
    </main>
  );
}

export default Login;
