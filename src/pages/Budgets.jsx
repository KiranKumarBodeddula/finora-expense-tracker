
import { useEffect, useMemo, useRef, useState } from "react";

import {
  Plus,
  Pencil,
  Trash2,
  Wallet,
  TrendingUp,
  AlertCircle
} from "lucide-react";

import API from "../api/axios";
import "./Budgets.css";

const STORAGE_KEY = "finora_budgets";

const categories = [
  "Food",
  "Shopping",
  "Transport",
  "Housing",
  "Entertainment",
  "Health",
  "Education",
  "Other"
];

const defaultBudgets = [
  { category: "Food", limit: 5000 },
  { category: "Shopping", limit: 4000 },
  { category: "Transport", limit: 2500 }
];

function normalizeTransaction(item) {
  return {
    id: item._id,
    category: item.category,
    type: item.type.toLowerCase(),
    amount: Number(item.amount),
    date: new Date(item.date || Date.now())
      .toISOString()
      .slice(0, 10)
  };
}

function normalizeBudget(item) {
  return {
    id: item._id,
    category: item.category,
    limit: Number(item.limit)
  };
}

function Budgets() {
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);

  const [formData, setFormData] = useState({
    category: "Food",
    limit: ""
  });

  // Prevent duplicate migration during React StrictMode development.
  const initializedRef = useRef(false);

  // Load transactions and budgets from MongoDB.
  useEffect(() => {
    if (initializedRef.current) return;

    initializedRef.current = true;

    const fetchData = async () => {
      setLoading(true);
      setApiError("");

      // Load transactions.
      try {
        const transactionResponse = await API.get("/transactions");

        const transactionData =
          transactionResponse.data.transactions || [];

        setTransactions(transactionData.map(normalizeTransaction));
      } catch (error) {
        setApiError(
          error.response?.data?.message ||
          "Unable to load spending data. Please login again."
        );
      }

      // Load budgets and migrate old browser budgets if necessary.
      try {
        const budgetResponse = await API.get("/budgets");

        let budgetData = budgetResponse.data.budgets || [];

        if (budgetData.length === 0) {
          let oldBudgets = [];

          try {
            const saved = localStorage.getItem(STORAGE_KEY);

            oldBudgets = saved
              ? JSON.parse(saved)
              : defaultBudgets;
          } catch {
            oldBudgets = defaultBudgets;
          }

          // Move existing browser budgets into MongoDB.
          if (Array.isArray(oldBudgets) && oldBudgets.length > 0) {
            const migratedBudgets = [];

            for (const item of oldBudgets) {
              try {
                const response = await API.post("/budgets", {
                  category: item.category,
                  limit: Number(item.limit)
                });

                migratedBudgets.push(response.data.budget);
              } catch (error) {
                if (error.response?.status !== 409) {
                  throw error;
                }
              }
            }

            budgetData = migratedBudgets;
          }
        }

        setBudgets(budgetData.map(normalizeBudget));
      } catch (error) {
        setApiError(
          error.response?.data?.message ||
          "Unable to load budgets. Please try again."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Current month.
  const currentMonth = new Date().toISOString().slice(0, 7);

  // Calculate spending for a category.
  const getSpent = (category) => {
    return transactions
      .filter(
        (item) =>
          item.type === "expense" &&
          item.category === category &&
          item.date.startsWith(currentMonth)
      )
      .reduce((total, item) => total + item.amount, 0);
  };

  // Total budget.
  const totalBudget = useMemo(() => {
    return budgets.reduce(
      (total, item) => total + Number(item.limit),
      0
    );
  }, [budgets]);

  // Total spent within configured budgets.
  const totalSpent = useMemo(() => {
    return budgets.reduce(
      (total, item) => total + getSpent(item.category),
      0
    );
  }, [budgets, transactions]);

  const remaining = totalBudget - totalSpent;

  // Open add modal.
  const openAddModal = () => {
    setEditingBudget(null);

    setFormData({
      category: "Food",
      limit: ""
    });

    setShowModal(true);
  };

  // Open edit modal.
  const openEditModal = (budget) => {
    setEditingBudget(budget);

    setFormData({
      category: budget.category,
      limit: budget.limit
    });

    setShowModal(true);
  };

  // Add or update budget in MongoDB.
  const handleSubmit = async (event) => {
    event.preventDefault();

    const limit = Number(formData.limit);

    if (!Number.isFinite(limit) || limit <= 0) {
      alert("Please enter a valid budget amount.");
      return;
    }

    if (!editingBudget) {
      const exists = budgets.some(
        (item) => item.category === formData.category
      );

      if (exists) {
        alert("A budget already exists for this category.");
        return;
      }
    }

    setSaving(true);
    setApiError("");

    try {
      let response;

      if (editingBudget) {
        response = await API.put(
          `/budgets/${editingBudget.id}`,
          {
            category: formData.category,
            limit
          }
        );

        const updatedBudget = normalizeBudget(response.data.budget);

        setBudgets((previous) =>
          previous.map((item) =>
            item.id === editingBudget.id ? updatedBudget : item
          )
        );
      } else {
        response = await API.post("/budgets", {
          category: formData.category,
          limit
        });

        const newBudget = normalizeBudget(response.data.budget);

        setBudgets((previous) => [...previous, newBudget]);
      }

      setShowModal(false);
      setEditingBudget(null);
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to save budget. Please try again.";

      setApiError(message);
      alert(message);
    } finally {
      setSaving(false);
    }
  };

  // Delete budget from MongoDB.
  const deleteBudget = async (id) => {
    if (
      !window.confirm("Are you sure you want to delete this budget?")
    ) {
      return;
    }

    setApiError("");

    try {
      await API.delete(`/budgets/${id}`);

      setBudgets((previous) =>
        previous.filter((item) => item.id !== id)
      );
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to delete budget. Please try again.";

      setApiError(message);
      alert(message);
    }
  };

  // Format currency.
  const formatCurrency = (amount) =>
    `₹${Number(amount).toLocaleString("en-IN", {
      maximumFractionDigits: 2
    })}`;

  return (
    <div className="budgets-page">

      {/* HEADING */}
      <div className="budgets-heading">
        <div>
          <h1>My Budgets</h1>
          <p>
            Plan your spending and stay in control of your money.
          </p>
        </div>

        <button
          className="add-budget-btn"
          onClick={openAddModal}
        >
          <Plus size={18} />
          Add Budget
        </button>
      </div>

      {apiError && (
        <p style={{ color: "red", marginBottom: "15px" }}>
          {apiError}
        </p>
      )}

      {/* SUMMARY */}
      <div className="budget-summary">

        <div className="budget-summary-card">
          <div className="budget-summary-icon purple">
            <Wallet size={21} />
          </div>

          <span>Total Budget</span>
          <h2>{formatCurrency(totalBudget)}</h2>
        </div>

        <div className="budget-summary-card">
          <div className="budget-summary-icon orange">
            <TrendingUp size={21} />
          </div>

          <span>Total Spent</span>
          <h2>{formatCurrency(totalSpent)}</h2>
        </div>

        <div className="budget-summary-card">
          <div className="budget-summary-icon green">
            <Wallet size={21} />
          </div>

          <span>Remaining</span>

          <h2 className={remaining < 0 ? "over-budget" : ""}>
            {formatCurrency(remaining)}
          </h2>
        </div>

      </div>

      {/* CATEGORY BUDGETS */}
      <div className="budget-section">

        <div className="budget-section-heading">
          <div>
            <h3>Category Budgets</h3>
            <p>Monthly spending limits and progress</p>
          </div>

          <span>{budgets.length} budgets</span>
        </div>

        {loading ? (
          <div className="budget-empty">
            <Wallet size={35} />
            <h3>Loading budgets...</h3>
          </div>
        ) : budgets.length === 0 ? (
          <div className="budget-empty">
            <Wallet size={35} />
            <h3>No budgets yet</h3>
            <p>
              Create your first category budget to track spending.
            </p>

            <button onClick={openAddModal}>
              Create Budget
            </button>
          </div>
        ) : (

          <div className="budget-list">

            {budgets.map((budget) => {
              const spent = getSpent(budget.category);

              const percentage =
                budget.limit > 0
                  ? (spent / budget.limit) * 100
                  : 0;

              const isOver = percentage > 100;
              const isWarning = percentage >= 80 && !isOver;

              return (
                <div className="budget-item" key={budget.id}>

                  <div className="budget-item-top">

                    <div>
                      <h3>{budget.category}</h3>

                      <p>
                        {formatCurrency(spent)} spent of{" "}
                        {formatCurrency(budget.limit)}
                      </p>
                    </div>

                    <div className="budget-actions">

                      <button
                        aria-label="Edit budget"
                        onClick={() => openEditModal(budget)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        aria-label="Delete budget"
                        onClick={() => deleteBudget(budget.id)}
                      >
                        <Trash2 size={16} />
                      </button>

                    </div>

                  </div>

                  <div className="budget-progress-track">

                    <div
                      className={`budget-progress-fill ${
                        isOver
                          ? "danger"
                          : isWarning
                            ? "warning"
                            : ""
                      }`}
                      style={{
                        width: `${Math.min(percentage, 100)}%`
                      }}
                    />

                  </div>

                  <div className="budget-item-bottom">

                    <span
                      className={
                        isOver
                          ? "over-budget"
                          : isWarning
                            ? "warning-text"
                            : ""
                      }
                    >
                      {isOver
                        ? "Over budget"
                        : isWarning
                          ? "Near budget limit"
                          : `${Math.round(percentage)}% used`}
                    </span>

                    <strong>
                      {formatCurrency(
                        Math.abs(budget.limit - spent)
                      )}{" "}
                      {isOver ? "over" : "left"}
                    </strong>

                  </div>

                  {isOver && (
                    <div className="budget-alert">
                      <AlertCircle size={15} />
                      You have exceeded this category budget.
                    </div>
                  )}

                </div>
              );
            })}

          </div>
        )}

      </div>

      {/* ADD / EDIT BUDGET MODAL */}
      {showModal && (

        <div
          className="budget-modal-overlay"
          onClick={() => !saving && setShowModal(false)}
        >

          <div
            className="budget-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <h2>
              {editingBudget ? "Edit Budget" : "Create Budget"}
            </h2>

            <p>
              Set a monthly spending limit for a category.
            </p>

            <form onSubmit={handleSubmit}>

              <label>Category</label>

              <select
                value={formData.category}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    category: event.target.value
                  })
                }
                disabled={Boolean(editingBudget) || saving}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <label>Monthly Budget Amount (₹)</label>

              <input
                type="number"
                min="1"
                step="0.01"
                placeholder="Enter amount"
                value={formData.limit}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    limit: event.target.value
                  })
                }
                required
                disabled={saving}
              />

              <div className="budget-modal-actions">

                <button
                  type="button"
                  className="cancel-budget-btn"
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-budget-btn"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Budget"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}

export default Budgets;
