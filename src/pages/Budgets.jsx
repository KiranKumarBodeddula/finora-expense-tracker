
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import {
  Plus,
  Pencil,
  Trash2,
  Wallet,
  TrendingUp,
  AlertCircle,
  CalendarDays,
  Clock3
} from "lucide-react";

import API from "../api/axios";
import {
  getBillOccurrence,
  loadBillPlans,
  saveBillPlans
} from "../utils/billPlans";
import { formatMoney } from "../utils/financeStorage";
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
  const [billPlanState, setBillPlanState] = useState(() => {
    try {
      return { plans: loadBillPlans(), error: "" };
    } catch (error) {
      return { plans: [], error: error.message };
    }
  });
  const billPlans = billPlanState.plans;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState(billPlanState.error);

  const [showModal, setShowModal] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [showBillModal, setShowBillModal] = useState(false);
  const [editingBill, setEditingBill] = useState(null);
  const [billError, setBillError] = useState("");
  const [savingBillId, setSavingBillId] = useState(null);

  const [formData, setFormData] = useState({
    category: "Food",
    limit: ""
  });
  const [billForm, setBillForm] = useState({
    title: "",
    category: "",
    amount: "",
    dueDay: ""
  });

  const initializedRef = useRef(false);
  const savingBillIdRef = useRef(null);

  // Load transactions and budgets from MongoDB
  useEffect(() => {
    if (initializedRef.current) return;

    initializedRef.current = true;

    const fetchData = async () => {
      setLoading(true);
      setApiError("");

      // Load transactions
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

      // Load budgets and migrate old browser budgets if necessary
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

          // Move existing browser budgets into MongoDB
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

  const openAddBillModal = () => {
    setEditingBill(null);
    setBillError("");
    setBillForm({
      title: "",
      category: "",
      amount: "",
      dueDay: ""
    });
    setShowBillModal(true);
  };

  const openEditBillModal = (bill) => {
    setEditingBill(bill);
    setBillError("");
    setBillForm({
      title: bill.title,
      category: bill.category,
      amount: String(bill.amount),
      dueDay: String(bill.dueDay)
    });
    setShowBillModal(true);
  };

  const handleBillSubmit = (event) => {
    event.preventDefault();

    const amount = Number(billForm.amount);
    const dueDay = Number(billForm.dueDay);

    if (!billForm.title.trim()) {
      setBillError("Enter a name for this monthly payment.");
      return;
    }

    if (!billForm.category) {
      setBillError("Choose a category for this monthly payment.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setBillError("Enter an amount greater than zero.");
      return;
    }

    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
      setBillError("Choose a due day between 1 and 31.");
      return;
    }

    const updatedBill = {
      ...(editingBill || {}),
      id: editingBill?.id || crypto.randomUUID(),
      title: billForm.title.trim(),
      category: billForm.category,
      amount,
      dueDay,
      paidPeriods: editingBill?.paidPeriods || []
    };
    const updatedPlans = editingBill
      ? billPlans.map((bill) =>
          bill.id === editingBill.id ? updatedBill : bill
        )
      : [...billPlans, updatedBill];

    try {
      saveBillPlans(updatedPlans);
      setBillPlanState({ plans: updatedPlans, error: "" });
      setShowBillModal(false);
      setEditingBill(null);
    } catch (error) {
      setBillError(error.message);
    }
  };

  const deleteBillPlan = (id) => {
    const confirmed = window.confirm(
      "Delete this monthly payment reminder?"
    );
    if (!confirmed) return;

    const updatedPlans = billPlans.filter((bill) => bill.id !== id);
    try {
      saveBillPlans(updatedPlans);
      setBillPlanState({ plans: updatedPlans, error: "" });
    } catch (error) {
      setApiError(error.message);
    }
  };

  const markBillPaid = async (bill) => {
    const occurrence = getBillOccurrence(bill);
    const paidPeriods = bill.paidPeriods || [];
    if (
      paidPeriods.includes(occurrence.dueKey) ||
      (bill.recurrence !== "weekly" &&
        paidPeriods.includes(occurrence.monthKey)) ||
      savingBillIdRef.current === bill.id
    ) {
      return;
    }

    const updatedPlans = billPlans.map((item) =>
      item.id === bill.id
        ? {
            ...item,
            paidPeriods: [
              ...paidPeriods,
              occurrence.dueKey,
              ...(bill.recurrence !== "weekly"
                ? [occurrence.monthKey]
                : [])
            ],
            lastPaidDate: new Date().toISOString().slice(0, 10),
            lastPaidDueDate: occurrence.dueKey
          }
        : item
    );

    savingBillIdRef.current = bill.id;
    setSavingBillId(bill.id);
    setApiError("");

    try {
      const response = await API.post("/transactions", {
        title: bill.title,
        amount: Number(bill.amount),
        type: "Expense",
        category: bill.category,
        description: `Recurring payment: ${bill.title}`,
        date: new Date().toISOString().slice(0, 10)
      });

      const transaction = normalizeTransaction(response.data.transaction);
      setTransactions((previous) => [transaction, ...previous]);
      setBillPlanState({ plans: updatedPlans, error: "" });

      try {
        saveBillPlans(updatedPlans);
      } catch (error) {
        setApiError(
          `Payment was added to transactions, but the reminder status could not be saved. ${error.message}`
        );
      }

      window.dispatchEvent(new Event("finora:alerts-refresh"));
    } catch (error) {
      setApiError(
        error.response?.data?.message ||
        "Unable to add this payment to transactions. Please try again."
      );
    } finally {
      savingBillIdRef.current = null;
      setSavingBillId(null);
    }
  };

  // Current month
  const currentMonth = new Date().toISOString().slice(0, 7);

  // Calculate spending for a category
  const getSpent = useCallback(
    (category) => {
      return transactions
        .filter(
          (item) =>
            item.type === "expense" &&
            item.category === category &&
            item.date.startsWith(currentMonth)
        )
        .reduce((total, item) => total + item.amount, 0);
    },
    [transactions, currentMonth]
  );

  // Total budget
  const totalBudget = useMemo(() => {
    return budgets.reduce(
      (total, item) => total + Number(item.limit),
      0
    );
  }, [budgets]);

  // Total spent within configured budgets
  const totalSpent = useMemo(() => {
    return budgets.reduce(
      (total, item) => total + getSpent(item.category),
      0
    );
  }, [budgets, getSpent]);

  const remaining = totalBudget - totalSpent;

  // Open add modal
  const openAddModal = () => {
    setEditingBudget(null);

    setFormData({
      category: "Food",
      limit: ""
    });

    setShowModal(true);
  };

  // Open edit modal
  const openEditModal = (budget) => {
    setEditingBudget(budget);

    setFormData({
      category: budget.category,
      limit: budget.limit
    });

    setShowModal(true);
  };

  // Add or update budget in MongoDB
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
        window.dispatchEvent(new Event("finora:alerts-refresh"));
      } else {
        response = await API.post("/budgets", {
          category: formData.category,
          limit
        });

        const newBudget = normalizeBudget(response.data.budget);

        setBudgets((previous) => [...previous, newBudget]);
        window.dispatchEvent(new Event("finora:alerts-refresh"));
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

  // Delete budget from MongoDB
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
      window.dispatchEvent(new Event("finora:alerts-refresh"));
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to delete budget. Please try again.";

      setApiError(message);
      alert(message);
    }
  };

  const formatCurrency = formatMoney;

  return (
    <div className="budgets-page">

      <div className="budgets-heading">
        <div>
          <h1>My Budgets</h1>
          <p>
            Plan your spending and stay in control of your money.
          </p>
        </div>

        <div className="budgets-heading-actions">
          <button
            type="button"
            className="add-bill-btn"
            onClick={openAddBillModal}
          >
            <CalendarDays size={18} />
            Add monthly bill
          </button>
          <button
            className="add-budget-btn"
            onClick={openAddModal}
          >
            <Plus size={18} />
            Add Budget
          </button>
        </div>
      </div>

      {apiError && (
        <p style={{ color: "red", marginBottom: "15px" }}>
          {apiError}
        </p>
      )}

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

      <div className="budget-section bill-plans-section">
        <div className="budget-section-heading">
          <div>
            <h3>Monthly plans & bills</h3>
            <p>Reminders are saved in this browser and stay separate from spending budgets. In-app alerts appear while Finora is open; record a transaction separately to include a payment in spending.</p>
          </div>
          <span>{billPlans.length} reminders</span>
        </div>

        {billPlans.length === 0 ? (
          <div className="bill-plans-empty">
            <CalendarDays size={27} />
            <p>Add recurring payments such as rent, utilities, or subscriptions.</p>
            <button type="button" onClick={openAddBillModal}>
              Add your first reminder
            </button>
          </div>
        ) : (
          <div className="bill-plan-list">
            {billPlans.map((bill) => {
              const occurrence = getBillOccurrence(bill);
              const isPaid = (bill.paidPeriods || []).includes(
                occurrence.monthKey
              );
              const isOverdue =
                !isPaid && occurrence.dayDifference < 0;
              const nextDueDate = isPaid
                ? getBillOccurrence(
                    bill,
                    new Date(
                      new Date().getFullYear(),
                      new Date().getMonth() + 1,
                      1
                    )
                  ).dueDate
                : occurrence.dueDate;

              return (
              <div className="bill-plan-item" key={bill.id}>
                <div className="bill-plan-icon">
                  <Clock3 size={19} />
                </div>
                <div className="bill-plan-info">
                  <strong>{bill.title}</strong>
                  <span>
                    {bill.category} · Next due{" "}
                    {nextDueDate.toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short"
                    })}
                  </span>
                </div>
                <strong className="bill-plan-amount">
                  {formatCurrency(bill.amount)}
                </strong>
                <span
                  className={`bill-plan-status ${
                    isPaid ? "paid" : isOverdue ? "overdue" : "upcoming"
                  }`}
                >
                  {isPaid ? "Paid" : isOverdue ? "Overdue" : "Upcoming"}
                </span>
                <button
                  type="button"
                  className={`bill-paid-toggle ${isPaid ? "is-paid" : ""}`}
                  onClick={() => markBillPaid(bill)}
                  disabled={isPaid || savingBillId === bill.id}
                >
                  {isPaid
                    ? "Paid"
                    : savingBillId === bill.id
                      ? "Adding..."
                      : "Mark paid"}
                </button>
                <div className="budget-actions">
                  <button
                    type="button"
                    aria-label={`Edit ${bill.title} reminder`}
                    onClick={() => openEditBillModal(bill)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${bill.title} reminder`}
                    onClick={() => deleteBillPlan(bill.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>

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

      {showBillModal && (
        <div
          className="budget-modal-overlay"
          onClick={() => setShowBillModal(false)}
        >
          <div
            className="budget-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <h2>{editingBill ? "Edit payment reminder" : "Add monthly payment"}</h2>
            <p>Set a recurring monthly bill for an in-app alert up to 3 days before its due date. Marking it paid will add an expense transaction.</p>

            <form onSubmit={handleBillSubmit}>
              <label htmlFor="bill-title">Payment name</label>
              <input
                id="bill-title"
                type="text"
                placeholder="Enter payment name"
                value={billForm.title}
                onChange={(event) =>
                  setBillForm({ ...billForm, title: event.target.value })
                }
                required
              />

              <label htmlFor="bill-category">Category</label>
              <select
                id="bill-category"
                value={billForm.category}
                onChange={(event) =>
                  setBillForm({ ...billForm, category: event.target.value })
                }
              >
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <label htmlFor="bill-amount">Monthly amount (₹)</label>
              <input
                id="bill-amount"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Enter amount"
                value={billForm.amount}
                onChange={(event) =>
                  setBillForm({ ...billForm, amount: event.target.value })
                }
                required
              />

              <label htmlFor="bill-due-day">Due day of each month</label>
              <input
                id="bill-due-day"
                type="number"
                min="1"
                max="31"
                step="1"
                placeholder="Enter due day (1-31)"
                value={billForm.dueDay}
                onChange={(event) =>
                  setBillForm({ ...billForm, dueDay: event.target.value })
                }
                required
              />

              {billError && <p className="bill-form-error">{billError}</p>}

              <div className="budget-modal-actions">
                <button
                  type="button"
                  className="cancel-budget-btn"
                  onClick={() => setShowBillModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="save-budget-btn">
                  {editingBill ? "Save changes" : "Save reminder"}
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
