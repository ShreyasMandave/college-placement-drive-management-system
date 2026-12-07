const express = require("express");
const { registerUser, loginUser, getMe } = require("../controllers/authController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", protect, getMe);
router.get("/tpo-check", protect, authorizeRoles("tpo"), (req, res) => {
  res.status(200).json({ message: "TPO access verified", user: req.user });
});

module.exports = router;