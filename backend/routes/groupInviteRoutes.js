const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const {
  getGroupInvite,
  acceptGroupInvite
} = require("../controllers/sharedGroupController");

router.use(protect);

router.get("/:token", getGroupInvite);
router.post("/:token/accept", acceptGroupInvite);

module.exports = router;
