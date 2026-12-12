const express = require("express");
const PlacementRecord = require("../models/PlacementRecord");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

// GET /api/placements/public-overview (Public - no auth required)
router.get("/public-overview", async (req, res, next) => {
  try {
    const drives = await PlacementRecord.find({}).lean();

    const uniqueCompanies = new Set(
      drives.map((d) => (d.companyName || "").trim().toLowerCase()).filter(Boolean)
    );

    const totalApplications = drives.reduce(
      (sum, d) => sum + (Array.isArray(d.applicants) ? d.applicants.length : 0),
      0
    );

    const placedRows = [];
    for (const d of drives) {
      const list = Array.isArray(d.placedStudents) ? d.placedStudents : [];
      for (const p of list) {
        placedRows.push({
          id: `${d._id}-${p._id}`,
          driveId: d._id,
          placedId: p._id,
          studentName: p.studentName,
          prn: p.prn,
          branch: p.branch,
          companyName: d.companyName,
          roleTitle: p.roleTitle || d.roleTitle,
          packageLpa: p.packageLpa || d.packageLpa,
          status: p.status || "Selected",
        });
      }
    }

    const highestPackageLpa = drives.reduce(
      (max, d) => Math.max(max, Number(d.packageLpa) || 0),
      0
    );

    res.json({
      summary: {
        companiesArrived: uniqueCompanies.size,
        totalApplications,
        studentsPlaced: placedRows.length,
        highestPackageLpa,
      },
      placedStudents: placedRows,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/placements/summary
router.get("/summary", protect, async (req, res, next) => {
  try {
    const records = await PlacementRecord.find({}).lean();
    const totalDrives = records.length;
    const totalApplications = records.reduce(
      (sum, r) => sum + (r.applicants?.length || 0),
      0
    );
    const highestPackageLpa = records.reduce(
      (max, r) => Math.max(max, Number(r.packageLpa) || 0),
      0
    );
    const avgPackageLpa =
      totalDrives > 0
        ? Number(
            (
              records.reduce((sum, r) => sum + (Number(r.packageLpa) || 0), 0) / totalDrives
            ).toFixed(2)
          )
        : 0;

    res.json({
      totalDrives,
      totalApplications,
      highestPackageLpa,
      avgPackageLpa,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/placements
router.get("/", protect, async (req, res, next) => {
  try {
    const records = await PlacementRecord.find({}).sort({ driveDate: -1 }).lean();
    res.json({ records });
  } catch (err) {
    next(err);
  }
});

// POST /api/placements (TPO only)
router.post("/", protect, authorizeRoles("tpo"), async (req, res, next) => {
  try {
    const record = await PlacementRecord.create({
      ...req.body,
      createdBy: req.user.id,
    });
    res.status(201).json({ record });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/placements/:id (TPO only)
router.delete("/:id", protect, authorizeRoles("tpo"), async (req, res, next) => {
  try {
    const deleted = await PlacementRecord.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Placement drive not found" });
    res.json({ message: "Deleted" });
  } catch (err) {
    next(err);
  }
});

// POST /api/placements/:id/apply (Student)
router.post("/:id/apply", protect, authorizeRoles("student"), async (req, res, next) => {
  try {
    const drive = await PlacementRecord.findById(req.params.id);
    if (!drive) return res.status(404).json({ message: "Placement drive not found" });

    const alreadyApplied = drive.applicants.some(
      (a) => String(a.student) === String(req.user.id)
    );
    if (alreadyApplied) {
      return res.status(409).json({ message: "Already applied to this drive" });
    }

    drive.applicants.push({
      student: req.user.id,
      branch: String(req.body.branch || "CSE").toUpperCase(),
      cgpa: Number(req.body.cgpa || 0),
      status: "applied",
    });

    await drive.save();
    res.status(201).json({ message: "Application submitted", record: drive });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/placements/:id/applicants/:studentId (TPO only)
router.patch(
  "/:id/applicants/:studentId",
  protect,
  authorizeRoles("tpo"),
  async (req, res, next) => {
    try {
      const drive = await PlacementRecord.findById(req.params.id);
      if (!drive) return res.status(404).json({ message: "Placement drive not found" });

      const applicant = drive.applicants.find(
        (a) => String(a.student) === String(req.params.studentId)
      );
      if (!applicant) return res.status(404).json({ message: "Applicant not found" });

      applicant.status = req.body.status;
      await drive.save();
      res.json({ record: drive });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/placements/:id/placed-students (TPO only)
router.post("/:id/placed-students", protect, authorizeRoles("tpo"), async (req, res, next) => {
  try {
    const { studentName, prn, branch, roleTitle, packageLpa, status } = req.body;
    const drive = await PlacementRecord.findById(req.params.id);
    if (!drive) return res.status(404).json({ message: "Placement drive not found" });

    drive.placedStudents.push({
      studentName,
      prn,
      branch: String(branch || "CSE").toUpperCase(),
      roleTitle: roleTitle || drive.roleTitle,
      packageLpa: packageLpa === "" || packageLpa == null ? drive.packageLpa : Number(packageLpa),
      status: status || "Selected",
    });

    await drive.save();
    res.status(201).json({ record: drive });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/placements/:id/placed-students/:placedId (TPO only)
router.delete(
  "/:id/placed-students/:placedId",
  protect,
  authorizeRoles("tpo"),
  async (req, res, next) => {
    try {
      const drive = await PlacementRecord.findById(req.params.id);
      if (!drive) return res.status(404).json({ message: "Placement drive not found" });

      drive.placedStudents = drive.placedStudents.filter(
        (p) => String(p._id) !== String(req.params.placedId)
      );
      await drive.save();
      res.json({ record: drive });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
