
import { NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";

import {
  LayoutDashboard,
  ArrowLeftRight,
  ChartNoAxesCombined,
  Wallet,
  Settings,
  CircleHelp,
  WalletCards,
  LogOut
} from "lucide-react";

import "./Sidebar.css";

function getLoggedInUser() {
  try {
    return JSON.parse(localStorage.getItem("finora_user")) || {};
  } catch {
    return {};
  }
}

function Sidebar() {
  const navigate = useNavigate();
  const [user] = useState(getLoggedInUser);

  const userName = user.name || "User";
  const userEmail = user.email || "No email available";

  const handleSignOut = () => {
    const confirmLogout = window.confirm(
      "Are you sure you want to sign out?"
    );

    if (!confirmLogout) return;

    localStorage.removeItem("finora_token");
    localStorage.removeItem("finora_user");

    navigate("/login", { replace: true });
  };

  return (
    <aside className="sidebar">

      {/* LOGO */}
      <div className="sidebar-logo">
        <div className="logo-icon">
          <WalletCards size={23} />
        </div>
        <span>Finora</span>
      </div>

      {/* WORKSPACE */}
      <p className="sidebar-label">WORKSPACE</p>

      <nav className="sidebar-nav">
        <NavLink to="/" end>
          <LayoutDashboard size={19} />
          <span>Dashboard</span>
        </NavLink>

        <NavLink to="/transactions">
          <ArrowLeftRight size={19} />
          <span>Transactions</span>
        </NavLink>

        <NavLink to="/analytics">
          <ChartNoAxesCombined size={19} />
          <span>Analytics</span>
        </NavLink>

        <NavLink to="/budgets">
          <Wallet size={19} />
          <span>Budgets</span>
        </NavLink>
      </nav>

      {/* PREFERENCES */}
      <div className="sidebar-bottom">

        <p className="sidebar-label">PREFERENCES</p>

        {/* SETTINGS */}
        <NavLink to="/profile">
          <Settings size={19} />
          <span>Settings</span>
        </NavLink>

        {/* HELP */}
        <NavLink to="/help-support">
          <CircleHelp size={19} />
          <span>Help & Support</span>
        </NavLink>

        {/* ACCOUNT */}
        <NavLink to="/account" className="sidebar-user">
          <div className="user-avatar">
            {userName.charAt(0).toUpperCase()}
          </div>

          <div className="user-info">
            <strong>{userName}</strong>
            <small>{userEmail}</small>
          </div>
        </NavLink>

        {/* SIGN OUT */}
        <button
          type="button"
          className="sidebar-signout"
          onClick={handleSignOut}
        >
          <LogOut size={19} />
          <span>Sign Out</span>
        </button>

      </div>
    </aside>
  );
}

export default Sidebar;
