
import { useEffect, useState } from "react";

import {
  User,
  Mail,
  Wallet,
  Settings,
  Save,
  RotateCcw
} from "lucide-react";

import API from "../api/axios";
import "./Profile.css";

const defaultPreferences = {
  currency: "INR",
  theme: "Light"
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
  const [user, setUser] = useState({});
  const [profile, setProfile] = useState(getSavedPreferences);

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
    const { name, value } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value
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

      setMessage("Preferences updated successfully!");
    } catch {
      setMessage("Unable to save preferences.");
    }
  };

  // Reset preferences.
  const handleReset = () => {
    setProfile(defaultPreferences);

    localStorage.setItem(
      "finora_profile",
      JSON.stringify(defaultPreferences)
    );

    setMessage("Preferences restored to default values.");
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
