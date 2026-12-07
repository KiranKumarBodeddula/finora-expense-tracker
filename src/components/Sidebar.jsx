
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
  LogOut,
  ChevronRight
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

    sessionStorage.removeItem("finora_token");
    sessionStorage.removeItem("finora_user");

    navigate("/login", { replace: true });
  };

  const navItems = [
    { path: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
    { path: "/transactions", label: "Transactions", icon: ArrowLeftRight },
    { path: "/analytics", label: "Analytics", icon: ChartNoAxesCombined },
    { path: "/budgets", label: "Budgets", icon: Wallet }
  ];

  const preferenceItems = [
    { path: "/profile", label: "Settings", icon: Settings },
    { path: "/help-support", label: "Help & Support", icon: CircleHelp }
  ];

  return (
    <aside className="sidebar">

      {/* LOGO */}
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <div className="logo-icon">
            <WalletCards size={23} />
          </div>
          <span>Finora</span>
        </div>
      </div>

      {/* SCROLLABLE MENU */}
      <div className="sidebar-scroll">

        <p className="sidebar-label">WORKSPACE</p>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  isActive ? "sidebar-link active" : "sidebar-link"
                }
              >
                <Icon size={19} />
                <span>{item.label}</span>
                <ChevronRight className="nav-arrow" size={15} />
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-divider" />

        <p className="sidebar-label">PREFERENCES</p>

        <nav className="sidebar-nav">
          {preferenceItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  isActive ? "sidebar-link active" : "sidebar-link"
                }
              >
                <Icon size={19} />
                <span>{item.label}</span>
                <ChevronRight className="nav-arrow" size={15} />
              </NavLink>
            );
          })}
        </nav>

      </div>

      {/* FIXED BOTTOM SECTION */}
      <div className="sidebar-footer">

        <NavLink to="/account" className="sidebar-user">
          <div className="user-avatar">
            {userName.charAt(0).toUpperCase()}
          </div>

          <div className="user-info">
            <strong>{userName}</strong>
            <small>{userEmail}</small>
          </div>

          <ChevronRight size={16} className="account-arrow" />
        </NavLink>

        <button
          type="button"
          className="sidebar-signout"
          onClick={handleSignOut}
        >
          <LogOut size={19} />
          <span>Sign Out</span>
        </button>

        <div className="sidebar-version">
          FINORA PERSONAL FINANCE
        </div>

      </div>
    </aside>
  );
}

export default Sidebar;
