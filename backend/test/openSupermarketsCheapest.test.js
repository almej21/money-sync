import test from "node:test";
import assert from "node:assert/strict";
import { findCheapestSupermarketItems, pricePer100g } from "../src/services/openSupermarketsCheapest.js";

test("unit prices require an explicit and consistent weight unit", () => {
  assert.equal(pricePer100g(89.9, [{ unitOfMeasure: "1 KG" }]), 8.99);
  assert.equal(pricePer100g(8.99, [{ unitOfMeasure: "100 G" }]), 8.99);
  assert.equal(pricePer100g(69.9, [{ unitOfMeasure: "" }]), null);
  assert.equal(pricePer100g(89.9, [{ unitOfMeasure: "1 KG" }, { unitOfMeasure: "100 G" }]), null);
});

test("city search joins reported prices to stores and keeps uncertain units unknown", async (t) => {
  const oldToken = process.env.OPEN_SUPERMARKETS_API_TOKEN;
  process.env.OPEN_SUPERMARKETS_API_TOKEN = "test";
  t.after(() => { if (oldToken === undefined) delete process.env.OPEN_SUPERMARKETS_API_TOKEN; else process.env.OPEN_SUPERMARKETS_API_TOKEN = oldToken; });
  const paths = {
    "/products/search": ["query", "limit", "offset"],
    "/stores/": ["city"],
    "/products/compare-prices": ["product_ids", "current_only"],
  };
  t.mock.method(globalThis, "fetch", async (url) => {
    const parsed = new URL(url);
    let data;
    if (parsed.pathname === "/openapi.json") data = { paths: Object.fromEntries(Object.entries(paths).map(([path, names]) => [path, { get: { parameters: names.map((name) => ({ name, in: "query" })) } }])) };
    else if (parsed.pathname === "/products/search") data = { items: [{ id: "a", productName: "Fish", productBarcode: 1, unitOfMeasure: "1 KG" }, { id: "b", productName: "Fish B", productBarcode: 2, unitOfMeasure: "" }], has_more: false };
    else if (parsed.pathname === "/stores/") data = { stores: [{ id: "store", storeName: "Shop", address: { city: "חולון", storeAddress: "Street 1" } }] };
    else data = { comparisons: [{ productName: "Fish", productBarcode: 1, chainComparison: [{ chainName: "Chain", storePrices: [{ storeId: "store", totalPrice: 100, unitPrice: 100 }, { storeId: "other", totalPrice: 1, unitPrice: 1 }] }] }, { productName: "Fish B", productBarcode: 2, chainComparison: [{ storePrices: [{ storeId: "store", totalPrice: 50, unitPrice: 50 }] }] }] };
    return { ok: true, json: async () => data };
  });
  const result = await findCheapestSupermarketItems("Fish", "חולון");
  assert.equal(result.totalMatches, 2);
  assert.deepEqual(result.results.map((row) => [row.name, row.price, row.pricePer100g]), [["Fish B", 50, null], ["Fish", 100, 10]]);
  assert.equal(result.results[0].address, "Street 1");
  assert.equal(result.truncated, false);
});
