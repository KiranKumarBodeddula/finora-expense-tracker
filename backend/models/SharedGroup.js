const mongoose = require("mongoose");

const sharedGroupSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    accountMembers: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }],
    legacyId: {
      type: String,
      required: true
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    },
    inviteTokenHash: {
      type: String,
      select: false
    }
  },
  { timestamps: true }
);

sharedGroupSchema.index({ owner: 1, legacyId: 1 }, { unique: true });
sharedGroupSchema.index({ accountMembers: 1 });
sharedGroupSchema.index({ inviteTokenHash: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("SharedGroup", sharedGroupSchema);
