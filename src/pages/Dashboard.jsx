
import { useEffect, useMemo, useState } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  CalendarDays,
  Users,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell
} from "recharts";

import { motion } from "framer-motion";
import { Link } from "react-router-dom";

import API from "../api/axios";
import {
  formatDate,
  formatMoney
} from "../utils/financeStorage";
import { getBillOccurrence, loadBillPlans } from "../utils/billPlans";
import { loadFinanceCollection } from "../api/financeCollections";
import { loadSharedGroups } from "../api/groups";
import "./Dashboard.css";

const COLORS = [
  "#8065E8",
  "#36B8A0",
  "#F5A44C",
  "#EA6B87",
  "#5595E8",
  "#A78BFA",
  "#E8B85B"
];

function normalizeTransaction(item) {
  return {
    id: item._id,
    title: item.title,
    category: item.category,
    type: item.type.toLowerCase(),
    amount: Number(item.amount),
    date: new Date(item.date || Date.now())
      .toISOString()
      .slice(0, 10)
  };
}

function getLocalDashboardData() {
  try {
    return {
      bills: loadBillPlans(),
      error: ""
    };
  } catch (error) {
    console.error("Unable to load overview planning data:", error);
    return { bills: [], error: error.message };
  }
}

function getGoalSaved(goal) {
  return (goal.entries || []).reduce(
    (total, entry) =>
      total + (entry.type === "withdrawal" ? -Number(entry.amount) : Number(entry.amount)),
    0
  );
}

function Dashboard() {
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [goals, setGoals] = useState([]);
  const [groups, setGroups] = useState([]);
  const [period, setPeriod] = useState("month");
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [localData] = useState(getLocalDashboardData);

  // Fetch transactions from MongoDB
  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        setApiError("");

        const response = await API.get("/transactions");

        const data = response.data.transactions || [];

        setTransactions(data.map(normalizeTransaction));
      } catch (error) {
        setApiError(
          error.response?.data?.message ||
          "Unable to load dashboard data. Please login again."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, []);

  useEffect(() => {
    let active = true;
    API.get("/budgets")
      .then((response) => {
        if (!active) return;
        setBudgets((response.data.budgets || []).map((item) => ({
          id: item._id,
          category: item.category,
          limit: Number(item.limit)
        })));
      })
      .catch((error) => {
        if (active) {
          setApiError(error.response?.data?.message || "Unable to load budget summary.");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([
      loadFinanceCollection("goals"),
      loadSharedGroups()
    ])
      .then(([loadedGoals, loadedGroups]) => {
        if (!active) return;
        setGoals(loadedGoals);
        setGroups(loadedGroups);
      })
      .catch((error) => {
        if (active) {
          setApiError(
            error.response?.data?.message ||
            "Unable to load goals and groups."
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const periodTransactions = useMemo(() => {
    if (period === "all") return transactions;
    if (period === "month") {
      return transactions.filter((item) => item.date.startsWith(selectedMonth));
    }

    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);

    if (period === "day") {
      cutoff.setDate(cutoff.getDate());
    } else if (period === "week") {
      cutoff.setDate(cutoff.getDate() - 6);
    } else if (period === "month") {
      cutoff.setMonth(cutoff.getMonth(), 1);
    } else if (period === "year") {
      cutoff.setMonth(0, 1);
    }

    return transactions.filter((item) => {
      const date = new Date(`${item.date}T00:00:00`);
      return !Number.isNaN(date.getTime()) && date >= cutoff;
    });
  }, [period, selectedMonth, transactions]);

  // Calculate income
  const totalIncome = useMemo(() => {
    return periodTransactions
      .filter((item) => item.type === "income")
      .reduce((sum, item) => sum + item.amount, 0);
  }, [periodTransactions]);

  // Calculate expenses
  const totalExpense = useMemo(() => {
    return periodTransactions
      .filter((item) => item.type === "expense")
      .reduce((sum, item) => sum + item.amount, 0);
  }, [periodTransactions]);

  // Calculate balance
  const totalBalance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0
    ? (totalBalance / totalIncome) * 100
    : 0;

  const formatCurrency = formatMoney;

  // Monthly income and expenses
  const monthlyData = useMemo(() => {
    const months = {};

    periodTransactions.forEach((item) => {
      const date = new Date(item.date + "T00:00:00");

      if (Number.isNaN(date.getTime())) return;

      const month = date.toLocaleString("en-US", {
        month: "short"
      });

      const year = date.getFullYear();
      const key = `${month} ${year}`;

      if (!months[key]) {
        months[key] = {
          month: key,
          income: 0,
          expense: 0,
          sortDate: new Date(
            year,
            date.getMonth(),
            1
          ).getTime()
        };
      }

      if (item.type === "income") {
        months[key].income += item.amount;
      } else {
        months[key].expense += item.amount;
      }
    });

    return Object.values(months)
      .sort((a, b) => a.sortDate - b.sortDate)
      .map((item) => ({
        month: item.month,
        income: item.income,
        expense: item.expense
      }));
  }, [periodTransactions]);

  // Spending by category
  const categoryData = useMemo(() => {
    const categories = {};

    periodTransactions
      .filter((item) => item.type === "expense")
      .forEach((item) => {
        categories[item.category] =
          (categories[item.category] || 0) + item.amount;
      });

    return Object.entries(categories).map(([name, value]) => ({
      name,
      value
    }));
  }, [periodTransactions]);

  // Recent transactions
  const recentTransactions = useMemo(() => {
    return [...periodTransactions]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [periodTransactions]);

  const monthTransactions = transactions.filter((item) =>
    item.date.startsWith(selectedMonth)
  );
  const budgetRows = budgets.map((budget) => ({
    ...budget,
    spent: monthTransactions
      .filter((item) =>
        item.type === "expense" && item.category === budget.category
      )
      .reduce((sum, item) => sum + item.amount, 0)
  }));
  const budgetTotal = budgetRows.reduce((sum, budget) => sum + budget.limit, 0);
  const budgetSpent = budgetRows.reduce((sum, budget) => sum + budget.spent, 0);
  const upcomingBills = localData.bills
    .filter((bill) => !bill.cancelled && !bill.paused)
    .map((bill) => ({ ...bill, occurrence: getBillOccurrence(bill) }))
    .filter(({ occurrence }) => occurrence.dayDifference <= 7)
    .sort((first, second) => first.occurrence.dueDate - second.occurrence.dueDate)
    .slice(0, 3);
  const goalRows = goals.slice(0, 3).map((goal) => ({
    ...goal,
    saved: getGoalSaved(goal)
  }));
  const groupTotal = groups.reduce(
    (total, group) => total + (group.contributions || []).reduce(
      (sum, entry) => sum + Number(entry.amount),
      0
    ),
    0
  );
  const upcomingBillAmount = upcomingBills.reduce((sum, bill) => sum + Number(bill.amount), 0);

  const cards = [
    {
      title: "Total Balance",
      amount: totalBalance,
      icon: Wallet,
      color: "purple",
      description: "Income minus expenses"
    },
    {
      title: "Total Income",
      amount: totalIncome,
      icon: TrendingUp,
      color: "green",
      description: "All recorded income"
    },
    {
      title: "Total Expenses",
      amount: totalExpense,
      icon: TrendingDown,
      color: "red",
      description: "All recorded expenses"
    },
    {
      title: "Savings Rate",
      amount: `${savingsRate.toFixed(1)}%`,
      icon: PiggyBank,
      color: "orange",
      description: "Income kept after expenses"
    }
  ];

  return (
    <div className="dashboard-page">

      {/* HEADING */}
      <div className="dashboard-heading">
        <div>
          <h1>Overview</h1>
          <p>Your recorded activity, commitments, and goals in one place.</p>
        </div>

        <div className="dashboard-period-controls">
          {period === "month" && (
            <label className="dashboard-month-picker">
              <span>Month</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
                aria-label="Choose overview month"
              />
            </label>
          )}
          <select
            className="dashboard-period"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            aria-label="Dashboard period"
          >
            <option value="day">Today</option>
            <option value="week">This week</option>
            <option value="month">Monthly</option>
            <option value="year">This year</option>
            <option value="all">All time</option>
          </select>
        </div>
      </div>

      {apiError && (
        <p style={{ color: "red", marginBottom: "15px" }}>
          {apiError}
        </p>
      )}

      {loading && (
        <p className="dashboard-empty">
          Loading your financial data...
        </p>
      )}

      {/* SUMMARY CARDS */}
      <div className="dashboard-cards">
        {cards.map((card, index) => {
          const Icon = card.icon;

          return (
            <motion.div
              className="dashboard-card"
              key={card.title}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <div className={`dashboard-card-icon ${card.color}`}>
                <Icon size={22} />
              </div>

              <p>{card.title}</p>

              <h2>
                {card.title === "Savings Rate"
                  ? card.amount
                  : formatCurrency(card.amount)}
              </h2>

              <span>{card.description}</span>
            </motion.div>
          );
        })}
      </div>

      <section className="overview-planning-grid" aria-label="Plans and reminders">
        <article className="overview-planning-card">
          <div className="overview-planning-heading">
            <div><span className="overview-planning-icon budget"><Wallet size={17} /></span><h2>Budgets</h2></div>
            <Link to="/budgets">View</Link>
          </div>
          {budgets.length ? (
            <>
              <div className="overview-budget-total"><strong>{formatCurrency(budgetSpent)}</strong><span>of {formatCurrency(budgetTotal)} spent</span></div>
              <div className="overview-progress"><span style={{ width: `${budgetTotal ? Math.min((budgetSpent / budgetTotal) * 100, 100) : 0}%` }} /></div>
              <div className="overview-small-list">
                {budgetRows.slice(0, 3).map((budget) => (
                  <div key={budget.id}><span>{budget.category}</span><strong>{formatCurrency(budget.spent)} / {formatCurrency(budget.limit)}</strong></div>
                ))}
              </div>
            </>
          ) : <p className="overview-empty-copy">No budgets yet. Create a spending limit to plan your month.</p>}
        </article>

        <article className="overview-planning-card">
          <div className="overview-planning-heading">
            <div><span className="overview-planning-icon bill"><CalendarDays size={17} /></span><h2>Upcoming bills</h2></div>
            <Link to="/bills">View</Link>
          </div>
          <p className="overview-summary-amount">{formatCurrency(upcomingBillAmount)} <small>expected · not recorded spending</small></p>
          {upcomingBills.length ? (
            <div className="overview-small-list">
              {upcomingBills.map((bill) => (
                <div key={bill.id}><span>{bill.title} <small>{bill.occurrence.dayDifference < 0 ? `${Math.abs(bill.occurrence.dayDifference)}d overdue` : bill.occurrence.dayDifference === 0 ? "Due today" : `In ${bill.occurrence.dayDifference}d`}</small></span><strong>{formatDate(bill.occurrence.dueKey)}</strong></div>
              ))}
            </div>
          ) : <p className="overview-empty-copy">No upcoming bills. Add a reminder for rent or another recurring payment.</p>}
        </article>

        <article className="overview-planning-card">
          <div className="overview-planning-heading">
            <div><span className="overview-planning-icon goal"><PiggyBank size={17} /></span><h2>Goals</h2></div>
            <Link to="/goals">View</Link>
          </div>
          {goalRows.length ? (
            <div className="overview-small-list overview-goal-list">
              {goalRows.map((goal) => {
                const progress = goal.target ? Math.min(goal.saved / Number(goal.target) * 100, 100) : 0;
                return <div key={goal.id} className="overview-goal-row"><span>{goal.name}<small>{formatCurrency(goal.saved)} of {formatCurrency(goal.target)}</small><i><b style={{ width: `${progress}%` }} /></i></span><strong>{Math.round(progress)}%</strong></div>;
              })}
            </div>
          ) : <p className="overview-empty-copy">No savings goals yet. Create a goal to keep progress visible.</p>}
        </article>

        <article className="overview-planning-card">
          <div className="overview-planning-heading">
            <div><span className="overview-planning-icon group"><Users size={17} /></span><h2>Group plans</h2></div>
            <Link to="/groups">View</Link>
          </div>
          <p className="overview-summary-amount">{formatCurrency(groupTotal)} <small>contributed across {groups.length} groups</small></p>
          {groups.length ? (
            <div className="overview-small-list">
              {groups.slice(0, 2).map((group) => {
                const contributed = (group.contributions || []).reduce((sum, entry) => sum + Number(entry.amount), 0);
                return <div key={group.id}><span>{group.name}</span><strong>{formatCurrency(contributed)} / {formatCurrency(group.target)}</strong></div>;
              })}
            </div>
          ) : <p className="overview-empty-copy">No group plans yet. Start a trip fund and track shared costs.</p>}
        </article>
      </section>
      {localData.error && <p className="overview-data-warning" role="status">{localData.error}</p>}

      {/* CHARTS */}
      <div className="dashboard-chart-grid">

        {/* INCOME VS EXPENSE */}
        <div className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Income vs Expenses</h3>
              <p>Monthly financial overview</p>
            </div>
          </div>

          {monthlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={monthlyData}>

                <defs>
                  <linearGradient
                    id="dashboardIncome"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor="#36B8A0"
                      stopOpacity={0.3}
                    />
                    <stop
                      offset="95%"
                      stopColor="#36B8A0"
                      stopOpacity={0}
                    />
                  </linearGradient>

                  <linearGradient
                    id="dashboardExpense"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor="#EA6B87"
                      stopOpacity={0.3}
                    />
                    <stop
                      offset="95%"
                      stopColor="#EA6B87"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis dataKey="month" />
                <YAxis />

                <Tooltip
                  formatter={(value) => formatCurrency(value)}
                />

                <Area
                  type="monotone"
                  dataKey="income"
                  stroke="#36B8A0"
                  fill="url(#dashboardIncome)"
                />

                <Area
                  type="monotone"
                  dataKey="expense"
                  stroke="#EA6B87"
                  fill="url(#dashboardExpense)"
                />

              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="dashboard-empty">
              Add transactions to view your monthly chart.
            </p>
          )}
        </div>

        {/* SPENDING CATEGORIES */}
        <div className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Spending Categories</h3>
              <p>Your expense breakdown</p>
            </div>
          </div>

          {categoryData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={4}
                  >
                    {categoryData.map((item, index) => (
                      <Cell
                        key={item.name}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>

                  <Tooltip
                    formatter={(value) => formatCurrency(value)}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="dashboard-category-list">
                {categoryData.map((item, index) => (
                  <div key={item.name}>
                    <span>
                      <i
                        style={{
                          background: COLORS[index % COLORS.length]
                        }}
                      />
                      {item.name}
                    </span>

                    <strong>{formatCurrency(item.value)}</strong>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="dashboard-empty">
              No expense categories available.
            </p>
          )}
        </div>

      </div>

      {/* RECENT TRANSACTIONS */}
      <div className="dashboard-panel recent-panel">

        <div className="dashboard-panel-heading">
          <div>
            <h3>Recent Transactions</h3>
            <p>Your latest financial activities</p>
          </div>

          <Link to="/transactions" className="view-all-link">
            View all
          </Link>
        </div>

        {recentTransactions.length > 0 ? (
          <div className="recent-transactions-list">

            {recentTransactions.map((item) => {
              const isIncome = item.type === "income";

              return (
                <div
                  className="recent-transaction"
                  key={item.id}
                >
                  <div
                    className={`recent-transaction-icon ${
                      isIncome ? "income" : "expense"
                    }`}
                  >
                    {isIncome ? (
                      <ArrowDownRight size={19} />
                    ) : (
                      <ArrowUpRight size={19} />
                    )}
                  </div>

                  <div className="recent-transaction-info">
                    <h4>{item.title}</h4>
                    <p>
                      {item.category} · {item.date}
                    </p>
                  </div>

                  <strong
                    className={
                      isIncome
                        ? "income-amount"
                        : "expense-amount"
                    }
                  >
                    {isIncome ? "+" : "-"}
                    {formatCurrency(item.amount)}
                  </strong>
                </div>
              );
            })}

          </div>
        ) : (
          <p className="dashboard-empty">
            No transactions yet. Add your first transaction.
          </p>
        )}

      </div>

    </div>
  );
}

export default Dashboard;
