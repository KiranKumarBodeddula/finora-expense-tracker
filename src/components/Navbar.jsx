
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Bell,
  Plus,
  X,
  CheckCheck,
  Menu,
  CalendarDays,
  CircleAlert
} from "lucide-react";
import {
  useNavigate,
  useLocation
} from "react-router-dom";
import API from "../api/axios";
import { getBillDueInfo, loadBillPlans } from "../utils/billPlans";
import { formatMoney, loadFinanceSettings } from "../utils/financeStorage";
import { useProductMode } from "../contexts/useProductMode";
import "./Navbar.css";

function formatCurrency(value) {
  return formatMoney(value);
}

function getNotificationStorageKey() {
  try {
    const user = JSON.parse(localStorage.getItem("finora_user") || "{}");
    const identity = user._id || user.id || user.email || "default";
    return `finora_notification_reads:${encodeURIComponent(
      String(identity).toLowerCase()
    )}`;
  } catch (error) {
    console.error("Unable to identify notification owner:", error);
    return "finora_notification_reads:default";
  }
}

function Navbar({ onMenuClick }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { modes, activeMode, changeActiveMode } = useProductMode();

  const [search, setSearch] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState("");
  const notificationStorageKey = getNotificationStorageKey();

  const unreadCount = notifications.filter(
    (notification) => notification.unread
  ).length;

  const refreshNotifications = useCallback(async () => {
    if (activeMode === "business") {
      setNotifications([]);
      return;
    }
    if (!localStorage.getItem("finora_token")) {
      setNotifications([]);
      return;
    }

    try {
      const [budgetResponse, transactionResponse] = await Promise.all([
        API.get("/budgets"),
        API.get("/transactions")
      ]);
      const budgets = budgetResponse.data.budgets || [];
      const transactions = transactionResponse.data.transactions || [];
      const settings = loadFinanceSettings();
      const currentMonth = new Date().toISOString().slice(0, 7);
      const spendingByCategory = new Map();

      transactions.forEach((transaction) => {
        const transactionDate = new Date(transaction.date || Date.now());
        if (Number.isNaN(transactionDate.getTime())) return;
        const transactionMonth = transactionDate.toISOString().slice(0, 7);

        if (
          String(transaction.type).toLowerCase() !== "expense" ||
          transactionMonth !== currentMonth
        ) {
          return;
        }

        spendingByCategory.set(
          transaction.category,
          (spendingByCategory.get(transaction.category) || 0) +
            Number(transaction.amount)
        );
      });

      const alerts = [];

      if (settings.budgetAlerts) budgets.forEach((budget) => {
        const limit = Number(budget.limit);
        const spent = spendingByCategory.get(budget.category) || 0;
        if (!Number.isFinite(limit) || limit <= 0) return;

        const percentage = (spent / limit) * 100;
        if (percentage > 100) {
          alerts.push({
            id: `budget-${budget._id}-${currentMonth}-overspent`,
            title: `${budget.category} budget overspent`,
            message: `${formatCurrency(spent)} spent of ${formatCurrency(limit)} this month.`,
            time: `${formatCurrency(spent - limit)} over budget`,
            kind: "budget",
            urgent: true
          });
        } else if (percentage === 100) {
          alerts.push({
            id: `budget-${budget._id}-${currentMonth}-reached`,
            title: `${budget.category} budget reached`,
            message: `You have used the full ${formatCurrency(limit)} budget this month.`,
            time: "100% used",
            kind: "budget",
            urgent: true
          });
        } else if (percentage >= 80) {
          alerts.push({
            id: `budget-${budget._id}-${currentMonth}-warning`,
            title: `${budget.category} budget nearly reached`,
            message: `${formatCurrency(spent)} spent of ${formatCurrency(limit)} this month.`,
            time: `${Math.round(percentage)}% used`,
            kind: "budget",
            urgent: false
          });
        }
      });

      const today = new Date();
      if (settings.billAlerts) loadBillPlans().forEach((plan) => {
        const dueInfo = getBillDueInfo(plan, today);
        if (
          !dueInfo ||
          (plan.paidPeriods || []).includes(dueInfo.monthKey)
        ) {
          return;
        }

        alerts.push({
          id: `bill-${plan.id}-${dueInfo.dueKey}`,
          title: `${plan.title} payment reminder`,
          message: `${formatCurrency(Number(plan.amount))} · ${plan.category}`,
          time: `${dueInfo.message} · ${dueInfo.dueDate.toLocaleDateString(
            "en-IN",
            { day: "numeric", month: "short" }
          )}`,
          kind: "bill",
          urgent: dueInfo.urgent
        });
      });

      alerts.sort((first, second) => Number(second.urgent) - Number(first.urgent));

      let readIds = [];
      let readStateError = "";
      try {
        const savedReadIds = localStorage.getItem(notificationStorageKey);
        readIds = savedReadIds ? JSON.parse(savedReadIds) : [];
        if (!Array.isArray(readIds)) {
          throw new Error("Saved notification read state is invalid.");
        }
      } catch (error) {
        console.error("Unable to load notification read state:", error);
        readStateError = "Unable to load notification read state.";
      }

      setNotifications(
        alerts.map((notification) => ({
          ...notification,
          unread: !readIds.includes(notification.id)
        }))
      );
      setNotificationError(readStateError);
    } catch (error) {
      console.error("Unable to refresh finance notifications:", error);
      setNotificationError(
        error.message || "Unable to refresh finance notifications."
      );
    }
  }, [notificationStorageKey, activeMode]);

  useEffect(() => {
    const initialRefreshId = window.setTimeout(
      refreshNotifications,
      0
    );

    const handleRefresh = () => refreshNotifications();
    window.addEventListener("focus", handleRefresh);
    window.addEventListener("storage", handleRefresh);
    window.addEventListener("finora:alerts-refresh", handleRefresh);
    window.addEventListener("finora:settings-updated", handleRefresh);
    window.addEventListener("finora:mode-updated", handleRefresh);

    const intervalId = window.setInterval(refreshNotifications, 5 * 60 * 1000);

    return () => {
      window.removeEventListener("focus", handleRefresh);
      window.removeEventListener("storage", handleRefresh);
      window.removeEventListener("finora:alerts-refresh", handleRefresh);
      window.removeEventListener("finora:settings-updated", handleRefresh);
      window.removeEventListener("finora:mode-updated", handleRefresh);
      window.clearTimeout(initialRefreshId);
      window.clearInterval(intervalId);
    };
  }, [refreshNotifications]);

  const handleAddTransaction = () => {
    navigate(activeMode === "business" ? "/business/sales" : "/transactions?add=true");
  };

  const handleSearch = (event) => {
    event.preventDefault();

    if (!search.trim()) return;

    navigate(activeMode === "business"
      ? `/business/products?search=${encodeURIComponent(search.trim())}`
      : `/transactions?search=${encodeURIComponent(search.trim())}`);
  };

  const markAllRead = () => {
    const readIds = notifications.map((notification) => notification.id);

    try {
      localStorage.setItem(notificationStorageKey, JSON.stringify(readIds));
      setNotifications((previous) =>
        previous.map((notification) => ({ ...notification, unread: false }))
      );
      setNotificationError("");
    } catch (error) {
      console.error("Unable to save notification read state:", error);
      setNotificationError("Unable to mark notifications as read.");
    }
  };

  return (
    <header className="top-navbar">

      {/* WORKSPACE HEADING */}
      <div className="navbar-left">
        <button
          type="button"
          className="mobile-menu-button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>

        <div className="navbar-heading">
          <span>{activeMode === "business" ? "BUSINESS FINANCE" : "PERSONAL FINANCE"}</span>
          <h2>My Workspace</h2>
        </div>
        {modes.length > 1 && (
          <label className="product-mode-switch">
            <select
              aria-label="Switch Finora mode"
              value={activeMode}
              onChange={(event) => {
                try {
                  changeActiveMode(event.target.value);
                } catch (modeError) {
                  console.error("Unable to switch workspace:", modeError);
                }
              }}
            >
              <option value="personal">Personal</option>
              <option value="business">Business</option>
            </select>
          </label>
        )}
      </div>

      <div className="navbar-actions">

        {/* SEARCH BAR */}
        <form className="navbar-search" onSubmit={handleSearch}>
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
        </form>

        {/* NOTIFICATIONS */}
        <div className="notification-wrapper">

          <button
            type="button"
            className={`notification-button ${
              showNotifications ? "active" : ""
            }`}
            onClick={() => {
              if (!showNotifications) refreshNotifications();
              setShowNotifications(!showNotifications);
            }}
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

                {notificationError && (
                  <p className="notification-error" role="alert">
                    {notificationError}
                  </p>
                )}

                <div className="notification-list">
                  {notifications.length > 0 ? (
                    notifications.map((notification) => (
                      <div
                        key={notification.id}
                        className={`notification-item ${
                          notification.unread ? "unread" : ""
                        } ${notification.urgent ? "urgent" : ""}`}
                      >
                        <div className={`notification-item-icon ${notification.kind}`}>
                          {notification.kind === "bill" ? (
                            <CalendarDays size={17} />
                          ) : (
                            <CircleAlert size={17} />
                          )}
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
                    disabled={unreadCount === 0}
                  >
                    <CheckCheck size={16} />
                    Mark all as read
                  </button>
                  <button
                    type="button"
                    className="notification-manage-link"
                    onClick={() => {
                      setShowNotifications(false);
                      navigate("/budgets");
                    }}
                  >
                    Manage budgets & bills
                  </button>
                </div>

              </div>
            </>
          )}

        </div>

        {/* ADD TRANSACTION - HIDE ON TRANSACTIONS PAGE */}
        {activeMode === "business" || location.pathname !== "/transactions" ? (
          <button
            type="button"
            className="add-transaction-button"
            onClick={handleAddTransaction}
            aria-label={activeMode === "business" ? "New sale" : "Add transaction"}
          >
            <Plus size={18} />
            <span>{activeMode === "business" ? "New sale" : "Add transaction"}</span>
          </button>
        ) : null}

      </div>
    </header>
  );
}

export default Navbar;
