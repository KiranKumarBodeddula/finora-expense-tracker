
import { useEffect, useMemo, useState } from "react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";

import API from "../api/axios";
import { formatMoney } from "../utils/financeStorage";
import "./Analytics.css";

const COLORS = [
  "#8065E8",
  "#36B8A0",
  "#F5A44C",
  "#EA6B87",
  "#5595E8",
  "#A78BFA"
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

function Analytics() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [period, setPeriod] = useState("month");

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
          "Unable to load analytics data. Please login again."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, []);

  const periodTransactions = useMemo(() => {
    if (period === "all") return transactions;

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
  }, [period, transactions]);

  // Calculate total income
  const totalIncome = useMemo(() => {
    return periodTransactions
      .filter((item) => item.type === "income")
      .reduce((sum, item) => sum + item.amount, 0);
  }, [periodTransactions]);

  // Calculate total expenses
  const totalExpense = useMemo(() => {
    return periodTransactions
      .filter((item) => item.type === "expense")
      .reduce((sum, item) => sum + item.amount, 0);
  }, [periodTransactions]);

  // Calculate savings
  const totalBalance = totalIncome - totalExpense;

  const formatCurrency = formatMoney;

  // Calculate spending by category
  const categoryData = useMemo(() => {
    const expenses = periodTransactions.filter(
      (item) => item.type === "expense"
    );

    const totals = {};

    expenses.forEach((item) => {
      totals[item.category] =
        (totals[item.category] || 0) + item.amount;
    });

    return Object.entries(totals).map(([name, value]) => ({
      name,
      value
    }));
  }, [periodTransactions]);

  // Calculate monthly income and expenses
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

  const savingsRate = totalIncome > 0
    ? (totalBalance / totalIncome) * 100
    : 0;

  const biggestExpense = useMemo(() => {
    return periodTransactions
      .filter((item) => item.type === "expense")
      .sort((a, b) => b.amount - a.amount)[0] || null;
  }, [periodTransactions]);

  return (
    <div className="analytics-page">

      {/* HEADING */}
      <div className="analytics-heading">
        <div>
          <h1>Analytics</h1>
          <p>
            Understand your financial activity and spending habits.
          </p>
        </div>

        <select
          className="analytics-period"
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
          aria-label="Analytics period"
        >
          <option value="day">Today</option>
          <option value="week">This week</option>
          <option value="month">This month</option>
          <option value="year">This year</option>
          <option value="all">All time</option>
        </select>
      </div>

      {loading && (
        <p className="analytics-empty">
          Loading analytics data...
        </p>
      )}

      {apiError && (
        <p style={{ color: "red", marginBottom: "15px" }}>
          {apiError}
        </p>
      )}

      {/* SUMMARY CARDS */}
      <div className="analytics-summary">

        <div className="analytics-card">
          <span>Total Income</span>
          <h2 className="income-text">
            {formatCurrency(totalIncome)}
          </h2>
          <p>All recorded income</p>
        </div>

        <div className="analytics-card">
          <span>Total Expenses</span>
          <h2 className="expense-text">
            {formatCurrency(totalExpense)}
          </h2>
          <p>All recorded expenses</p>
        </div>

        <div className="analytics-card">
          <span>Net Savings</span>
          <h2>{formatCurrency(totalBalance)}</h2>
          <p>Income minus expenses</p>
        </div>

        <div className="analytics-card">
          <span>Savings Rate</span>
          <h2>{savingsRate.toFixed(1)}%</h2>
          <p>Of income kept after expenses</p>
        </div>

        <div className="analytics-card">
          <span>Largest Expense</span>
          <h2 className="expense-text">
            {biggestExpense ? formatCurrency(biggestExpense.amount) : "₹0"}
          </h2>
          <p>
            {biggestExpense
              ? `${biggestExpense.title} · ${biggestExpense.category}`
              : "No expenses in this period"}
          </p>
        </div>

      </div>

      {/* CHART GRID */}
      <div className="analytics-grid">

        {/* INCOME VS EXPENSES */}
        <div className="analytics-panel monthly-panel">

          <div className="panel-heading">
            <div>
              <h3>Income vs Expenses</h3>
              <p>Monthly financial comparison</p>
            </div>
          </div>

          {monthlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={monthlyData}>

                <defs>
                  <linearGradient
                    id="incomeGradient"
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
                    id="expenseGradient"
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

                <Legend />

                <Area
                  type="monotone"
                  dataKey="income"
                  stroke="#36B8A0"
                  fill="url(#incomeGradient)"
                />

                <Area
                  type="monotone"
                  dataKey="expense"
                  stroke="#EA6B87"
                  fill="url(#expenseGradient)"
                />

              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="analytics-empty">
              No transaction data available.
            </p>
          )}

        </div>

        {/* CATEGORY BREAKDOWN */}
        <div className="analytics-panel category-panel">

          <div className="panel-heading">
            <div>
              <h3>Spending by Category</h3>
              <p>Where your money goes</p>
            </div>
          </div>

          {categoryData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>

                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={4}
                  >
                    {categoryData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>

                  <Tooltip
                    formatter={(value) => formatCurrency(value)}
                  />

                </PieChart>
              </ResponsiveContainer>

              <div className="category-legend">

                {categoryData.map((item, index) => (
                  <div
                    className="category-legend-item"
                    key={item.name}
                  >
                    <span
                      className="legend-dot"
                      style={{
                        backgroundColor: COLORS[index % COLORS.length]
                      }}
                    />

                    <span>{item.name}</span>

                    <strong>
                      {formatCurrency(item.value)}
                    </strong>
                  </div>
                ))}

              </div>
            </>
          ) : (
            <p className="analytics-empty">
              No expenses to analyze yet.
            </p>
          )}

        </div>

      </div>

      {/* MONTHLY BREAKDOWN */}
      <div className="analytics-panel breakdown-panel">

        <div className="panel-heading">
          <div>
            <h3>Monthly Breakdown</h3>
            <p>Compare income and spending by month</p>
          </div>
        </div>

        {monthlyData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={monthlyData}>

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
              />

              <XAxis dataKey="month" />
              <YAxis />

              <Tooltip
                formatter={(value) => formatCurrency(value)}
              />

              <Legend />

              <Bar
                dataKey="income"
                fill="#36B8A0"
                radius={[5, 5, 0, 0]}
              />

              <Bar
                dataKey="expense"
                fill="#EA6B87"
                radius={[5, 5, 0, 0]}
              />

            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="analytics-empty">
            No monthly data available.
          </p>
        )}

      </div>

    </div>
  );
}

export default Analytics;
