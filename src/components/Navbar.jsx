
import { useState } from "react";
import {
  Search,
  Bell,
  Plus,
  X,
  CheckCheck
} from "lucide-react";
import {
  useNavigate,
  useLocation
} from "react-router-dom";
import "./Navbar.css";

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();

  const [search, setSearch] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);

  const [notifications, setNotifications] = useState([
    {
      id: 1,
      title: "Welcome to Finora!",
      message: "Your personal finance dashboard is ready.",
      time: "Just now",
      unread: true
    },
    {
      id: 2,
      title: "Track your expenses",
      message: "Keep your transactions updated.",
      time: "Today",
      unread: true
    }
  ]);

  const unreadCount = notifications.filter(
    (notification) => notification.unread
  ).length;

  const handleAddTransaction = () => {
    navigate("/transactions?add=true");
  };

  const markAllRead = () => {
    setNotifications((previous) =>
      previous.map((notification) => ({
        ...notification,
        unread: false
      }))
    );
  };

  return (
    <header className="top-navbar">

      {/* WORKSPACE HEADING */}
      <div className="navbar-heading">
        <span>PERSONAL FINANCE</span>
        <h2>My Workspace</h2>
      </div>

      <div className="navbar-actions">

        {/* SEARCH BAR */}
        <div className="navbar-search">
          <Search size={18} className="search-icon" />

          <input
            type="text"
            placeholder="Search anything..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* NOTIFICATIONS */}
        <div className="notification-wrapper">

          <button
            type="button"
            className={`notification-button ${
              showNotifications ? "active" : ""
            }`}
            onClick={() =>
              setShowNotifications((previous) => !previous)
            }
            aria-label="Notifications"
            aria-expanded={showNotifications}
          >
            <Bell size={19} />

            {unreadCount > 0 && (
              <span className="notification-count">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <>
              <div
                className="notification-overlay"
                onClick={() => setShowNotifications(false)}
              />

              <div className="notification-panel">

                <div className="notification-panel-header">
                  <div>
                    <h3>Notifications</h3>
                    <p>{unreadCount} unread notifications</p>
                  </div>

                  <button
                    type="button"
                    className="notification-close"
                    onClick={() => setShowNotifications(false)}
                    aria-label="Close"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="notification-list">
                  {notifications.length > 0 ? (
                    notifications.map((notification) => (
                      <div
                        key={notification.id}
                        className={`notification-item ${
                          notification.unread ? "unread" : ""
                        }`}
                      >
                        <div className="notification-item-icon">
                          <Bell size={17} />
                        </div>

                        <div className="notification-item-content">
                          <strong>{notification.title}</strong>
                          <p>{notification.message}</p>
                          <small>{notification.time}</small>
                        </div>

                        {notification.unread && (
                          <span className="unread-dot" />
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="notification-empty">
                      <Bell size={25} />
                      <p>No notifications yet</p>
                    </div>
                  )}
                </div>

                <div className="notification-panel-footer">
                  <button
                    type="button"
                    onClick={markAllRead}
                  >
                    <CheckCheck size={16} />
                    Mark all as read
                  </button>
                </div>

              </div>
            </>
          )}

        </div>

        {/* ADD TRANSACTION - HIDE ON TRANSACTIONS PAGE */}
        {location.pathname !== "/transactions" && (
          <button
            type="button"
            className="add-transaction-button"
            onClick={handleAddTransaction}
          >
            <Plus size={18} />
            <span>Add transaction</span>
          </button>
        )}

      </div>
    </header>
  );
}

export default Navbar;
