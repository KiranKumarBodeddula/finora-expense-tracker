
import { useEffect, useState } from "react";

import {
  User,
  Mail,
  Wallet,
  BellRing,
  BriefcaseBusiness,
  Settings,
  Save,
  RotateCcw
} from "lucide-react";

import API from "../api/axios";
import { useProductMode } from "../contexts/useProductMode";
import "./Profile.css";

const defaultPreferences = {
  currency: "INR",
  theme: "Light",
  budgetAlerts: true,
  billAlerts: true
};

function getSavedPreferences() {
  try {
    const saved = localStorage.getItem("finora_profile");

    if (saved) {
      return {
        ...defaultPreferences,
        ...JSON.parse(saved)
      };
    }
  } catch {
    // Use default preferences.
  }

  return defaultPreferences;
}

function Profile() {
  const { modes, saveModes } = useProductMode();
  const [user, setUser] = useState({});
  const [profile, setProfile] = useState(getSavedPreferences);
  const [selectedModes, setSelectedModes] = useState(modes);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Fetch actual logged-in user from backend.
  useEffect(() => {
    const fetchUser = async () => {
      try {
        setError("");

        const response = await API.get("/protected");

        const loggedInUser = response.data.user;

        setUser(loggedInUser);

        // Update locally cached user information.
        localStorage.setItem(
          "finora_user",
          JSON.stringify({
            ...loggedInUser
          })
        );
      } catch (error) {
        setError(
          error.response?.data?.message ||
          "Unable to load profile. Please login again."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const userName = user.name || "Your Name";
  const userEmail = user.email || "Your Email";

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value
    }));

    setMessage("");
  };

  // Save preferences.
  const handleSave = (event) => {
    event.preventDefault();

    try {
      localStorage.setItem(
        "finora_profile",
        JSON.stringify(profile)
      );
      saveModes(selectedModes);
      window.dispatchEvent(new Event("finora:settings-updated"));

      setMessage("Preferences updated successfully!");
    } catch {
      setMessage("Unable to save preferences.");
    }
  };

  // Reset preferences.
  const handleReset = () => {
    try {
      localStorage.setItem(
        "finora_profile",
        JSON.stringify(defaultPreferences)
      );
      saveModes(["personal"]);
      setProfile(defaultPreferences);
      window.dispatchEvent(new Event("finora:settings-updated"));
      setMessage("Preferences restored to default values.");
    } catch (saveError) {
      console.error("Unable to reset preferences:", saveError);
      setMessage("Unable to reset preferences.");
    }
  };

  if (loading) {
    return (
      <div className="profile-page">
        <h2>Loading profile...</h2>
      </div>
    );
  }

  return (
    <div className="profile-page">

      <div className="profile-heading">
        <h1>Profile & Settings</h1>
        <p>Manage your personal information and preferences.</p>
      </div>

      {error && (
        <p style={{ color: "red", marginBottom: "15px" }}>
          {error}
        </p>
      )}

      <div className="profile-layout">

        {/* PROFILE CARD */}
        <div className="profile-card">

          <div className="profile-avatar">
            <User size={38} />
          </div>

          <h2>{userName}</h2>
          <p>{userEmail}</p>

          <div className="profile-badge">
            <span></span>
            Personal Account
          </div>

        </div>

        {/* SETTINGS CARD */}
        <div className="settings-card">

          <div className="settings-title">
            <User size={20} />

            <div>
              <h3>Personal Information</h3>
              <p>Your registered account details.</p>
            </div>
          </div>

          <form onSubmit={handleSave}>

            <div className="profile-form-grid">

              <div className="profile-field">
                <label>Full Name</label>

                <div className="profile-input-wrapper">
                  <User size={17} />

                  <input
                    type="text"
                    value={userName}
                    readOnly
                  />
                </div>
              </div>

              <div className="profile-field">
                <label>Email Address</label>

                <div className="profile-input-wrapper">
                  <Mail size={17} />

                  <input
                    type="email"
                    value={userEmail}
                    readOnly
                  />
                </div>
              </div>

            </div>

            <div className="settings-divider"></div>

            {/* PREFERENCES */}
            <div className="settings-title">
              <Settings size={20} />

              <div>
                <h3>Preferences</h3>
                <p>Customize your Finora experience.</p>
              </div>
            </div>

            <div className="profile-form-grid">

              <div className="profile-field">
                <label>Currency</label>

                <div className="profile-input-wrapper">
                  <Wallet size={17} />

                  <select
                    name="currency"
                    value={profile.currency}
                    onChange={handleChange}
                  >
                    <option value="INR">Indian Rupee (₹)</option>
                    <option value="USD">US Dollar ($)</option>
                    <option value="EUR">Euro (€)</option>
                    <option value="GBP">British Pound (£)</option>
                  </select>
                </div>
              </div>

              <div className="profile-field">
                <label>Appearance Preference</label>

                <select
                  className="profile-select"
                  name="theme"
                  value={profile.theme}
                  onChange={handleChange}
                >
                  <option value="Light">Light Mode</option>
                  <option value="Dark">Dark Mode (preference only)</option>
                </select>
              </div>

            </div>

            <div className="settings-divider"></div>

            <div className="settings-title">
              <BriefcaseBusiness size={20} />
              <div>
                <h3>Finora workspaces</h3>
                <p>Personal and business records remain in separate sections. Save to apply mode changes.</p>
              </div>
            </div>
            <div className="profile-form-grid notification-preferences">
              {[
                { mode: "personal", title: "Personal", description: "Budgets, bills, goals, groups, and activity." },
                { mode: "business", title: "Business", description: "Shop sales, stock, purchases, and balances." }
              ].map((option) => (
                <label className="notification-preference" htmlFor={`mode-${option.mode}`} key={option.mode}>
                  <span><strong>{option.title}</strong><small>{option.description}</small></span>
                  <input
                    id={`mode-${option.mode}`}
                    type="checkbox"
                    checked={selectedModes.includes(option.mode)}
                    onChange={(event) => {
                      setSelectedModes((previous) => {
                        if (event.target.checked) return [...previous, option.mode];
                        return previous.filter((mode) => mode !== option.mode);
                      });
                      setMessage("");
                    }}
                  />
                </label>
              ))}
            </div>

            <div className="settings-divider"></div>

            <div className="settings-title">
              <BellRing size={20} />
              <div>
                <h3>In-app notifications</h3>
                <p>Alerts appear in Finora while the app is open. Email and push delivery are not connected.</p>
              </div>
            </div>

            <div className="profile-form-grid notification-preferences">
              <label className="notification-preference" htmlFor="budget-alerts">
                <span><strong>Budget alerts</strong><small>Warnings at 80%, 100%, and overspending.</small></span>
                <input
                  id="budget-alerts"
                  type="checkbox"
                  name="budgetAlerts"
                  checked={Boolean(profile.budgetAlerts)}
                  onChange={handleChange}
                />
              </label>
              <label className="notification-preference" htmlFor="bill-alerts">
                <span><strong>Bill reminders</strong><small>Use each bill&apos;s reminder timing and due date.</small></span>
                <input
                  id="bill-alerts"
                  type="checkbox"
                  name="billAlerts"
                  checked={Boolean(profile.billAlerts)}
                  onChange={handleChange}
                />
              </label>
            </div>

            {message && (
              <div className="profile-message">
                {message}
              </div>
            )}

            <div className="profile-buttons">

              <button
                type="button"
                className="reset-profile-btn"
                onClick={handleReset}
              >
                <RotateCcw size={16} />
                Reset
              </button>

              <button
                type="submit"
                className="save-profile-btn"
              >
                <Save size={16} />
                Save Changes
              </button>

            </div>

          </form>
        </div>
      </div>
    </div>
  );
}

export default Profile;
