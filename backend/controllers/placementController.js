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

module.exports = {
  createPlacementRecord,
  getPlacementRecords,
  getPlacementRecordById,
  updatePlacementRecord,
  deletePlacementRecord,
};