const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const {
  getGroups,
  createGroup,
  updateGroup,
  addGroupActivity,
  createGroupInvite,
  revokeGroupInvite,
  removeGroupMember
} = require("../controllers/sharedGroupController");

router.use(protect);

router.get("/", getGroups);
router.post("/", createGroup);
router.put("/:groupId", updateGroup);
router.post("/:groupId/activity", addGroupActivity);
router.post("/:groupId/invite", createGroupInvite);
router.delete("/:groupId/invite", revokeGroupInvite);
router.delete("/:groupId/members/:userId", removeGroupMember);

module.exports = router;
