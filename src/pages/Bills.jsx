import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Pause,
  Pencil,
  Play,
  Plus,
  Receipt,
  SkipForward,
  Trash2,
  X
} from "lucide-react";
import API from "../api/axios";
import {
  advanceBillDueDate,
  getBillOccurrence,
  loadBillPlans,
  saveBillPlans
} from "../utils/billPlans";
import { formatDate, formatMoney } from "../utils/financeStorage";
import "./ProductPages.css";

const categories = [
  "Housing",
  "Utilities",
  "Subscriptions",
  "Insurance",
  "Loan",
  "Transport",
  "Education",
  "Household",
  "Other"
];

const emptyBill = {
  title: "",
  amount: "",
  category: "",
  dueDate: "",
  recurrence: "monthly",
  reminderDaysBefore: "3"
};

function getInitialBills() {
  try {
    return { bills: loadBillPlans(), error: "" };
  } catch (error) {
    return { bills: [], error: error.message };
  }
}

function getBillStatus(bill, occurrence) {
  if (bill.cancelled) return "Cancelled";
  if (bill.paused) return "Paused";

  const paidPeriods = bill.paidPeriods || [];
  const skippedPeriods = bill.skippedPeriods || [];
  if (
    paidPeriods.includes(occurrence.dueKey) ||
    (bill.recurrence !== "weekly" &&
      paidPeriods.includes(occurrence.monthKey))
  ) {
    return "Paid";
  }
  if (
    skippedPeriods.includes(occurrence.dueKey) ||
    (bill.recurrence !== "weekly" &&
      skippedPeriods.includes(occurrence.monthKey))
  ) {
    return "Skipped";
  }
  if (occurrence.dayDifference < 0) return "Overdue";
  if (
    occurrence.dayDifference <=
    Number(bill.reminderDaysBefore ?? 3)
  ) {
    return "Due soon";
  }
  return "Upcoming";
}

function BillForm({ bill, saving, onCancel, onSave }) {
  const [form, setForm] = useState(() => {
    if (!bill) return emptyBill;
    const occurrence = getBillOccurrence(bill);
    return {
      title: bill.title,
      amount: String(bill.amount),
      category: bill.category,
      dueDate: bill.dueDate || occurrence.dueKey,
      recurrence: bill.recurrence || "monthly",
      reminderDaysBefore: String(bill.reminderDaysBefore ?? 3)
    };
  });
  const [error, setError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    const amount = Number(form.amount);

    if (!form.title.trim() || !form.category || !form.dueDate) {
      setError("Complete the name, category, and due date.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }

    onSave({
      ...(bill || {}),
      id: bill?.id || crypto.randomUUID(),
      title: form.title.trim(),
      amount,
      category: form.category,
      dueDate: form.dueDate,
      dueDay: Number(form.dueDate.slice(-2)),
      recurrence: form.recurrence,
      reminderDaysBefore: Number(form.reminderDaysBefore),
      paidPeriods: bill?.paidPeriods || [],
      skippedPeriods: bill?.skippedPeriods || [],
      payments: bill?.payments || []
    }, setError);
  };

  return (
    <div className="product-modal-overlay" onMouseDown={onCancel}>
      <section
        className="product-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bill-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="product-modal-heading">
          <div>
            <span className="product-eyebrow">RECURRING PAYMENT</span>
            <h2 id="bill-form-title">{bill ? "Edit bill" : "Add a bill"}</h2>
            <p>A reminder is not spending until you record or link a transaction.</p>
          </div>
          <button type="button" className="icon-button" onClick={onCancel} aria-label="Close">
            <X size={19} />
          </button>
        </div>

        <form className="product-form" onSubmit={handleSubmit}>
          <label htmlFor="bill-name">Bill name</label>
          <input
            id="bill-name"
            autoFocus
            placeholder="e.g. Rent"
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
          />

          <div className="product-form-grid">
            <div>
              <label htmlFor="bill-amount">Amount</label>
              <input
                id="bill-amount"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
              />
            </div>
            <div>
              <label htmlFor="bill-category">Category</label>
              <select
                id="bill-category"
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              >
                <option value="">Select category</option>
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </div>
          </div>

          <div className="product-form-grid">
            <div>
              <label htmlFor="bill-due-date">Next due date</label>
              <input
                id="bill-due-date"
                type="date"
                value={form.dueDate}
                onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
              />
            </div>
            <div>
              <label htmlFor="bill-recurrence">Repeats</label>
              <select
                id="bill-recurrence"
                value={form.recurrence}
                onChange={(event) => setForm({ ...form, recurrence: event.target.value })}
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="bill-reminder">Remind me</label>
            <select
              id="bill-reminder"
              value={form.reminderDaysBefore}
              onChange={(event) => setForm({ ...form, reminderDaysBefore: event.target.value })}
            >
              <option value="0">On the due date</option>
              <option value="1">1 day before</option>
              <option value="3">3 days before</option>
              <option value="7">7 days before</option>
            </select>
          </div>

          {error && <p className="product-form-error" role="alert">{error}</p>}

          <div className="product-modal-actions">
            <button type="button" className="button-secondary" onClick={onCancel}>Cancel</button>
            <button type="submit" className="button-primary" disabled={saving}>
              {saving ? "Saving..." : bill ? "Save changes" : "Add bill"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function BillPaymentForm({
  bill,
  transactions,
  linkedTransactionIds,
  saving,
  onCancel,
  onPay
}) {
  const [transactionId, setTransactionId] = useState("");
  const [error, setError] = useState("");
  const matchingTransactions = transactions.filter(
    (transaction) =>
      transaction.category === bill.category &&
      transaction.type.toLowerCase() === "expense" &&
      Number(transaction.amount) === Number(bill.amount) &&
      !linkedTransactionIds.includes(transaction.id)
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      await onPay(bill, transactionId || null);
    } catch (paymentError) {
      setError(paymentError.message);
    }
  };

  return (
    <div className="product-modal-overlay" onMouseDown={onCancel}>
      <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="bill-pay-title" onMouseDown={(event) => event.stopPropagation()}>
        <div className="product-modal-heading">
          <div>
            <span className="product-eyebrow">RECORD PAYMENT</span>
            <h2 id="bill-pay-title">Mark {bill.title} paid</h2>
            <p>{formatMoney(bill.amount)} · {bill.category}</p>
          </div>
          <button type="button" className="icon-button" onClick={onCancel} aria-label="Close"><X size={19} /></button>
        </div>
        <form className="product-form" onSubmit={handleSubmit}>
          <label htmlFor="bill-payment-transaction">How should this payment be recorded?</label>
          <select
            id="bill-payment-transaction"
            value={transactionId}
            onChange={(event) => setTransactionId(event.target.value)}
          >
            <option value="">Create a new expense transaction</option>
            {matchingTransactions.map((transaction) => (
              <option key={transaction.id} value={transaction.id}>
                Link existing: {transaction.title} · {formatMoney(transaction.amount)} · {transaction.date}
              </option>
            ))}
          </select>
          <p className="product-form-hint">
            Linking uses the existing transaction. Creating a new one records this bill as an expense once.
          </p>
          {error && <p className="product-form-error" role="alert">{error}</p>}
          <div className="product-modal-actions">
            <button type="button" className="button-secondary" onClick={onCancel}>Cancel</button>
            <button type="submit" className="button-primary" disabled={saving}>{saving ? "Recording..." : "Confirm paid"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Bills() {
  const [billState, setBillState] = useState(getInitialBills);
  const [transactions, setTransactions] = useState([]);
  const [modalBill, setModalBill] = useState(null);
  const [showBillForm, setShowBillForm] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(billState.error);
  const [view, setView] = useState("list");
  const [filter, setFilter] = useState("active");
  const [calendarDate, setCalendarDate] = useState(() => new Date());

  const bills = billState.bills;

  useEffect(() => {
    let active = true;
    const fetchTransactions = async () => {
      try {
        const response = await API.get("/transactions");
        if (!active) return;
        setTransactions(
          (response.data.transactions || []).map((item) => ({
            id: item._id,
            title: item.title,
            amount: Number(item.amount),
            category: item.category,
            type: item.type,
            date: new Date(item.date || Date.now()).toISOString().slice(0, 10)
          }))
        );
      } catch (requestError) {
        if (active) {
          setError(requestError.response?.data?.message || "Unable to load transactions for bill linking.");
        }
      }
    };

    fetchTransactions();
    return () => {
      active = false;
    };
  }, []);

  const updateBills = (updatedBills) => {
    try {
      saveBillPlans(updatedBills);
      setBillState({ bills: updatedBills, error: "" });
      setError("");
    } catch (writeError) {
      setError(writeError.message);
      throw writeError;
    }
  };

  const handleSaveBill = (updatedBill, setFormError) => {
    const updatedBills = modalBill
      ? bills.map((bill) => bill.id === modalBill.id ? updatedBill : bill)
      : [...bills, updatedBill];

    try {
      updateBills(updatedBills);
      setShowBillForm(false);
      setModalBill(null);
    } catch (writeError) {
      setFormError(writeError.message);
    }
  };

  const handlePayBill = async (bill, linkedTransactionId) => {
    if (saving) return;
    setSaving(true);
    setError("");

    try {
      let transactionId = linkedTransactionId;
      if (!transactionId) {
        const response = await API.post("/transactions", {
          title: bill.title,
          amount: Number(bill.amount),
          type: "Expense",
          category: bill.category,
          description: `Bill payment: ${bill.title}`,
          date: new Date().toISOString().slice(0, 10)
        });
        transactionId = response.data.transaction._id;
        const item = response.data.transaction;
        setTransactions((previous) => [{
          id: item._id,
          title: item.title,
          amount: Number(item.amount),
          category: item.category,
          type: item.type,
          date: new Date(item.date || Date.now()).toISOString().slice(0, 10)
        }, ...previous]);
      }

      const occurrence = getBillOccurrence(bill);
      const paidPeriods = bill.paidPeriods || [];
      const updatedBill = {
        ...bill,
        paidPeriods: [
          ...paidPeriods,
          occurrence.dueKey,
          ...(bill.recurrence !== "weekly" ? [occurrence.monthKey] : [])
        ],
        lastPaidDate: new Date().toISOString().slice(0, 10),
        lastPaidDueDate: occurrence.dueKey,
        payments: [
          ...(bill.payments || []),
          {
            dueDate: occurrence.dueKey,
            transactionId,
            paidOn: new Date().toISOString().slice(0, 10)
          }
        ]
      };
      updateBills(bills.map((item) => item.id === bill.id ? updatedBill : item));
      window.dispatchEvent(new Event("finora:alerts-refresh"));
      setShowPaymentForm(false);
      setModalBill(null);
    } catch (paymentError) {
      setError(paymentError.response?.data?.message || paymentError.message || "Unable to record this bill payment.");
      throw new Error(paymentError.response?.data?.message || paymentError.message || "Unable to record this bill payment.", {
        cause: paymentError
      });
    } finally {
      setSaving(false);
    }
  };

  const updateBill = (bill, changes) => {
    updateBills(bills.map((item) =>
      item.id === bill.id ? { ...item, ...changes } : item
    ));
  };

  const skipBill = (bill) => {
    const occurrence = getBillOccurrence(bill);
    if (!window.confirm(`Skip the ${formatDate(occurrence.dueKey)} ${bill.title} payment?`)) return;
    const skippedPeriods = bill.skippedPeriods || [];
    updateBill(bill, {
      skippedPeriods: [
        ...skippedPeriods,
        occurrence.dueKey,
        ...(bill.recurrence !== "weekly" ? [occurrence.monthKey] : [])
      ],
      lastSkippedDueDate: occurrence.dueKey
    });
  };

  const deleteBill = (bill) => {
    if (!window.confirm(`Cancel ${bill.title}? This won't delete recorded transactions.`)) return;
    updateBill(bill, { cancelled: true });
  };

  const visibleBills = useMemo(() => {
    return bills
      .filter((bill) => filter === "all" || (filter === "active" ? !bill.cancelled : bill.cancelled))
      .sort((first, second) =>
        getBillOccurrence(first).dueDate - getBillOccurrence(second).dueDate
      );
  }, [bills, filter]);
  const linkedTransactionIds = bills.flatMap((bill) =>
    (bill.payments || []).map((payment) => payment.transactionId)
  );

  const calendarGrid = useMemo(() => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const mondayOffset = (firstDay + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: mondayOffset + daysInMonth }, (_, index) =>
      index < mondayOffset ? null : index - mondayOffset + 1
    );
  }, [calendarDate]);

  const activeBills = bills.filter((bill) => !bill.cancelled && !bill.paused);
  const upcomingTotal = activeBills
    .filter((bill) => getBillOccurrence(bill).dayDifference >= 0)
    .reduce((sum, bill) => sum + Number(bill.amount), 0);

  return (
    <div className="product-page">
      <header className="product-page-heading">
        <div>
          <span className="product-eyebrow">EXPECTED PAYMENTS</span>
          <h1>Bills</h1>
          <p>Keep recurring payments visible. A reminder is not an expense until paid and recorded.</p>
        </div>
        <button type="button" className="button-primary" onClick={() => {
          setModalBill(null);
          setShowBillForm(true);
        }}>
          <Plus size={17} /> Add bill
        </button>
      </header>

      {error && <div className="product-error" role="alert">{error}</div>}

      <section className="product-summary-grid">
        <article className="product-summary-card">
          <span>Active bills</span><strong>{activeBills.length}</strong>
          <small>Recurring commitments</small>
        </article>
        <article className="product-summary-card">
          <span>Expected amount</span><strong>{formatMoney(upcomingTotal)}</strong>
          <small>Not included in actual spending</small>
        </article>
        <article className="product-summary-card">
          <span>Overdue</span>
          <strong className={activeBills.some((bill) => getBillStatus(bill, getBillOccurrence(bill)) === "Overdue") ? "tone-danger" : ""}>
            {activeBills.filter((bill) => getBillStatus(bill, getBillOccurrence(bill)) === "Overdue").length}
          </strong>
          <small>Needs your attention</small>
        </article>
      </section>

      <section className="product-panel">
        <div className="product-panel-heading bills-toolbar">
          <div>
            <h2>Your payment schedule</h2>
            <p>In-app alerts appear while Finora is open.</p>
          </div>
          <div className="product-toolbar">
            <select aria-label="Filter bills" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="active">Active bills</option>
              <option value="cancelled">Cancelled</option>
              <option value="all">All bills</option>
            </select>
            <div className="product-view-toggle" aria-label="Bill display">
              <button type="button" className={view === "list" ? "selected" : ""} onClick={() => setView("list")}>List</button>
              <button type="button" className={view === "calendar" ? "selected" : ""} onClick={() => setView("calendar")}>Calendar</button>
            </div>
          </div>
        </div>

        {visibleBills.length === 0 ? (
          <div className="product-empty">
            <CalendarDays size={30} />
            <h3>No bills to show</h3>
            <p>Add rent, utilities, subscriptions, or other recurring payments.</p>
            <button type="button" className="button-secondary" onClick={() => {
              setModalBill(null);
              setShowBillForm(true);
            }}>Add your first bill</button>
          </div>
        ) : view === "list" ? (
          <div className="bill-list">
            {visibleBills.map((bill) => {
              const occurrence = getBillOccurrence(bill);
              const status = getBillStatus(bill, occurrence);
              const nextDueDate =
                status === "Paid" || status === "Skipped"
                  ? advanceBillDueDate(occurrence.dueDate, bill.recurrence || "monthly")
                  : occurrence.dueDate;
              return (
                <article className="bill-row" key={bill.id}>
                  <div className={`bill-row-icon ${status === "Overdue" ? "danger" : status === "Due soon" ? "warning" : ""}`}>
                    {status === "Overdue" ? <CircleAlert size={20} /> : <Receipt size={20} />}
                  </div>
                  <div className="bill-row-main">
                    <strong>{bill.title}</strong>
                    <span>{bill.category} · {bill.recurrence || "monthly"}</span>
                  </div>
                  <div className="bill-row-due">
                    <small>{status === "Paid" || status === "Skipped" ? "Next due" : "Due date"}</small>
                    <strong>{formatDate(`${nextDueDate.getFullYear()}-${String(nextDueDate.getMonth() + 1).padStart(2, "0")}-${String(nextDueDate.getDate()).padStart(2, "0")}`)}</strong>
                  </div>
                  <div className="bill-row-amount">{formatMoney(bill.amount)}</div>
                  <span className={`product-status ${status.toLowerCase().replace(" ", "-")}`}>
                    {status}
                  </span>
                  <div className="product-row-actions">
                    {!bill.cancelled && !bill.paused && status !== "Paid" && status !== "Skipped" && (
                      <>
                        <button type="button" className="button-small button-primary" onClick={() => {
                          setModalBill(bill);
                          setShowPaymentForm(true);
                        }}>Mark paid</button>
                        <button type="button" className="icon-button" title="Skip this payment" onClick={() => skipBill(bill)}><SkipForward size={16} /></button>
                      </>
                    )}
                    {!bill.cancelled && (
                      <button type="button" className="icon-button" title={bill.paused ? "Resume bill" : "Pause bill"} onClick={() => updateBill(bill, { paused: !bill.paused })}>
                        {bill.paused ? <Play size={16} /> : <Pause size={16} />}
                      </button>
                    )}
                    <button type="button" className="icon-button" title="Edit bill" onClick={() => {
                      setModalBill(bill);
                      setShowBillForm(true);
                    }}><Pencil size={16} /></button>
                    {!bill.cancelled && (
                      <button type="button" className="icon-button danger-action" title="Cancel bill" onClick={() => deleteBill(bill)}><Trash2 size={16} /></button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="product-calendar">
            <div className="calendar-heading">
              <button type="button" className="icon-button" aria-label="Previous month" onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1))}><ChevronLeft size={18} /></button>
              <strong>{calendarDate.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</strong>
              <button type="button" className="icon-button" aria-label="Next month" onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1))}><ChevronRight size={18} /></button>
            </div>
            <div className="calendar-grid">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span className="calendar-day-label" key={day}>{day}</span>)}
              {calendarGrid.map((day, index) => {
                const billsOnDay = day
                  ? visibleBills.filter((bill) => {
                      const occurrence = getBillOccurrence(bill);
                      return occurrence.dueDate.getFullYear() === calendarDate.getFullYear() &&
                        occurrence.dueDate.getMonth() === calendarDate.getMonth() &&
                        occurrence.dueDate.getDate() === day;
                    })
                  : [];
                return (
                  <div className="calendar-cell" key={`${day || "blank"}-${index}`}>
                    {day && <span className="calendar-date">{day}</span>}
                    {billsOnDay.map((bill) => <span className="calendar-bill" key={bill.id} title={`${bill.title} · ${formatMoney(bill.amount)}`}>{bill.title}</span>)}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {showBillForm && (
        <BillForm
          bill={modalBill}
          saving={saving}
          onCancel={() => {
            setShowBillForm(false);
            setModalBill(null);
          }}
          onSave={handleSaveBill}
        />
      )}
      {showPaymentForm && modalBill && (
        <BillPaymentForm
          bill={modalBill}
          transactions={transactions}
          linkedTransactionIds={linkedTransactionIds}
          saving={saving}
          onCancel={() => {
            setShowPaymentForm(false);
            setModalBill(null);
          }}
          onPay={handlePayBill}
        />
      )}
    </div>
  );
}

export default Bills;
