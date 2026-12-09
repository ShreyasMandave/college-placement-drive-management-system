const express = require("express");
const {
  createPlacementRecord,
  getPlacementRecords,
  getPlacementRecordById,
  updatePlacementRecord,
  deletePlacementRecord,
  applyToPlacement,
  getPlacementSummary,
  updateApplicantStatus,
} = require("../controllers/placementController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/summary", authorizeRoles("student", "tpo"), getPlacementSummary);
router.get("/", authorizeRoles("student", "tpo"), getPlacementRecords);
router.get("/:id", authorizeRoles("student", "tpo"), getPlacementRecordById);

router.post("/:id/apply", authorizeRoles("student"), applyToPlacement);

router.post("/", authorizeRoles("tpo"), createPlacementRecord);
router.patch("/:id", authorizeRoles("tpo"), updatePlacementRecord);
router.patch(
  "/:id/applicants/:studentId",
  authorizeRoles("tpo"),
  updateApplicantStatus
);
router.delete("/:id", authorizeRoles("tpo"), deletePlacementRecord);

module.exports = router;