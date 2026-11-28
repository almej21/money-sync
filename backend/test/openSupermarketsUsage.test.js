import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { getOpenSupermarketsUsage, trackedOpenSupermarketsFetch } from "../src/services/openSupermarketsUsage.service.js";

test("counts outgoing attempts atomically, including failed requests, and reads the shared total", async (t) => {
  const previousState = mongoose.connection.readyState;
  mongoose.connection.readyState = 1;
  t.after(() => { mongoose.connection.readyState = previousState; });
  const Usage = mongoose.model("OpenSupermarketsUsage");
  let total = 0;
  const startedAt = new Date("2026-01-01T00:00:00Z");
  t.mock.method(Usage, "updateOne", async (filter, update, options) => {
    assert.deepEqual(filter, { _id: "all-requests" });
    assert.equal(update.$inc.total, 1);
    assert.equal(options.upsert, true);
    total++;
  });
  t.mock.method(Usage, "findById", () => ({ lean: async () => ({ total, startedAt }) }));
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/failure")) throw new Error("network error");
    return { ok: true };
  });
  await trackedOpenSupermarketsFetch("https://example.test/success", {});
  await assert.rejects(trackedOpenSupermarketsFetch("https://example.test/failure", {}), /network error/);
  assert.deepEqual(await getOpenSupermarketsUsage(), { total: 2, startedAt });
});
