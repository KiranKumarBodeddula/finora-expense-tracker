
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getBudgets,
  addBudget,
  updateBudget,
  deleteBudget
} = require("../controllers/budgetController");

router.use(protect);

router.get("/", getBudgets);
router.post("/", addBudget);
router.put("/:id", updateBudget);
router.delete("/:id", deleteBudget);

module.exports = router;
