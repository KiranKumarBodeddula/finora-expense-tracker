
import { useEffect, useState } from "react";
import { User, Mail, ShieldCheck, CalendarDays } from "lucide-react";

import API from "../api/axios";
import "./Account.css";

function Account() {
  const [user, setUser] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchAccount = async () => {
      try {
        const response = await API.get("/protected");
        setUser(response.data.user);
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Unable to load account details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchAccount();
  }, []);

  if (loading) {
    return <div className="account-page">Loading account...</div>;
  }

  if (error) {
    return <div className="account-page account-error">{error}</div>;
  }

  return (
    <div className="account-page">
      <div className="account-heading">
        <h1>My Account</h1>
        <p>View your Finora account information.</p>
      </div>

      <div className="account-card">
        <div className="account-avatar">
          <User size={38} />
        </div>

        <h2>{user.name || "User"}</h2>
        <p>{user.email || "No email available"}</p>

        <div className="account-status">
          <span></span>
          Active Account
        </div>
      </div>

      <div className="account-details-card">
        <h3>Account Information</h3>

        <div className="account-detail">
          <User size={19} />
          <div>
            <small>Full Name</small>
            <strong>{user.name || "Not available"}</strong>
          </div>
        </div>

        <div className="account-detail">
          <Mail size={19} />
          <div>
            <small>Email Address</small>
            <strong>{user.email || "Not available"}</strong>
          </div>
        </div>

        <div className="account-detail">
          <ShieldCheck size={19} />
          <div>
            <small>Account Security</small>
            <strong>Protected Account</strong>
          </div>
        </div>

        <div className="account-detail">
          <CalendarDays size={19} />
          <div>
            <small>Account ID</small>
            <strong>{user.id || "Not available"}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Account;
