
const Budget = require("../models/Budget");

// Get all budgets for the logged-in user
const getBudgets = async (req, res) => {
  try {
    const budgets = await Budget.find({
      user: req.user._id
    }).sort({ category: 1 });

    res.status(200).json({
      success: true,
      budgets
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Add a new budget
const addBudget = async (req, res) => {
  try {
    const { category, limit } = req.body;

    if (!category || limit === undefined || Number(limit) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide a category and a valid budget limit"
      });
    }

    const budget = await Budget.create({
      user: req.user._id,
      category: category.trim(),
      limit: Number(limit)
    });

    res.status(201).json({
      success: true,
      message: "Budget added successfully",
      budget
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A budget already exists for this category"
      });
    }

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update a budget
const updateBudget = async (req, res) => {
  try {
    const { category, limit } = req.body;

    if (!category || limit === undefined || Number(limit) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide a category and a valid budget limit"
      });
    }

    const budget = await Budget.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id
      },
      {
        category: category.trim(),
        limit: Number(limit)
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: "Budget not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Budget updated successfully",
      budget
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete a budget
const deleteBudget = async (req, res) => {
  try {
    const budget = await Budget.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: "Budget not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Budget deleted successfully"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getBudgets,
  addBudget,
  updateBudget,
  deleteBudget
};
