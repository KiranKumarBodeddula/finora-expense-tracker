const mongoose = require("mongoose");

const financeCollectionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    collection: {
      type: String,
      enum: ["goals", "groups"],
      required: true
    },
    items: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    }
  },
  { timestamps: true }
);

financeCollectionSchema.index({ user: 1, collection: 1 }, { unique: true });

module.exports = mongoose.model("FinanceCollection", financeCollectionSchema);
