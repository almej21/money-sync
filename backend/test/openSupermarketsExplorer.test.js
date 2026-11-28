import test from "node:test";
import assert from "node:assert/strict";
import { getExplorerOperations, runExplorerOperation } from "../src/services/openSupermarketsExplorer.js";

test("explorer exposes documented GET features and only forwards allowed parameters to the provider", async (t) => {
  const oldToken = process.env.OPEN_SUPERMARKETS_API_TOKEN;
  process.env.OPEN_SUPERMARKETS_API_TOKEN = "test-token";
  t.after(() => { if (oldToken === undefined) delete process.env.OPEN_SUPERMARKETS_API_TOKEN; else process.env.OPEN_SUPERMARKETS_API_TOKEN = oldToken; });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/openapi.json")) return { ok: true, json: async () => ({ paths: {
      "/products/{barcode}": { get: { summary: "Find product", tags: ["products"], parameters: [{ name: "barcode", in: "path", required: true }, { name: "city", in: "query" }] }, post: { summary: "Write" } },
    } }) };
    return { ok: true, json: async () => ({ product: "ok" }) };
  });
  const features = await getExplorerOperations();
  assert.equal(features.length, 1);
  assert.deepEqual(await runExplorerOperation("/products/{barcode}", { barcode: "123", city: "חולון" }), { product: "ok" });
  const target = new URL(calls[1].url);
  assert.equal(target.origin, "https://data.openisraelisupermarkets.co.il");
  assert.equal(target.pathname, "/products/123");
  assert.equal(target.searchParams.get("city"), "חולון");
  assert.equal(calls[1].options.headers.Authorization, "Bearer test-token");
  await assert.rejects(runExplorerOperation("https://example.com", {}), /Invalid feature/);
  await assert.rejects(runExplorerOperation("/products/{barcode}", { barcode: "../other" }), /Invalid barcode/);
  await assert.rejects(runExplorerOperation("/products/{barcode}", { barcode: "123", unexpected: "x" }), /Unknown parameter/);
  await assert.rejects(runExplorerOperation("/products/{barcode}", {}), /barcode is required/);
  assert.equal(calls.length, 2);
});
