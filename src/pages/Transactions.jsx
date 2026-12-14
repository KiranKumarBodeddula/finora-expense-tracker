
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  Plus,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  Pencil,
  Trash2,
  X,
  Receipt,
  SlidersHorizontal,
  Download
} from "lucide-react";

import API from "../api/axios";
import "./Transactions.css";

const categories = [
  "Salary",
  "Freelance",
  "Food",
  "Shopping",
  "Transport",
  "Housing",
  "Entertainment",
  "Health",
  "Education",
  "Other"
];

const emptyForm = {
  title: "",
  category: "Food",
  type: "expense",
  amount: "",
  date: new Date().toISOString().slice(0, 10),
  note: ""
};

function normalizeTransaction(item) {
  return {
    id: item._id,
    title: item.title,
    category: item.category,
    type: item.type.toLowerCase(),
    amount: item.amount,
    date: new Date(item.date || Date.now())
      .toISOString()
      .slice(0, 10),
    note: item.description || ""
  };
}

function currency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value);
}

function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState("");

  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(
    () => searchParams.get("search") || ""
  );
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [todayTimestamp] = useState(() => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    return date.getTime();
  });

  const [showModal, setShowModal] = useState(
    () => searchParams.get("add") === "true"
  );

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  const exportTransactions = () => {
    if (filteredTransactions.length === 0) return;

    const escapeCsv = (value) =>
      `"${String(value ?? "").replaceAll('"', '""')}"`;

    const rows = [
      ["Title", "Type", "Category", "Date", "Amount", "Note"],
      ...filteredTransactions.map((item) => [
        item.title,
        item.type,
        item.category,
        item.date,
        item.amount,
        item.note
      ])
    ];

    const csv = rows
      .map((row) => row.map(escapeCsv).join(","))
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `finora-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Load transactions from MongoDB
  useEffect(() => {
    const loadTransactions = async () => {
      try {
        setApiError("");

        const response = await API.get("/transactions");
        const data = response.data.transactions || [];

        setTransactions(data.map(normalizeTransaction));
      } catch (error) {
        setApiError(
          error.response?.data?.message ||
          "Unable to load transactions. Please login again."
        );
      } finally {
        setLoading(false);
      }
    };

    loadTransactions();
  }, []);

  // Remove add parameter after opening the page
  useEffect(() => {
    if (searchParams.get("add") === "true") {
      const updatedParams = new URLSearchParams(searchParams);
      updatedParams.delete("add");

      setSearchParams(updatedParams, {
        replace: true
      });
    }
  }, [searchParams, setSearchParams]);

  // Filter transactions
  const today = new Date(todayTimestamp);
  const filteredTransactions = transactions.filter((item) => {
      const matchesSearch =
        item.title.toLowerCase().includes(search.toLowerCase()) ||
        item.category.toLowerCase().includes(search.toLowerCase());

      const matchesType =
        typeFilter === "all" || item.type === typeFilter;

      const matchesCategory =
        categoryFilter === "all" ||
        item.category === categoryFilter;

      let matchesDate = true;

      if (dateFilter !== "all") {
        const itemDate = new Date(`${item.date}T00:00:00`);

        if (dateFilter === "day") {
          matchesDate =
            itemDate.getTime() === today.getTime();
        } else if (dateFilter === "week") {
          const weekStart = new Date(today);
          const day = weekStart.getDay();
          const mondayOffset = day === 0 ? -6 : 1 - day;
          weekStart.setDate(weekStart.getDate() + mondayOffset);
          matchesDate =
            itemDate >= weekStart && itemDate <= today;
        } else if (dateFilter === "month") {
          matchesDate =
            itemDate.getFullYear() === today.getFullYear() &&
            itemDate.getMonth() === today.getMonth();
        } else if (dateFilter === "year") {
          matchesDate =
            itemDate.getFullYear() === today.getFullYear();
        }
      }

      return (
        matchesSearch &&
        matchesType &&
        matchesCategory &&
        matchesDate
      );
  });

  // Calculate income
  const totalIncome = transactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  // Calculate expenses
  const totalExpense = transactions
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  // Open add transaction modal
  function openAddModal() {
    setEditingId(null);

    setForm({
      ...emptyForm,
      date: new Date().toISOString().slice(0, 10)
    });

    setError("");
    setShowModal(true);
  }

  // Open edit transaction modal
  function openEditModal(transaction) {
    setEditingId(transaction.id);

    setForm({
      title: transaction.title,
      category: transaction.category,
      type: transaction.type,
      amount: String(transaction.amount),
      date: transaction.date,
      note: transaction.note || ""
    });

    setError("");
    setShowModal(true);
  }

  // Close modal
  function closeModal() {
    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  }

  // Add or update transaction
  async function handleSubmit(event) {
    event.preventDefault();

    if (!form.title.trim()) {
      setError("Please enter a transaction name.");
      return;
    }

    if (!form.amount || Number(form.amount) <= 0) {
      setError("Please enter an amount greater than zero.");
      return;
    }

    if (!form.date) {
      setError("Please select a date.");
      return;
    }

    const transactionData = {
      title: form.title.trim(),
      amount: Number(form.amount),
      type: form.type === "income" ? "Income" : "Expense",
      category: form.category,
      description: form.note,
      date: form.date
    };

    try {
      setSaving(true);
      setError("");
      setApiError("");

      if (editingId) {
        const response = await API.put(
          `/transactions/${editingId}`,
          transactionData
        );

        const updatedTransaction = normalizeTransaction(
          response.data.transaction
        );

        setTransactions((previousTransactions) =>
          previousTransactions.map((item) =>
            item.id === editingId ? updatedTransaction : item
          )
        );
      } else {
        const response = await API.post(
          "/transactions",
          transactionData
        );

        const newTransaction = normalizeTransaction(
          response.data.transaction
        );

        setTransactions((previousTransactions) => [
          newTransaction,
          ...previousTransactions
        ]);
      }

      window.dispatchEvent(new Event("finora:alerts-refresh"));
      closeModal();
    } catch (error) {
      setError(
        error.response?.data?.message ||
        "Something went wrong. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  // Delete transaction
  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this transaction?"
    );

    if (!confirmed) return;

    try {
      setApiError("");

      await API.delete(`/transactions/${id}`);

      setTransactions((previousTransactions) =>
        previousTransactions.filter((item) => item.id !== id)
      );
      window.dispatchEvent(new Event("finora:alerts-refresh"));
    } catch (error) {
      setApiError(
        error.response?.data?.message ||
        "Unable to delete transaction."
      );
    }
  }

  return (
    <div className="transactions-page">

      <div className="transactions-heading">
        <div>
          <h1>Transactions</h1>
          <p>Manage and track all your income and expenses.</p>
        </div>

        <div className="transactions-heading-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={exportTransactions}
            disabled={filteredTransactions.length === 0}
          >
            <Download size={18} />
            Export CSV
          </button>

          <button
            className="primary-button"
            onClick={openAddModal}
          >
            <Plus size={18} />
            Add transaction
          </button>
        </div>
      </div>

      {apiError && (
        <p style={{ color: "red", marginBottom: "15px" }}>
          {apiError}
        </p>
      )}

      <div className="transaction-summary">

        <div className="transaction-summary-card">
          <div className="transaction-summary-icon income-summary-icon">
            <ArrowUpRight size={21} />
          </div>

          <span>Total Income</span>
          <h2>{currency(totalIncome)}</h2>
        </div>

        <div className="transaction-summary-card">
          <div className="transaction-summary-icon expense-summary-icon">
            <ArrowDownRight size={21} />
          </div>

          <span>Total Expenses</span>
          <h2>{currency(totalExpense)}</h2>
        </div>

        <div className="transaction-summary-card">
          <div className="transaction-summary-icon count-summary-icon">
            <Receipt size={21} />
          </div>

          <span>Total Transactions</span>
          <h2>{transactions.length}</h2>
        </div>

      </div>

      <div className="transactions-panel">

        <div className="transactions-panel-heading">
          <div>
            <h3>All Transactions</h3>
            <p>Review your financial activity.</p>
          </div>

          <span className="transaction-count">
            {filteredTransactions.length} records
          </span>
        </div>

        <div className="transaction-filters">

          <div className="transaction-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search transactions..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          <div className="filter-control">
            <SlidersHorizontal size={16} />

            <select
              value={typeFilter}
              onChange={(event) =>
                setTypeFilter(event.target.value)
              }
            >
              <option value="all">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>

          <div className="filter-control">
            <select
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(event.target.value)
              }
            >
              <option value="all">All categories</option>

              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-control">
            <select
              value={dateFilter}
              onChange={(event) =>
                setDateFilter(event.target.value)
              }
              aria-label="Filter transactions by date"
            >
              <option value="all">All dates</option>
              <option value="day">Today</option>
              <option value="week">This week</option>
              <option value="month">This month</option>
              <option value="year">This year</option>
            </select>
          </div>

        </div>

        <div className="transactions-table-wrapper">

          <table className="transactions-list-table">

            <thead>
              <tr>
                <th>TRANSACTION</th>
                <th>TYPE</th>
                <th>CATEGORY</th>
                <th>DATE</th>
                <th>AMOUNT</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>

              {loading && (
                <tr>
                  <td colSpan="6" className="empty-transactions">
                    Loading transactions...
                  </td>
                </tr>
              )}

              {!loading && filteredTransactions.map((item) => (
                <tr key={item.id}>

                  <td>
                    <div className="transaction-title-cell">

                      <div className={`transaction-type-icon ${item.type}`}>
                        {item.type === "income" ? (
                          <ArrowDownRight size={18} />
                        ) : (
                          <ArrowUpRight size={18} />
                        )}
                      </div>

                      <div>
                        <strong>{item.title}</strong>
                        <small>
                          {item.note || "No description"}
                        </small>
                      </div>

                    </div>
                  </td>

                  <td>
                    <span className={`type-badge ${item.type}`}>
                      {item.type}
                    </span>
                  </td>

                  <td>{item.category}</td>

                  <td>
                    {new Date(`${item.date}T00:00:00`).toLocaleDateString(
                      "en-IN",
                      {
                        day: "2-digit",
                        month: "short",
                        year: "numeric"
                      }
                    )}
                  </td>

                  <td>
                    <strong className={`table-amount ${item.type}`}>
                      {item.type === "income" ? "+" : "-"}
                      {currency(Number(item.amount))}
                    </strong>
                  </td>

                  <td>
                    <div className="table-actions">

                      <button
                        className="edit-action"
                        title="Edit transaction"
                        onClick={() => openEditModal(item)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        className="delete-action"
                        title="Delete transaction"
                        onClick={() => handleDelete(item.id)}
                      >
                        <Trash2 size={16} />
                      </button>

                    </div>
                  </td>

                </tr>
              ))}

              {!loading && filteredTransactions.length === 0 && (
                <tr>
                  <td colSpan="6" className="empty-transactions">
                    No transactions found. Try changing your filters or add a transaction.
                  </td>
                </tr>
              )}

            </tbody>
          </table>

        </div>
      </div>

      {showModal && (

        <div className="transaction-modal-overlay">

          <div className="transaction-modal">

            <div className="transaction-modal-heading">

              <div>
                <h2>
                  {editingId ? "Edit Transaction" : "Add Transaction"}
                </h2>

                <p>Enter the details of your transaction.</p>
              </div>

              <button
                className="modal-close-button"
                onClick={closeModal}
                type="button"
                aria-label="Close"
              >
                <X size={21} />
              </button>

            </div>

            <form onSubmit={handleSubmit}>

              <label>Transaction name</label>

              <input
                type="text"
                placeholder="e.g. Grocery shopping"
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
              />

              <label>Transaction type</label>

              <div className="transaction-type-selector">

                <button
                  type="button"
                  className={
                    form.type === "expense"
                      ? "selected expense-selected"
                      : ""
                  }
                  onClick={() =>
                    setForm({ ...form, type: "expense" })
                  }
                >
                  Expense
                </button>

                <button
                  type="button"
                  className={
                    form.type === "income"
                      ? "selected income-selected"
                      : ""
                  }
                  onClick={() =>
                    setForm({ ...form, type: "income" })
                  }
                >
                  Income
                </button>

              </div>

              <label>Amount (₹)</label>

              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Enter amount"
                value={form.amount}
                onChange={(event) =>
                  setForm({ ...form, amount: event.target.value })
                }
              />

              <label>Category</label>

              <select
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.target.value })
                }
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <label>Date</label>

              <input
                type="date"
                value={form.date}
                onChange={(event) =>
                  setForm({ ...form, date: event.target.value })
                }
              />

              <label>Note (optional)</label>

              <textarea
                placeholder="Add a short description..."
                rows="3"
                value={form.note}
                onChange={(event) =>
                  setForm({ ...form, note: event.target.value })
                }
              />

              {error && (
                <p className="transaction-form-error">
                  {error}
                </p>
              )}

              <div className="transaction-modal-actions">

                <button
                  type="button"
                  className="cancel-modal-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save changes"
                      : "Add transaction"}
                </button>

              </div>

            </form>

          </div>
        </div>

      )}

    </div>
  );
}

export default Transactions;
