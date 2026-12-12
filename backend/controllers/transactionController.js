
const mongoose = require("mongoose");
const Transaction = require("../models/Transaction");

// Validate transaction data
const validateTransaction = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || data.title !== undefined) {
    if (
      typeof data.title !== "string" ||
      !data.title.trim()
    ) {
      errors.push("Title is required.");
    }
  }

  if (!isUpdate || data.amount !== undefined) {
    const amount = Number(data.amount);

    if (
      data.amount === "" ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      errors.push("Amount must be greater than zero.");
    }
  }

  if (!isUpdate || data.type !== undefined) {
    if (!["Income", "Expense"].includes(data.type)) {
      errors.push("Type must be Income or Expense.");
    }
  }

  if (!isUpdate || data.category !== undefined) {
    if (
      typeof data.category !== "string" ||
      !data.category.trim()
    ) {
      errors.push("Category is required.");
    }
  }

  if (
    data.description !== undefined &&
    typeof data.description !== "string"
  ) {
    errors.push("Description must be text.");
  }

  if (data.date !== undefined) {
    if (
      !Number.isFinite(new Date(data.date).getTime())
    ) {
      errors.push("Please provide a valid date.");
    }
  }

  return errors;
};

// Get all transactions for logged-in user
const getTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find({
      user: req.user._id
    }).sort({ date: -1 });

    return res.status(200).json({
      success: true,
      count: transactions.length,
      transactions
    });
  } catch (error) {
    console.error("Get Transactions Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve transactions."
    });
  }
};

// Add a transaction
const addTransaction = async (req, res) => {
  try {
    const errors = validateTransaction(req.body);

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0]
      });
    }

    const {
      title,
      amount,
      type,
      category,
      description,
      date
    } = req.body;

    const transaction = await Transaction.create({
      user: req.user._id,
      title: title.trim(),
      amount: Number(amount),
      type,
      category: category.trim(),
      description: description?.trim() || "",
      ...(date !== undefined && { date })
    });

    return res.status(201).json({
      success: true,
      message: "Transaction added successfully",
      transaction
    });
  } catch (error) {
    console.error("Add Transaction Error:", error.message);

    return res.status(400).json({
      success: false,
      message: "Unable to add transaction. Check the submitted data."
    });
  }
};

// Update a transaction
const updateTransaction = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID."
      });
    }

    const allowedFields = [
      "title",
      "amount",
      "type",
      "category",
      "description",
      "date"
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update."
      });
    }

    const errors = validateTransaction(updates, true);

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0]
      });
    }

    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    if (updates.category !== undefined) {
      updates.category = updates.category.trim();
    }

    if (updates.amount !== undefined) {
      updates.amount = Number(updates.amount);
    }

    if (updates.description !== undefined) {
      updates.description = updates.description.trim();
    }

    const transaction = await Transaction.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id
      },
      updates,
      {
        new: true,
        runValidators: true
      }
    );

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Transaction updated successfully.",
      transaction
    });
  } catch (error) {
    console.error("Update Transaction Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to update transaction."
    });
  }
};

// Delete a transaction
const deleteTransaction = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID."
      });
    }

    const transaction = await Transaction.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Transaction deleted successfully."
    });
  } catch (error) {
    console.error("Delete Transaction Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to delete transaction."
    });
  }
};

module.exports = {
  getTransactions,
  addTransaction,
  updateTransaction,
  deleteTransaction
};
