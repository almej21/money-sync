import { Router } from "express";
import {
  login,
  logout,
  refresh,
  me,
  requestPasswordReset,
  register,
  resetPassword,
  updatePreferences,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// Cross-site forms cannot set this header; browser requests must pass CORS preflight.
router.use((req, res, next) => {
  if (req.method === "POST" && req.get("X-Requested-With") !== "money-sync") {
    return res.status(403).json({ message: "Invalid request" });
  }
  return next();
});

router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.post("/forgot-password", requestPasswordReset);
router.post("/reset-password/:token", resetPassword);
router.get("/me", requireAuth, me);
router.put("/preferences", requireAuth, updatePreferences);

export default router;
