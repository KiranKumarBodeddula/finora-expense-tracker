
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getTransactions,
  addTransaction,
  updateTransaction,
  deleteTransaction
} = require("../controllers/transactionController");

// All transaction routes require login
router.use(protect);

// Get all transactions
router.get("/", getTransactions);

// Add transaction
router.post("/", addTransaction);

// Update transaction
router.put("/:id", updateTransaction);

// Delete transaction
router.delete("/:id", deleteTransaction);

module.exports = router;
