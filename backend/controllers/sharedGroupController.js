const crypto = require("crypto");
const mongoose = require("mongoose");
const FinanceCollection = require("../models/FinanceCollection");
const SharedGroup = require("../models/SharedGroup");

const userIdOf = (user) => user._id.toString();
const isOwner = (group, user) => group.owner.toString() === userIdOf(user);
const isMember = (group, user) =>
  group.accountMembers.some((memberId) => memberId.toString() === userIdOf(user));
const hashInviteToken = (token) => {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) return null;
  return crypto.createHash("sha256").update(token).digest("hex");
};

const cloneData = (value) => JSON.parse(JSON.stringify(value));
const invalidGroup = (message) => Object.assign(new Error(message), { statusCode: 400 });

const prepareGroupData = (input, user, existingGroup = null) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw invalidGroup("Group details are required.");
  }

  const data = cloneData(input);
  if (typeof data.name !== "string" || !data.name.trim()) {
    throw invalidGroup("A group name is required.");
  }

  const target = Number(data.target);
  if (!Number.isFinite(target) || target <= 0) {
    throw invalidGroup("The shared target must be greater than zero.");
  }

  const oldUserByMemberId = new Map(
    (existingGroup?.data?.members || [])
      .filter((member) => member.userId)
      .map((member) => [member.id, member.userId])
  );
  const members = Array.isArray(data.members)
    ? data.members.filter((member) => member && typeof member === "object")
    : [];
  const existingOwnerMember = (existingGroup?.data?.members || []).find(
    (member) => member.userId === userIdOf(user)
  );
  const ownerMember = members.find((member) => member.role === "owner") || {
    id: existingOwnerMember?.id || data.ownerId || crypto.randomUUID(),
    name: user.name,
    role: "owner",
    contributed: 0
  };

  ownerMember.id = existingOwnerMember?.id ||
    (typeof ownerMember.id === "string" && ownerMember.id
      ? ownerMember.id
      : crypto.randomUUID());
  ownerMember.role = "owner";
  ownerMember.userId = userIdOf(user);
  ownerMember.name =
    typeof ownerMember.name === "string" && ownerMember.name.trim()
      ? ownerMember.name.trim()
      : user.name;

  const normalizedMembers = members
    .filter((member) => member !== ownerMember)
    .filter((member) => member.role !== "owner")
    .filter((member) => member && typeof member.id === "string" && typeof member.name === "string")
    .map((member) => {
      const normalized = { ...member };
      delete normalized.userId;
      const linkedUserId = oldUserByMemberId.get(member.id);
      if (linkedUserId) normalized.userId = linkedUserId;
      return normalized;
    });

  data.id = typeof data.id === "string" && data.id
    ? data.id
    : crypto.randomUUID();
  data.name = data.name.trim();
  data.target = target;
  data.ownerId = ownerMember.id;
  data.members = [ownerMember, ...normalizedMembers];
  data.contributions = Array.isArray(data.contributions) ? data.contributions : [];
  data.expenses = Array.isArray(data.expenses) ? data.expenses : [];
  data.settlements = Array.isArray(data.settlements) ? data.settlements : [];

  delete data.inviteCode;
  delete data.recordId;
  delete data.role;
  delete data.inviteActive;

  return data;
};

const toClientGroup = (group, user) => {
  const data = cloneData(group.data);
  const owner = isOwner(group, user);
  if (!owner) {
    data.members = (data.members || []).map((member) => {
      if (member.userId === userIdOf(user)) return member;
      const visibleMember = { ...member };
      delete visibleMember.userId;
      return visibleMember;
    });
  }
  return {
    ...data,
    recordId: group._id.toString(),
    role: owner ? "owner" : "member",
    inviteActive: owner && Boolean(group.inviteTokenHash)
  };
};

const importLegacyGroups = async (user) => {
  const legacyCollection = await FinanceCollection.findOne({
    user: user._id,
    collection: "groups"
  });

  for (const legacyData of legacyCollection?.items || []) {
    if (!legacyData || typeof legacyData !== "object" || !legacyData.id) continue;

    const data = prepareGroupData(legacyData, user);
    try {
      await SharedGroup.updateOne(
        { owner: user._id, legacyId: String(legacyData.id) },
        {
          $setOnInsert: {
            owner: user._id,
            accountMembers: [user._id],
            legacyId: String(legacyData.id),
            data
          }
        },
        { upsert: true }
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
};

const validateGroupId = (id) => mongoose.isValidObjectId(id);

const findAccessibleGroup = async (id, user) => {
  if (!validateGroupId(id)) return null;

  return SharedGroup.findOne({
    _id: id,
    $or: [{ owner: user._id }, { accountMembers: user._id }]
  }).select("+inviteTokenHash");
};

const getGroups = async (req, res) => {
  try {
    await importLegacyGroups(req.user);
    const groups = await SharedGroup.find({
      $or: [{ owner: req.user._id }, { accountMembers: req.user._id }]
    })
      .select("+inviteTokenHash")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      groups: groups.map((group) => toClientGroup(group, req.user))
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const createGroup = async (req, res) => {
  try {
    const data = prepareGroupData(req.body?.group, req.user);
    const group = await SharedGroup.create({
      owner: req.user._id,
      accountMembers: [req.user._id],
      legacyId: data.id,
      data
    });

    return res.status(201).json({
      success: true,
      group: toClientGroup(group, req.user)
    });
  } catch (error) {
    return res.status(error.statusCode || (error.code === 11000 ? 409 : 500)).json({
      success: false,
      message: error.message
    });
  }
};

const updateGroup = async (req, res) => {
  if (!validateGroupId(req.params.groupId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid group ID."
    });
  }

  try {
    const group = await SharedGroup.findById(req.params.groupId).select("+inviteTokenHash");
    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found."
      });
    }
    if (!isOwner(group, req.user)) {
      return res.status(403).json({
        success: false,
        message: "Only the group owner can change group settings."
      });
    }

    const data = prepareGroupData(req.body?.group, req.user, group);
    const submittedMemberIds = new Set(data.members.map((member) => member.id));
    for (const linkedMember of group.data.members || []) {
      if (linkedMember.userId && !submittedMemberIds.has(linkedMember.id)) {
        data.members.push(linkedMember);
      }
    }
    data.contributions = group.data.contributions || [];
    data.expenses = group.data.expenses || [];
    data.settlements = group.data.settlements || [];
    group.data = data;
    if (group.data.closed) group.inviteTokenHash = undefined;
    group.accountMembers = [
      req.user._id,
      ...group.data.members
        .filter((member) => member.userId && member.userId !== userIdOf(req.user))
        .map((member) => member.userId)
    ];
    await group.save();

    return res.status(200).json({
      success: true,
      group: toClientGroup(group, req.user)
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message
    });
  }
};

const addGroupActivity = async (req, res) => {
  let group;
  try {
    group = await findAccessibleGroup(req.params.groupId, req.user);
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
  if (!group) {
    return res.status(validateGroupId(req.params.groupId) ? 404 : 400).json({
      success: false,
      message: "Group not found."
    });
  }
  if (group.data.closed) {
    return res.status(409).json({
      success: false,
      message: "This group is closed and no longer accepts activity."
    });
  }

  const { kind, record } = req.body || {};
  const activityKeys = {
    contribution: "contributions",
    expense: "expenses",
    settlement: "settlements"
  };
  const activityKey = activityKeys[kind];
  if (!activityKey || !record || typeof record !== "object" || Array.isArray(record)) {
    return res.status(400).json({
      success: false,
      message: "A valid group activity is required."
    });
  }

  const amount = Number(record.amount);
  const members = group.data.members || [];
  const memberIds = new Set(members.map((member) => member.id));
  const actorMember = members.find((member) => member.userId === userIdOf(req.user));
  const owner = isOwner(group, req.user);

  if (
    typeof record.id !== "string" ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !Number.isFinite(new Date(record.date).getTime())
  ) {
    return res.status(400).json({
      success: false,
      message: "Activity ID, amount, and date must be valid."
    });
  }

  let cleanRecord;
  if (kind === "contribution") {
    if (!memberIds.has(record.memberId) || (!owner && record.memberId !== actorMember?.id)) {
      return res.status(403).json({
        success: false,
        message: "You can only add a contribution for yourself."
      });
    }
    cleanRecord = {
      id: record.id,
      memberId: record.memberId,
      amount,
      date: record.date
    };
  } else if (kind === "expense") {
    const shares = record.shares;
    const shareIds = shares && typeof shares === "object" ? Object.keys(shares) : [];
    const shareTotal = shareIds.reduce((total, id) => total + Number(shares[id]), 0);
    if (
      typeof record.title !== "string" ||
      !record.title.trim() ||
      typeof record.category !== "string" ||
      !record.category.trim() ||
      !memberIds.has(record.paidBy) ||
      (!owner && record.paidBy !== actorMember?.id) ||
      !shareIds.length ||
      shareIds.some((id) => !memberIds.has(id) || !Number.isFinite(Number(shares[id])) || Number(shares[id]) < 0) ||
      Math.abs(shareTotal - amount) > 0.01
    ) {
      return res.status(400).json({
        success: false,
        message: "The shared expense details or split are invalid."
      });
    }
    cleanRecord = {
      id: record.id,
      title: record.title.trim(),
      category: record.category.trim(),
      amount,
      paidBy: record.paidBy,
      splitType: record.splitType,
      shares: Object.fromEntries(shareIds.map((id) => [id, Number(shares[id])])),
      date: record.date
    };
  } else {
    if (
      !memberIds.has(record.fromId) ||
      !memberIds.has(record.toId) ||
      record.fromId === record.toId ||
      (!owner && record.fromId !== actorMember?.id && record.toId !== actorMember?.id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only settle a balance that involves you."
      });
    }
    cleanRecord = {
      id: record.id,
      fromId: record.fromId,
      toId: record.toId,
      amount,
      date: record.date,
      settled: true
    };
  }

  try {
    const updatedGroup = await SharedGroup.findOneAndUpdate(
      {
        _id: group._id,
        accountMembers: req.user._id,
        "data.closed": { $ne: true }
      },
      { $push: { [`data.${activityKey}`]: cleanRecord } },
      { new: true }
    ).select("+inviteTokenHash");

    if (!updatedGroup) {
      return res.status(404).json({
        success: false,
        message: "Group membership changed. Reload and try again."
      });
    }

    return res.status(200).json({
      success: true,
      group: toClientGroup(updatedGroup, req.user)
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const createGroupInvite = async (req, res) => {
  if (!validateGroupId(req.params.groupId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid group ID."
    });
  }

  try {
    const group = await SharedGroup.findOne({
      _id: req.params.groupId,
      owner: req.user._id
    }).select("+inviteTokenHash");
    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or you are not its owner."
      });
    }
    if (group.data.closed) {
      return res.status(409).json({
        success: false,
        message: "Closed groups cannot create new invites."
      });
    }

    const token = crypto.randomBytes(32).toString("hex");
    group.inviteTokenHash = crypto.createHash("sha256").update(token).digest("hex");
    await group.save();

    return res.status(201).json({ success: true, token });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const revokeGroupInvite = async (req, res) => {
  if (!validateGroupId(req.params.groupId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid group ID."
    });
  }

  try {
    const group = await SharedGroup.findOneAndUpdate(
      { _id: req.params.groupId, owner: req.user._id },
      { $unset: { inviteTokenHash: "" } },
      { new: true }
    );
    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or you are not its owner."
      });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const removeGroupMember = async (req, res) => {
  if (!validateGroupId(req.params.groupId) || !mongoose.isValidObjectId(req.params.userId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid group or member ID."
    });
  }

  try {
    const group = await SharedGroup.findOne({
      _id: req.params.groupId,
      owner: req.user._id
    }).select("+inviteTokenHash");
    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found or you are not its owner."
      });
    }
    if (req.params.userId === userIdOf(req.user)) {
      return res.status(400).json({
        success: false,
        message: "The owner cannot remove themselves from the group."
      });
    }

    group.accountMembers = group.accountMembers.filter(
      (memberId) => memberId.toString() !== req.params.userId
    );
    group.data.members = (group.data.members || []).map((member) => {
      if (member.userId !== req.params.userId) return member;
      const formerMember = { ...member };
      delete formerMember.userId;
      return formerMember;
    });
    group.markModified("data");
    await group.save();

    return res.status(200).json({
      success: true,
      group: toClientGroup(group, req.user)
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const getGroupInvite = async (req, res) => {
  const tokenHash = hashInviteToken(req.params.token);
  if (!tokenHash) {
    return res.status(404).json({
      success: false,
      message: "This group invite is invalid or has been revoked."
    });
  }

  try {
    const group = await SharedGroup.findOne({ inviteTokenHash: tokenHash });
    if (!group || group.data.closed) {
      return res.status(404).json({
        success: false,
        message: "This group invite is invalid, revoked, or the group is closed."
      });
    }

    const ownerMember = (group.data.members || []).find((member) => member.role === "owner");
    return res.status(200).json({
      success: true,
      alreadyMember: isOwner(group, req.user) || isMember(group, req.user),
      invitation: {
        groupName: group.data.name,
        ownerName: ownerMember?.name || "A Finora user",
        memberCount: (group.data.members || []).length
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const acceptGroupInvite = async (req, res) => {
  const tokenHash = hashInviteToken(req.params.token);
  if (!tokenHash) {
    return res.status(404).json({
      success: false,
      message: "This group invite is invalid or has been revoked."
    });
  }

  try {
    const invite = await SharedGroup.findOne({ inviteTokenHash: tokenHash });
    if (!invite || invite.data.closed) {
      return res.status(404).json({
        success: false,
        message: "This group invite is invalid, revoked, or the group is closed."
      });
    }

    if (isOwner(invite, req.user) || isMember(invite, req.user)) {
      return res.status(200).json({
        success: true,
        alreadyMember: true,
        group: toClientGroup(invite, req.user)
      });
    }

    const accountId = userIdOf(req.user);
    const member = {
      id: crypto.randomUUID(),
      userId: accountId,
      name: req.user.name,
      role: "member",
      contributed: 0
    };
    const group = await SharedGroup.findOneAndUpdate(
      {
        _id: invite._id,
        inviteTokenHash: tokenHash,
        "data.closed": { $ne: true },
        owner: { $ne: req.user._id },
        accountMembers: { $ne: req.user._id }
      },
      {
        $addToSet: { accountMembers: req.user._id },
        $push: { "data.members": member }
      },
      { new: true }
    );

    if (!group) {
      const current = await SharedGroup.findById(invite._id);
      if (!current || !isMember(current, req.user)) {
        return res.status(404).json({
          success: false,
          message: "This invite was revoked before it could be accepted."
        });
      }

      return res.status(200).json({
        success: true,
        alreadyMember: true,
        group: toClientGroup(current, req.user)
      });
    }

    return res.status(200).json({
      success: true,
      alreadyMember: false,
      group: toClientGroup(group, req.user)
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getGroups,
  createGroup,
  updateGroup,
  addGroupActivity,
  createGroupInvite,
  revokeGroupInvite,
  removeGroupMember,
  getGroupInvite,
  acceptGroupInvite
};
