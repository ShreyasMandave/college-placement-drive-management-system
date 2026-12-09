const mongoose = require("mongoose");

const placementRecordSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,
      trim: true,
    },
    roleTitle: {
      type: String,
      required: true,
      trim: true,
    },
    packageLpa: {
      type: Number,
      required: true,
      min: 0,
    },
    minCgpa: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    eligibleBranches: {
      type: [String],
      default: ["CSE", "IT", "ENTC", "MECH"],
    },
    driveDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ["upcoming", "ongoing", "completed"],
      default: "upcoming",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PlacementRecord", placementRecordSchema);