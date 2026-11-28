import { searchWiz, wizOffers, findProductStores } from "../controllers/wizstoreController.js";
import { Router } from "express";
import { searchCatalog, getCatalogGroup, getCatalogPrices, getLocalities } from "../controllers/catalogController.js";
import { requireAuth } from "../middleware/auth.js";
import { getWizstoreUsage } from "../services/wizstoreUsage.service.js";
import { getExplorerOperations, runExplorerOperation } from "../services/openSupermarketsExplorer.js";
import { getOpenSupermarketsUsage } from "../services/openSupermarketsUsage.service.js";
import { findCheapestSupermarketItems } from "../services/openSupermarketsCheapest.js";

const router = Router();
router.use(requireAuth);
router.get("/open-supermarkets/cheapest", async (req, res, next) => {
  try { res.json({ data: await findCheapestSupermarketItems(req.query.q, req.query.city) }); } catch (error) { next(error); }
});
router.get("/open-supermarkets/usage", async (req, res, next) => {
  try { res.json({ data: await getOpenSupermarketsUsage() }); } catch (error) { next(error); }
});
router.get("/open-supermarkets/features", async (req, res, next) => {
  try { res.json({ data: await getExplorerOperations() }); } catch (error) { next(error); }
});
router.post("/open-supermarkets/query", async (req, res, next) => {
  try { res.json({ data: await runExplorerOperation(req.body?.path, req.body?.values) }); } catch (error) { next(error); }
});
router.get("/wizstore/usage", async (req, res, next) => {
  try { res.json({ data: await getWizstoreUsage() }); } catch (error) { next(error); }
});
router.get("/wizstore/search", searchWiz);
router.get("/wizstore/offers", wizOffers);
router.get("/product-stores", findProductStores);
router.get("/search", searchCatalog);
router.get("/localities", getLocalities);
router.get("/groups/:id", getCatalogGroup);
router.get("/products/:barcode/prices", getCatalogPrices);

export default router;
