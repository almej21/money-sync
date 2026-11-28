import test from "node:test";
import assert from "node:assert/strict";
import { packageWeightGrams } from "../src/utils/packageWeight.js";
import { getWizOffers } from "../src/services/wizstore.service.js";

test("only explicit package weights are converted to grams", () => {
  assert.equal(packageWeightGrams({ isWeighted: false, quantity: "240.000", unitQty: "גרמים", qtyInPackage: 12 }), 240);
  assert.equal(packageWeightGrams({ isWeighted: false, quantity: "0.56", unitQty: "kg" }), 560);
  for (const product of [
    { isWeighted: true, quantity: 1, unitQty: "kg" },
    { isWeighted: false, quantity: 560, unitQty: null },
    { isWeighted: false, quantity: 560, unitQty: "ml" },
    { isWeighted: false, quantity: 0, unitQty: "g" },
  ]) assert.equal(packageWeightGrams(product), null);
});

test("WizStore offers include the barcode-matched package weight", async (t) => {
  const oldKey = process.env.WIZSTORE_API_KEY;
  process.env.WIZSTORE_API_KEY = "test";
  t.after(() => { if (oldKey === undefined) delete process.env.WIZSTORE_API_KEY; else process.env.WIZSTORE_API_KEY = oldKey; });
  t.mock.method(globalThis, "fetch", async (url) => {
    if (String(url).includes("priceil.dev")) return { ok: true, json: async () => ({ success: true, data: { itemCode: "7290005287336", isWeighted: false, quantity: "240", unitQty: "גרמים" } }) };
    return { ok: true, json: async () => ({ data: { items: [{ matched: { code: "7290005287336", name: "טונה" } }], cheapest_stores: [{ full_basket: true, effective_total: 16.9, chain_key: "rami", store_id: "1" }] } }) };
  });
  const result = await getWizOffers("7290005287336", "חולון");
  assert.equal(result.offers[0].weightGrams, 240);
  assert.equal(result.offers[0].price, 16.9);
});
