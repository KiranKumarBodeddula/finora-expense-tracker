const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const {
  getFinanceCollection,
  initializeFinanceCollection,
  updateFinanceCollection
} = require("../controllers/financeCollectionController");

router.use(protect);

router.get("/:collection", getFinanceCollection);
router.post("/:collection", initializeFinanceCollection);
router.put("/:collection", updateFinanceCollection);

module.exports = router;
