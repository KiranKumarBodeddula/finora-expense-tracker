
import { useEffect, useMemo, useState } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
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

function Dashboard() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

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

  // Calculate income
  const totalIncome = useMemo(() => {
    return transactions
      .filter((item) => item.type === "income")
      .reduce((sum, item) => sum + item.amount, 0);
  }, [transactions]);

  // Calculate expenses
  const totalExpense = useMemo(() => {
    return transactions
      .filter((item) => item.type === "expense")
      .reduce((sum, item) => sum + item.amount, 0);
  }, [transactions]);

  // Calculate balance
  const totalBalance = totalIncome - totalExpense;

  const formatCurrency = (amount) =>
    `₹${Number(amount).toLocaleString("en-IN", {
      maximumFractionDigits: 2
    })}`;

  // Monthly income and expenses
  const monthlyData = useMemo(() => {
    const months = {};

    transactions.forEach((item) => {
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
  }, [transactions]);

  // Spending by category
  const categoryData = useMemo(() => {
    const categories = {};

    transactions
      .filter((item) => item.type === "expense")
      .forEach((item) => {
        categories[item.category] =
          (categories[item.category] || 0) + item.amount;
      });

    return Object.entries(categories).map(([name, value]) => ({
      name,
      value
    }));
  }, [transactions]);

  // Recent transactions
  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [transactions]);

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
      title: "Net Savings",
      amount: totalBalance,
      icon: PiggyBank,
      color: "orange",
      description: "Your remaining money"
    }
  ];

  return (
    <div className="dashboard-page">

      {/* HEADING */}
      <div className="dashboard-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Welcome back! Here's your financial overview.</p>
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

              <h2>{formatCurrency(card.amount)}</h2>

              <span>{card.description}</span>
            </motion.div>
          );
        })}
      </div>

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
