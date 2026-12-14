import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X
} from "lucide-react";
import API from "../api/axios";
import {
  formatDate,
  formatMoney
} from "../utils/financeStorage";
import {
  loadFinanceCollection,
  saveFinanceCollection
} from "../api/financeCollections";
import "./ProductPages.css";

const categories = ["Travel", "Emergency fund", "Home", "Education", "Purchase", "Other"];
const emptyGoal = {
  name: "",
  category: "",
  target: "",
  targetDate: "",
  startingBalance: "",
  contributionPlan: "",
  image: "",
  notes: ""
};

function GoalForm({ goal, onClose, onSave }) {
  const [form, setForm] = useState(() => goal ? {
    ...emptyGoal,
    ...goal,
    target: String(goal.target),
    startingBalance: "0"
  } : emptyGoal);
  const [error, setError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    const target = Number(form.target);
    const startingBalance = Number(form.startingBalance || 0);

    if (!form.name.trim() || !form.category) {
      setError("Enter a goal name and choose a category.");
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setError("Enter a target greater than zero.");
      return;
    }
    if (!Number.isFinite(startingBalance) || startingBalance < 0 || startingBalance > target) {
      setError("Starting balance must be between zero and the target.");
      return;
    }

    onSave({
      ...(goal || {}),
      id: goal?.id || crypto.randomUUID(),
      name: form.name.trim(),
      category: form.category,
      target,
      targetDate: form.targetDate,
      contributionPlan: form.contributionPlan,
      image: form.image.trim(),
      notes: form.notes.trim(),
      entries: goal?.entries || [
        ...(startingBalance > 0
          ? [{ id: crypto.randomUUID(), type: "contribution", amount: startingBalance, date: new Date().toISOString().slice(0, 10), note: "Starting balance" }]
          : [])
      ]
    }, setError);
  };

  return (
    <div className="product-modal-overlay" onMouseDown={onClose}>
      <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="goal-form-heading" onMouseDown={(event) => event.stopPropagation()}>
        <div className="product-modal-heading">
          <div>
            <span className="product-eyebrow">PERSONAL SAVINGS</span>
            <h2 id="goal-form-heading">{goal ? "Edit goal" : "Create a goal"}</h2>
            <p>Goal contributions are savings records, not expenses.</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button>
        </div>
        <form className="product-form" onSubmit={handleSubmit}>
          <label htmlFor="goal-name">Goal name</label>
          <input id="goal-name" autoFocus placeholder="e.g. Japan trip" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />

          <div className="product-form-grid">
            <div>
              <label htmlFor="goal-category">Category</label>
              <select id="goal-category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                <option value="">Select category</option>
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="goal-target">Target amount</label>
              <input id="goal-target" type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" value={form.target} onChange={(event) => setForm({ ...form, target: event.target.value })} />
            </div>
          </div>

          {!goal && (
            <label htmlFor="goal-starting">Already saved (optional)
              <input id="goal-starting" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" value={form.startingBalance} onChange={(event) => setForm({ ...form, startingBalance: event.target.value })} />
            </label>
          )}

          <div className="product-form-grid">
            <div>
              <label htmlFor="goal-date">Target date (optional)</label>
              <input id="goal-date" type="date" value={form.targetDate} onChange={(event) => setForm({ ...form, targetDate: event.target.value })} />
            </div>
            <div>
              <label htmlFor="goal-plan">Contribution plan (optional)</label>
              <input id="goal-plan" type="number" min="0" step="0.01" inputMode="decimal" placeholder="Monthly amount" value={form.contributionPlan} onChange={(event) => setForm({ ...form, contributionPlan: event.target.value })} />
            </div>
          </div>

          <label htmlFor="goal-image">Image URL (optional)</label>
          <input id="goal-image" type="url" placeholder="https://example.com/image.jpg" value={form.image} onChange={(event) => setForm({ ...form, image: event.target.value })} />
          <label htmlFor="goal-notes">Notes (optional)</label>
          <textarea id="goal-notes" rows="3" placeholder="What are you saving for?" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />

          {error && <p className="product-form-error" role="alert">{error}</p>}
          <div className="product-modal-actions">
            <button type="button" className="button-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="button-primary">{goal ? "Save changes" : "Create goal"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function GoalEntryForm({ goal, transactions, linkedTransactionIds, onClose, onSave }) {
  const [type, setType] = useState("contribution");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [error, setError] = useState("");
  const linkedIncome = transactions.filter(
    (transaction) =>
      transaction.type.toLowerCase() === "income" &&
      !linkedTransactionIds.includes(transaction.id)
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    const linkedTransaction = linkedIncome.find((item) => item.id === transactionId);
    if (linkedTransaction && Number(linkedTransaction.amount) !== value) {
      setError("Linked contribution amount must match the selected transaction.");
      return;
    }
    onSave({
      id: crypto.randomUUID(),
      type,
      amount: value,
      note: note.trim(),
      date: new Date().toISOString().slice(0, 10),
      transactionId: linkedTransaction?.id || null,
      transactionTitle: linkedTransaction?.title || null
    }, setError);
  };

  return (
    <div className="product-modal-overlay" onMouseDown={onClose}>
      <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="goal-entry-heading" onMouseDown={(event) => event.stopPropagation()}>
        <div className="product-modal-heading">
          <div>
            <span className="product-eyebrow">{goal.name}</span>
            <h2 id="goal-entry-heading">{type === "contribution" ? "Add contribution" : "Record withdrawal"}</h2>
            <p>This changes goal progress only; it does not create an expense.</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button>
        </div>
        <form className="product-form" onSubmit={handleSubmit}>
          <label htmlFor="goal-entry-type">Action</label>
          <select id="goal-entry-type" value={type} onChange={(event) => setType(event.target.value)}>
            <option value="contribution">Add contribution</option>
            <option value="withdrawal">Withdraw from goal</option>
          </select>
          <label htmlFor="goal-entry-amount">Amount</label>
          <input id="goal-entry-amount" type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} />
          <label htmlFor="goal-entry-note">Note (optional)</label>
          <input id="goal-entry-note" placeholder="e.g. Monthly savings" value={note} onChange={(event) => setNote(event.target.value)} />
          {type === "contribution" && (
            <>
              <label htmlFor="goal-linked-transaction">Link existing income transaction (optional)</label>
              <select id="goal-linked-transaction" value={transactionId} onChange={(event) => setTransactionId(event.target.value)}>
                <option value="">No linked transaction</option>
                {linkedIncome.map((transaction) => <option key={transaction.id} value={transaction.id}>{transaction.title} · {formatMoney(transaction.amount)} · {transaction.date}</option>)}
              </select>
              <p className="product-form-hint">Linking reuses that income record. It will not be added to expenses again.</p>
            </>
          )}
          {error && <p className="product-form-error" role="alert">{error}</p>}
          <div className="product-modal-actions">
            <button type="button" className="button-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="button-primary">Save entry</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function getGoalSaved(goal) {
  return (goal.entries || []).reduce(
    (total, entry) =>
      total + (entry.type === "withdrawal" ? -Number(entry.amount) : Number(entry.amount)),
    0
  );
}

function Goals() {
  const [goalState, setGoalState] = useState({ goals: [], error: "" });
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalGoal, setModalGoal] = useState(null);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [entryGoal, setEntryGoal] = useState(null);
  const [today] = useState(() => new Date());
  const [error, setError] = useState("");
  const goals = goalState.goals;

  useEffect(() => {
    let active = true;

    loadFinanceCollection("goals")
      .then((loadedGoals) => {
        if (active) setGoalState({ goals: loadedGoals, error: "" });
      })
      .catch((loadError) => {
        if (active) {
          setError(
            loadError.response?.data?.message ||
            loadError.message ||
            "Unable to load goals."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    API.get("/transactions")
      .then((response) => {
        if (!active) return;
        setTransactions((response.data.transactions || []).map((item) => ({
          id: item._id,
          title: item.title,
          amount: Number(item.amount),
          type: item.type,
          date: new Date(item.date || Date.now()).toISOString().slice(0, 10)
        })));
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Unable to load transactions for linking.");
      });

    return () => {
      active = false;
    };
  }, []);

  const saveGoals = async (updatedGoals) => {
    const savedGoals = await saveFinanceCollection("goals", updatedGoals);
    setGoalState({ goals: savedGoals, error: "" });
    setError("");
  };

  const saveGoal = async (goal, setFormError) => {
    try {
      const updatedGoals = modalGoal
        ? goals.map((item) => item.id === modalGoal.id ? goal : item)
        : [...goals, goal];
      await saveGoals(updatedGoals);
      setShowGoalForm(false);
      setModalGoal(null);
    } catch (writeError) {
      setFormError(
        writeError.response?.data?.message ||
        writeError.message ||
        "Unable to save this goal."
      );
    }
  };

  const addEntry = async (goal, entry, setFormError) => {
    const saved = getGoalSaved(goal);
    if (entry.type === "withdrawal" && entry.amount > saved) {
      setFormError("Withdrawal cannot be greater than the amount saved.");
      return;
    }

    try {
      await saveGoals(goals.map((item) =>
        item.id === goal.id
          ? { ...item, entries: [...(item.entries || []), entry] }
          : item
      ));
      setEntryGoal(null);
    } catch (writeError) {
      setFormError(
        writeError.response?.data?.message ||
        writeError.message ||
        "Unable to save this entry."
      );
    }
  };

  const deleteGoal = async (goal) => {
    if (!window.confirm(`Delete the ${goal.name} goal and its history?`)) return;
    try {
      await saveGoals(goals.filter((item) => item.id !== goal.id));
    } catch (saveError) {
      setError(
        saveError.response?.data?.message ||
        saveError.message ||
        "Unable to delete this goal."
      );
    }
  };

  const goalStats = useMemo(() => goals.reduce((stats, goal) => {
    const saved = getGoalSaved(goal);
    return {
      totalSaved: stats.totalSaved + saved,
      totalTarget: stats.totalTarget + Number(goal.target),
      complete: stats.complete + (saved >= goal.target ? 1 : 0)
    };
  }, { totalSaved: 0, totalTarget: 0, complete: 0 }), [goals]);
  const linkedTransactionIds = goals.flatMap((goal) =>
    (goal.entries || [])
      .map((entry) => entry.transactionId)
      .filter(Boolean)
  );

  return (
    <div className="product-page">
      <header className="product-page-heading">
        <div>
          <span className="product-eyebrow">SAVE WITH PURPOSE</span>
          <h1>Goals</h1>
          <p>Give your plans a target, track contributions, and celebrate progress.</p>
        </div>
        <button type="button" className="button-primary" onClick={() => {
          setModalGoal(null);
          setShowGoalForm(true);
        }} disabled={loading}><Plus size={17} /> New goal</button>
      </header>

      {error && <div className="product-error" role="alert">{error}</div>}

      <section className="product-summary-grid">
        <article className="product-summary-card"><span>Saved toward goals</span><strong>{formatMoney(goalStats.totalSaved)}</strong><small>Goal records, not expense totals</small></article>
        <article className="product-summary-card"><span>Combined targets</span><strong>{formatMoney(goalStats.totalTarget)}</strong><small>Across {goals.length} goals</small></article>
        <article className="product-summary-card"><span>Goals reached</span><strong>{goalStats.complete}</strong><small>Keep building momentum</small></article>
      </section>

      {loading ? (
        <section className="product-panel product-empty"><p>Loading goals…</p></section>
      ) : goals.length === 0 ? (
        <section className="product-panel product-empty">
          <Target size={34} />
          <h2>Your next milestone starts here</h2>
          <p>Create a travel, emergency, education, or purchase goal. Contributions stay separate from expenses.</p>
          <button type="button" className="button-primary" onClick={() => setShowGoalForm(true)}><Plus size={16} /> Create a goal</button>
        </section>
      ) : (
        <section className="goal-grid">
          {goals.map((goal) => {
            const saved = getGoalSaved(goal);
            const remaining = Math.max(Number(goal.target) - saved, 0);
            const percentage = goal.target > 0 ? Math.min((saved / goal.target) * 100, 100) : 0;
            const entries = [...(goal.entries || [])].sort((a, b) => b.date.localeCompare(a.date));
            const contributionEntries = entries.filter((entry) => entry.type === "contribution");
            let estimate = "";
            if (remaining > 0 && contributionEntries.length > 0) {
              const firstDate = new Date(`${contributionEntries[contributionEntries.length - 1].date}T00:00:00`);
              const elapsedWeeks = Math.max((today.getTime() - firstDate.getTime()) / 604800000, 1);
              const weeklyPace = contributionEntries.reduce((sum, entry) => sum + Number(entry.amount), 0) / elapsedWeeks;
              if (weeklyPace > 0) {
                const estimateDate = new Date(today.getTime() + (remaining / weeklyPace) * 604800000);
                estimate = estimateDate.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
              }
            }

            return (
              <article className="goal-card" key={goal.id}>
                {goal.image && <img className="goal-image" src={goal.image} alt="" loading="lazy" />}
                <div className="goal-card-top">
                  <div className="goal-icon"><Target size={20} /></div>
                  <span className="product-chip">{goal.category}</span>
                  <div className="product-row-actions">
                    <button type="button" className="icon-button" aria-label={`Edit ${goal.name}`} onClick={() => {
                      setModalGoal(goal);
                      setShowGoalForm(true);
                    }}><Pencil size={15} /></button>
                    <button type="button" className="icon-button danger-action" aria-label={`Delete ${goal.name}`} onClick={() => deleteGoal(goal)}><Trash2 size={15} /></button>
                  </div>
                </div>
                <h2>{goal.name}</h2>
                {goal.notes && <p className="goal-notes">{goal.notes}</p>}
                <div className="goal-progress-copy">
                  <strong>{formatMoney(saved)} of {formatMoney(goal.target)} saved</strong>
                  <span>{Math.round(percentage)}%</span>
                </div>
                <div className="goal-progress-track" role="progressbar" aria-label={`${goal.name} progress`} aria-valuenow={Math.round(percentage)} aria-valuemin="0" aria-valuemax="100">
                  <span style={{ width: `${percentage}%` }} />
                </div>
                <div className="goal-meta">
                  <span>{remaining ? `${formatMoney(remaining)} to go` : "Goal reached"}</span>
                  {goal.targetDate && <span><CalendarDays size={13} /> {formatDate(goal.targetDate)}</span>}
                </div>
                {estimate && <p className="goal-estimate"><Sparkles size={14} /> At this pace: around {estimate}</p>}
                {goal.contributionPlan && <p className="goal-plan">Planned contribution: {formatMoney(goal.contributionPlan)} / month</p>}
                <button type="button" className="button-primary goal-contribute-button" onClick={() => setEntryGoal(goal)}><Plus size={16} /> Add contribution</button>

                <details className="goal-history">
                  <summary>History <span>{entries.length} entries</span></summary>
                  {entries.length ? entries.map((entry) => (
                    <div className="goal-history-row" key={entry.id}>
                      {entry.type === "withdrawal" ? <ArrowUpRight size={16} /> : <ArrowDownLeft size={16} />}
                      <span>
                        <strong>{entry.type === "withdrawal" ? "Withdrawal" : "Contribution"}</strong>
                        <small>{entry.transactionTitle ? `Linked · ${entry.transactionTitle}` : entry.note || formatDate(entry.date)}</small>
                      </span>
                      <b className={entry.type === "withdrawal" ? "tone-danger" : "tone-positive"}>
                        {entry.type === "withdrawal" ? "−" : "+"}{formatMoney(entry.amount)}
                      </b>
                    </div>
                  )) : <p className="product-form-hint">No contributions yet.</p>}
                </details>
              </article>
            );
          })}
        </section>
      )}

      {showGoalForm && <GoalForm goal={modalGoal} onClose={() => {
        setShowGoalForm(false);
        setModalGoal(null);
      }} onSave={saveGoal} />}
      {entryGoal && <GoalEntryForm goal={entryGoal} transactions={transactions} linkedTransactionIds={linkedTransactionIds} onClose={() => setEntryGoal(null)} onSave={(entry, setFormError) => addEntry(entryGoal, entry, setFormError)} />}
    </div>
  );
}

export default Goals;
