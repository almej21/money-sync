import test from "node:test";
import assert from "node:assert/strict";
import { prepareMaxWorkbookRows } from "../src/services/maxWorkbookImport.js";
const row = { date: "2026-12-01", description: "Shop", account_id: "1234", original_amount: "20", original_currency: "₪", charged_amount: null, status: "pending" };
test("identity survives pending becoming posted and preserves amount updates", () => {
  const a = prepareMaxWorkbookRows([row]).rows[0];
  const b = prepareMaxWorkbookRows([{...row, status:"posted", charged_amount:"21", charged_currency:"₪", charge_date:"2027-01-03"}]).rows[0];
  assert.equal(a.key, b.key); assert.equal(b.amount, 21); assert.equal(b.status, "posted");
});
test("ambiguous identical purchases are reported instead of merged", () => {
  const result = prepareMaxWorkbookRows([row, row]);
  assert.equal(result.ambiguous, 2); assert.equal(result.rows.length, 0);
});
test("rejects invalid dates and unconvertible foreign pending amounts", () => {
  assert.throws(() => prepareMaxWorkbookRows([{...row, date:"2026-02-30"}]));
  assert.throws(() => prepareMaxWorkbookRows([{...row, original_currency:"$"}]));
});
