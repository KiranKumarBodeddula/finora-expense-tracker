
import {
  createContext,
  useContext,
  useEffect,
  useState
} from "react";

const TransactionContext = createContext(null);

const initialTransactions = [
  {
    id: "1",
    title: "Amazon Shopping",
    category: "Shopping",
    type: "expense",
    amount: 2499,
    date: "2026-12-03",
    note: "Online purchase"
  },
  {
    id: "2",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 35000,
    date: "2026-12-03",
    note: "Monthly salary"
  },
  {
    id: "3",
    title: "Restaurant",
    category: "Food",
    type: "expense",
    amount: 650,
    date: "2026-12-02",
    note: "Dinner"
  },
  {
    id: "4",
    title: "Cab Booking",
    category: "Transport",
    type: "expense",
    amount: 320,
    date: "2026-12-02",
    note: "Travel"
  },
  {
    id: "5",
    title: "Coffee Shop",
    category: "Food",
    type: "expense",
    amount: 180,
    date: "2026-12-01",
    note: "Coffee"
  }
];

export function TransactionProvider({ children }) {
  const [transactions, setTransactions] = useState(() => {
    try {
      const savedTransactions = localStorage.getItem(
        "finora_transactions"
      );

      return savedTransactions
        ? JSON.parse(savedTransactions)
        : initialTransactions;
    } catch (error) {
      console.error("Unable to load transactions:", error);
      return initialTransactions;
    }
  });

  useEffect(() => {
    localStorage.setItem(
      "finora_transactions",
      JSON.stringify(transactions)
    );
  }, [transactions]);

  // Add transaction
  const addTransaction = (transaction) => {
    const newTransaction = {
      ...transaction,
      id: crypto.randomUUID()
    };

    setTransactions((previous) => [
      newTransaction,
      ...previous
    ]);
  };

  // Update transaction
  const updateTransaction = (id, updatedData) => {
    setTransactions((previous) =>
      previous.map((transaction) =>
        transaction.id === id
          ? { ...transaction, ...updatedData }
          : transaction
      )
    );
  };

  // Delete transaction
  const deleteTransaction = (id) => {
    setTransactions((previous) =>
      previous.filter((transaction) => transaction.id !== id)
    );
  };

  // Calculate totals
  const totalIncome = transactions
    .filter((item) => item.type === "income")
    .reduce((total, item) => total + Number(item.amount), 0);

  const totalExpense = transactions
    .filter((item) => item.type === "expense")
    .reduce((total, item) => total + Number(item.amount), 0);

  const totalBalance = totalIncome - totalExpense;

  return (
    <TransactionContext.Provider
      value={{
        transactions,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        totalIncome,
        totalExpense,
        totalBalance
      }}
    >
      {children}
    </TransactionContext.Provider>
  );
}

// Custom hook
export function useTransactions() {
  const context = useContext(TransactionContext);

  if (!context) {
    throw new Error(
      "useTransactions must be used inside TransactionProvider"
    );
  }

  return context;
}
