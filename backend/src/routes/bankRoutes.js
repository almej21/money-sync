import { Router } from "express";
import { importMaxWorkbook } from "../controllers/maxWorkbookController.js";
import { requireAuth } from "../middleware/auth.js";
import {
  deleteBankCredentials,
  getBankCredentialStatus,
  getBankProviders,
  getManualBankSyncStatus,
  setBankConnectionAccountVisibility,
  setBankCredentials,
  triggerBankConnectionSync,
  updateBankConnectionPassword,
} from "../controllers/bankController.js";

const router = Router();

router.use(requireAuth);
router.get("/providers", getBankProviders);
router.get("/credentials", getBankCredentialStatus);
router.put("/credentials", setBankCredentials);
router.patch(
  "/credentials/:connectionId/password",
  updateBankConnectionPassword,
);
router.patch(
  "/credentials/:connectionId/account-visibility",
  setBankConnectionAccountVisibility,
);
router.post("/credentials/:connectionId/max-workbook", importMaxWorkbook);
router.post("/credentials/:connectionId/sync", triggerBankConnectionSync);
router.get("/credentials/:connectionId/sync/:jobId", getManualBankSyncStatus);
router.delete("/credentials/:connectionId", deleteBankCredentials);
router.delete("/credentials", deleteBankCredentials);

export default router;
