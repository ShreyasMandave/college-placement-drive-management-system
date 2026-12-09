const express = require("express");
const {
  createPlacementRecord,
  getPlacementRecords,
  getPlacementRecordById,
  updatePlacementRecord,
  deletePlacementRecord,
} = require("../controllers/placementController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", authorizeRoles("student", "tpo"), getPlacementRecords);
router.get("/:id", authorizeRoles("student", "tpo"), getPlacementRecordById);

router.post("/", authorizeRoles("tpo"), createPlacementRecord);
router.patch("/:id", authorizeRoles("tpo"), updatePlacementRecord);
router.delete("/:id", authorizeRoles("tpo"), deletePlacementRecord);

module.exports = router;