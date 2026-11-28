import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { getWizstoreUsage } from "../src/services/wizstoreUsage.service.js";

test("usage uses Israel's calendar day and month and clamps estimated remaining quota", async (t) => {
  const original = process.env.WIZSTORE_API_KEY;
  process.env.WIZSTORE_API_KEY = "usage-test-key";
  t.after(() => { if (original === undefined) delete process.env.WIZSTORE_API_KEY; else process.env.WIZSTORE_API_KEY = original; });
  const filters = [];
  t.mock.method(mongoose.models.WizstoreUsage, "countDocuments", async (filter) => {
    filters.push(filter);
    return filter.at ? 31 : filter.basket ? 42 : 1001;
  });
  const result = await getWizstoreUsage(new Date("2026-11-30T22:30:00Z"));
  assert.deepEqual(result, { today: 1001, dailyRemaining: 0, monthBaskets: 42, hourBaskets: 31, hourlyRemaining: 0 });
  assert.equal(filters[0].day, "2026-12-01");
  assert.deepEqual(filters[1].day, { $gte: "2026-12-01", $lte: "2026-12-01" });
  assert.equal(filters[2].at.$gt.toISOString(), "2026-11-30T21:30:00.000Z");
  assert.notEqual(filters[0].keyHash, "usage-test-key");
});
