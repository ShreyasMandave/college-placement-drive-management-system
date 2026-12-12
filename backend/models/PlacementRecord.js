const mongoose = require("mongoose");

const applicantSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    branch: { type: String, required: true, trim: true, uppercase: true },
    cgpa: { type: Number, required: true, min: 0, max: 10 },
    status: {
      type: String,
      enum: ["applied", "shortlisted", "selected", "rejected"],
      default: "applied",
    },
  },
  { _id: false }
);

const placedStudentSchema = new mongoose.Schema(
  {
    studentName: { type: String, required: true, trim: true },
    prn: { type: String, required: true, trim: true },
    branch: { type: String, required: true, trim: true, uppercase: true },
    roleTitle: { type: String, trim: true, default: "" },
    packageLpa: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["Selected", "Offer Accepted", "Joined"],
      default: "Selected",
    },
  },
  { _id: true }
);

const placementRecordSchema = new mongoose.Schema(
  {
    companyName: { type: String, required: true, trim: true },
    roleTitle: { type: String, required: true, trim: true },
    packageLpa: { type: Number, required: true, min: 0 },
    minCgpa: { type: Number, default: 0, min: 0, max: 10 },
    eligibleBranches: { type: [String], default: ["CSE", "IT", "ENTC", "MECH"] },
    driveDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["upcoming", "ongoing", "completed"],
      default: "upcoming",
    },
    applicants: { type: [applicantSchema], default: [] },
    placedStudents: { type: [placedStudentSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PlacementRecord", placementRecordSchema);