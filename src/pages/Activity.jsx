import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Download,
  Search
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import API from "../api/axios";
import { getBillOccurrence, loadBillPlans } from "../utils/billPlans";
import {
  formatDate,
  formatMoney,
  readFinanceCollection
} from "../utils/financeStorage";
import "./ProductPages.css";

function getLocalEvents(collection) {
  try {
    return readFinanceCollection(collection);
  } catch (error) {
    console.error(`Unable to load ${collection} activity:`, error);
    return [];
  }
}

function getLocalBills() {
  try {
    return loadBillPlans();
  } catch (error) {
    console.error("Unable to load bills for activity:", error);
    return [];
  }
}

function Activity() {
  const [today] = useState(() => new Date());
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [localBills] = useState(getLocalBills);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [personFilter, setPersonFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");

  useEffect(() => {
    let active = true;
    Promise.all([API.get("/transactions"), API.get("/budgets")])
      .then(([transactionResponse, budgetResponse]) => {
        if (!active) return;
        setTransactions(transactionResponse.data.transactions || []);
        setBudgets(budgetResponse.data.budgets || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Unable to load activity.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const events = useMemo(() => {
    const result = transactions.map((item) => ({
      id: `transaction-${item._id}`,
      title: item.title,
      category: item.category,
      type: String(item.type).toLowerCase(),
      amount: Number(item.amount),
      date: new Date(item.date || today).toISOString().slice(0, 10),
      person: "You",
      status: "Recorded",
      description: item.description || "Transaction"
    }));

    budgets.forEach((budget) => {
      result.push({
        id: `budget-${budget._id}`,
        title: `${budget.category} budget set`,
        category: budget.category,
        type: "budget",
        amount: Number(budget.limit),
        date: new Date(budget.updatedAt || budget.createdAt || today).toISOString().slice(0, 10),
        person: "You",
        status: "Active",
        description: "Monthly spending limit · not a transaction"
      });
    });

    getLocalEvents("goals").forEach((goal) => {
      (goal.entries || []).forEach((entry) => {
        result.push({
          id: `goal-${goal.id}-${entry.id}`,
          title: `${entry.type === "withdrawal" ? "Goal withdrawal" : "Goal contribution"} · ${goal.name}`,
          category: goal.category,
          type: entry.type === "withdrawal" ? "goal withdrawal" : "goal contribution",
          amount: Number(entry.amount),
          date: entry.date,
          person: "You",
          status: entry.transactionId ? "Linked" : "Goal record",
          description: entry.transactionTitle || entry.note || "Savings goal activity"
        });
      });
    });

    getLocalEvents("groups").forEach((group) => {
      (group.contributions || []).forEach((contribution) => {
        const member = group.members.find((item) => item.id === contribution.memberId);
        result.push({
          id: `group-contribution-${group.id}-${contribution.id}`,
          title: `${group.name} contribution`,
          category: "Group plan",
          type: "group contribution",
          amount: Number(contribution.amount),
          date: contribution.date,
          person: member?.name || "Member",
          status: "Shared savings",
          description: "Not an expense"
        });
      });
      (group.expenses || []).forEach((expense) => {
        const member = group.members.find((item) => item.id === expense.paidBy);
        result.push({
          id: `group-expense-${group.id}-${expense.id}`,
          title: `${expense.title} · ${group.name}`,
          category: expense.category,
          type: "group expense",
          amount: Number(expense.amount),
          date: expense.date,
          person: member?.name || "Member",
          status: "Split",
          description: `Paid by ${member?.name || "member"}`
        });
      });
      (group.settlements || []).forEach((settlement) => {
        result.push({
          id: `group-settlement-${group.id}-${settlement.id}`,
          title: `${group.name} balance settled`,
          category: "Group plan",
          type: "settlement",
          amount: Number(settlement.amount),
          date: settlement.date,
          person: group.members.find((item) => item.id === settlement.fromId)?.name || "Member",
          status: "Recorded in app",
          description: "No payment was transferred"
        });
      });
    });

    localBills.forEach((bill) => {
      const occurrence = getBillOccurrence(bill);
      result.push({
        id: `bill-${bill.id}-${occurrence.dueKey}`,
        title: bill.title,
        category: bill.category,
        type: "bill reminder",
        amount: Number(bill.amount),
        date: occurrence.dueKey,
        person: "You",
        status: bill.cancelled ? "Cancelled" : bill.paused ? "Paused" : "Reminder",
        description: `Expected recurring payment · ${bill.recurrence || "monthly"}`
      });
    });

    return result.sort((first, second) => second.date.localeCompare(first.date));
  }, [transactions, budgets, localBills, today]);

  const categories = [...new Set(events.map((event) => event.category).filter(Boolean))].sort();
  const people = [...new Set(events.map((event) => event.person).filter(Boolean))].sort();
  const filteredEvents = events.filter((event) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [
      event.title,
      event.category,
      event.person,
      event.description
    ].some((value) => String(value).toLowerCase().includes(query));
    const matchesType = typeFilter === "all" || event.type === typeFilter;
    const matchesCategory = categoryFilter === "all" || event.category === categoryFilter;
    const matchesPerson = personFilter === "all" || event.person === personFilter;
    const matchesStatus = statusFilter === "all" || event.status === statusFilter;
    let matchesDate = true;
    if (dateFilter !== "all") {
      const eventDate = new Date(`${event.date}T00:00:00`);
      const now = new Date();
      const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (dateFilter === "30days") cutoff.setDate(cutoff.getDate() - 29);
      if (dateFilter === "year") cutoff.setMonth(0, 1);
      if (dateFilter === "month") cutoff.setDate(1);
      matchesDate = eventDate >= cutoff && eventDate <= now;
    }
    return matchesSearch && matchesType && matchesCategory && matchesPerson && matchesStatus && matchesDate;
  });

  const spendingByCategory = useMemo(() => {
    const totals = new Map();
    filteredEvents
      .filter((event) => event.type === "expense")
      .forEach((event) => totals.set(event.category, (totals.get(event.category) || 0) + event.amount));
    return [...totals.entries()]
      .map(([category, spending]) => ({ category, spending }))
      .sort((first, second) => second.spending - first.spending)
      .slice(0, 6);
  }, [filteredEvents]);

  const exportActivity = () => {
    const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const rows = [
      ["Date", "Activity", "Type", "Category", "Amount", "Person", "Status"],
      ...filteredEvents.map((event) => [
        event.date, event.title, event.type, event.category,
        event.amount, event.person, event.status
      ])
    ];
    const blob = new Blob([rows.map((row) => row.map(quote).join(",")).join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `finora-activity-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="product-page">
      <header className="product-page-heading">
        <div><span className="product-eyebrow">YOUR FINANCIAL STORY</span><h1>Activity</h1><p>Actual transactions and separate records for bills, goals, and group plans.</p></div>
        <button type="button" className="button-secondary" onClick={exportActivity} disabled={!filteredEvents.length}><Download size={16} /> Export CSV</button>
      </header>

      {error && <div className="product-error" role="alert">{error}</div>}

      <section className="activity-report-grid">
        <article className="product-panel activity-chart-panel">
          <div className="product-panel-heading"><div><h2>Spending by category</h2><p>Actual expense transactions only</p></div></div>
          {spendingByCategory.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={spendingByCategory} layout="vertical" margin={{ left: 12, right: 12 }}>
                <CartesianGrid stroke="#EEE9DE" horizontal={false} />
                <XAxis type="number" tickFormatter={(value) => formatMoney(value)} />
                <YAxis type="category" dataKey="category" width={90} />
                <Tooltip formatter={(value) => formatMoney(value)} />
                <Bar dataKey="spending" fill="#2E7D5B" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="product-empty-copy">Add expense transactions to see spending reports.</p>}
        </article>
        <aside className="product-panel activity-report-note">
          <span className="report-icon"><CalendarDays size={20} /></span>
          <h2>Reports that keep things clear</h2>
          <p>Budgets are limits. Bill reminders are expected payments. Goal and group contributions are savings records. Only recorded transactions appear in actual spending.</p>
          <div className="report-legend">
            <span><i className="legend-dot expense-dot" />Actual expenses</span>
            <span><i className="legend-dot budget-dot" />Budget events</span>
            <span><i className="legend-dot goal-dot" />Savings activity</span>
          </div>
        </aside>
      </section>

      <section className="product-panel activity-panel">
        <div className="product-panel-heading activity-panel-heading">
          <div><h2>All activity</h2><p>{loading ? "Loading your activity..." : `${filteredEvents.length} records`}</p></div>
        </div>
        <div className="activity-filters">
          <label className="activity-search"><Search size={16} /><input placeholder="Search title, category, person..." value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          <select aria-label="Filter by date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)}>
            <option value="all">Any date</option><option value="month">This month</option><option value="30days">Last 30 days</option><option value="year">This year</option>
          </select>
          <select aria-label="Filter by type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="all">All types</option>
            {[...new Set(events.map((event) => event.type))].sort().map((type) => <option key={type}>{type}</option>)}
          </select>
          <select aria-label="Filter by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
            <option value="all">All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}
          </select>
          <select aria-label="Filter by person" value={personFilter} onChange={(event) => setPersonFilter(event.target.value)}>
            <option value="all">Everyone</option>{people.map((person) => <option key={person}>{person}</option>)}
          </select>
          <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">All statuses</option>{[...new Set(events.map((event) => event.status))].sort().map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>

        {loading ? <div className="product-empty"><p>Loading activity…</p></div> : filteredEvents.length === 0 ? (
          <div className="product-empty"><CalendarDays size={30} /><h3>No matching activity</h3><p>Try changing a filter, or record your first transaction.</p></div>
        ) : (
          <div className="activity-list">
            {filteredEvents.map((event) => {
              const isExpense = event.type === "expense";
              return <article className="activity-row" key={event.id}>
                <span className={`activity-event-icon ${isExpense ? "expense" : event.type.includes("contribution") ? "contribution" : ""}`}>
                  {isExpense ? <ArrowUpRight size={17} /> : <ArrowDownLeft size={17} />}
                </span>
                <div className="activity-event-main">
                  <strong>{event.title}</strong>
                  <span>{event.category} · {event.person} · {event.description}</span>
                </div>
                <span className="activity-event-type">{event.type}</span>
                <span className="activity-event-date">{formatDate(event.date)}</span>
                <strong className={`activity-event-amount ${isExpense ? "tone-danger" : ""}`}>
                  {event.type === "expense" ? "−" : ""}{formatMoney(event.amount)}
                </strong>
                <span className="product-chip">{event.status}</span>
              </article>;
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default Activity;
