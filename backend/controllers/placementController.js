const mongoose = require("mongoose");
const PlacementRecord = require("../models/PlacementRecord");

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// POST /api/placements (TPO only)
const createPlacementRecord = async (req, res) => {
  try {
    const {
      companyName,
      roleTitle,
      packageLpa,
      minCgpa,
      eligibleBranches,
      driveDate,
      status,
    } = req.body;

    if (!companyName || !roleTitle || packageLpa === undefined || !driveDate) {
      return res.status(400).json({
        message: "companyName, roleTitle, packageLpa, and driveDate are required",
      });
    }

    const record = await PlacementRecord.create({
      companyName: String(companyName).trim(),
      roleTitle: String(roleTitle).trim(),
      packageLpa: Number(packageLpa),
      minCgpa: minCgpa !== undefined ? Number(minCgpa) : 0,
      eligibleBranches: Array.isArray(eligibleBranches)
        ? eligibleBranches.map((b) => String(b).trim().toUpperCase())
        : ["CSE", "IT", "ENTC", "MECH"],
      driveDate,
      status: status || "upcoming",
      createdBy: req.user._id,
    });

    return res.status(201).json({ record });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/placements (Authenticated students & TPOs)
const getPlacementRecords = async (req, res) => {
  try {
    const filter = {};

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.branch) {
      filter.eligibleBranches = String(req.query.branch).trim().toUpperCase();
    }

    const records = await PlacementRecord.find(filter)
      .populate("createdBy", "name email role")
      .sort({ driveDate: 1, createdAt: -1 });

    return res.status(200).json({ count: records.length, records });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/placements/:id (Authenticated students & TPOs)
const getPlacementRecordById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid placement record ID" });
    }

    const record = await PlacementRecord.findById(req.params.id).populate(
      "createdBy",
      "name email role"
    );

    if (!record) {
      return res.status(404).json({ message: "Placement record not found" });
    }

    return res.status(200).json({ record });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
// POST /api/placements/:id/apply (Student only)
const applyToPlacement = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid placement record ID" });
    }

    const { branch, cgpa } = req.body;
    if (!branch || cgpa === undefined) {
      return res.status(400).json({ message: "branch and cgpa are required" });
    }

    const normalizedBranch = String(branch).trim().toUpperCase();
    const numericCgpa = Number(cgpa);

    const record = await PlacementRecord.findById(req.params.id);
    if (!record) {
      return res.status(404).json({ message: "Placement record not found" });
    }

    if (!record.eligibleBranches.includes(normalizedBranch)) {
      return res.status(400).json({ message: "Branch is not eligible for this drive" });
    }

    if (numericCgpa < record.minCgpa) {
      return res.status(400).json({
        message: `Minimum CGPA required is ${record.minCgpa}`,
      });
    }

    const alreadyApplied = record.applicants.some(
      (app) => app.student.toString() === req.user._id.toString()
    );
    if (alreadyApplied) {
      return res.status(409).json({ message: "You have already applied to this drive" });
    }

    record.applicants.push({
      student: req.user._id,
      branch: normalizedBranch,
      cgpa: numericCgpa,
    });

    await record.save();

    return res.status(201).json({
      message: "Application submitted",
      record,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/placements/summary (Authenticated students & TPOs)
const getPlacementSummary = async (req, res) => {
  try {
    const records = await PlacementRecord.find();

    const totalDrives = records.length;
    const avgPackageLpa =
      totalDrives > 0
        ? Number(
            (
              records.reduce((sum, r) => sum + Number(r.packageLpa || 0), 0) / totalDrives
            ).toFixed(2)
          )
        : 0;
    const highestPackageLpa =
      totalDrives > 0
        ? Math.max(...records.map((r) => Number(r.packageLpa || 0)))
        : 0;

    const statusCounts = records.reduce(
      (acc, r) => {
        acc[r.status] = (acc[r.status] || 0) + 1;
        return acc;
      },
      { upcoming: 0, ongoing: 0, completed: 0 }
    );

    const totalApplications = records.reduce(
      (sum, r) => sum + (r.applicants ? r.applicants.length : 0),
      0
    );

    return res.status(200).json({
      totalDrives,
      totalApplications,
      avgPackageLpa,
      highestPackageLpa,
      statusCounts,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// PATCH /api/placements/:id (TPO only)
const updatePlacementRecord = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid placement record ID" });
    }

    const allowedFields = [
      "companyName",
      "roleTitle",
      "packageLpa",
      "minCgpa",
      "eligibleBranches",
      "driveDate",
      "status",
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] =
          key === "eligibleBranches" && Array.isArray(req.body[key])
            ? req.body[key].map((b) => String(b).trim().toUpperCase())
            : req.body[key];
      }
    }

    const record = await PlacementRecord.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!record) {
      return res.status(404).json({ message: "Placement record not found" });
    }

    return res.status(200).json({ record });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// DELETE /api/placements/:id (TPO only)
const deletePlacementRecord = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid placement record ID" });
    }

    const record = await PlacementRecord.findByIdAndDelete(req.params.id);
    if (!record) {
      return res.status(404).json({ message: "Placement record not found" });
    }

    return res.status(200).json({ message: "Placement record deleted" });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
// PATCH /api/placements/:id/applicants/:studentId (TPO only)
const updateApplicantStatus = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.studentId)) {
      return res.status(400).json({ message: "Invalid placement or student ID" });
    }

    const { status } = req.body;
    const allowedStatuses = ["applied", "shortlisted", "selected", "rejected"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid applicant status" });
    }

    const record = await PlacementRecord.findById(req.params.id);
    if (!record) {
      return res.status(404).json({ message: "Placement record not found" });
    }

    const applicant = record.applicants.find(
      (app) => app.student.toString() === req.params.studentId
    );
    if (!applicant) {
      return res.status(404).json({ message: "Applicant not found for this drive" });
    }

    applicant.status = status;
    await record.save();

    return res.status(200).json({
      message: "Applicant status updated",
      record,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = {
  createPlacementRecord,
  getPlacementRecords,
  getPlacementRecordById,
  updatePlacementRecord,
  deletePlacementRecord,
  applyToPlacement,
  getPlacementSummary,
  updateApplicantStatus,
};