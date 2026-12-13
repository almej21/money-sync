import crypto from "node:crypto";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = new Set(["₪", "$", "€", "ILS", "USD", "EUR"]);

function dateOnly(value, required = false) {
  if (value == null || value === "") {
    if (required) throw new Error("Transaction date is required");
    return null;
  }
  if (typeof value !== "string" || !DATE.test(value)) throw new Error("Invalid transaction date");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error("Invalid transaction date");
  return value;
}

function money(value, required = false) {
  if (value == null || value === "") {
    if (required) throw new Error("Original amount is required");
    return null;
  }
  const raw = String(value);
  if (!/^-?\d{1,10}(?:\.\d{1,2})?$/.test(raw)) throw new Error("Invalid transaction amount");
  return Number(raw);
}

function shortText(value, max = 256) {
  if (value == null) return "";
  if (typeof value !== "string" || value.length > max) throw new Error("Invalid transaction text");
  return value.trim().replace(/\s+/g, " ");
}

export function prepareMaxWorkbookRows(input) {
  if (!Array.isArray(input) || input.length > 5000) throw new Error("Expected at most 5000 transactions");
  const rows = input.map((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("Invalid transaction row");
    const date = dateOnly(row.date, true);
    const description = shortText(row.description);
    const accountId = shortText(row.account_id, 4);
    const originalAmount = money(row.original_amount, true);
    const chargedAmount = money(row.charged_amount);
    const originalCurrency = shortText(row.original_currency, 8);
    const chargedCurrency = shortText(row.charged_currency, 8);
    const status = row.status;
    if (!description || !/^\d{4}$/.test(accountId) || !CURRENCY.has(originalCurrency) ||
        (chargedCurrency && !CURRENCY.has(chargedCurrency)) || !["pending", "posted"].includes(status)) {
      throw new Error("Invalid transaction details");
    }
    const amount = chargedAmount ?? originalAmount;
    // Foreign currency pending items lack their eventual ILS amount; avoid recording a false ILS amount.
    if (chargedAmount == null && !["₪", "ILS"].includes(originalCurrency)) throw new Error("Pending foreign-currency amount is not yet available in ILS");
    if (chargedAmount != null && chargedCurrency && !["₪", "ILS"].includes(chargedCurrency)) throw new Error("Unsupported charge currency");
    const identity = JSON.stringify([date, description.toLocaleLowerCase("he-IL"), accountId, originalAmount.toFixed(2), originalCurrency]);
    return { key: crypto.createHash("sha256").update(identity).digest("hex"), date, description, accountId,
      amount: Math.abs(amount), originalAmount: Math.abs(originalAmount), transactionType: amount < 0 ? "return" : "expense", status,
      chargeDate: dateOnly(row.charge_date), category: shortText(row.category),
      rawType: shortText(row.transaction_type), notes: shortText(row.notes, 2000) };
  });
  const counts = new Map();
  for (const row of rows) counts.set(row.key, (counts.get(row.key) || 0) + 1);
  return { rows: rows.filter((row) => counts.get(row.key) === 1), ambiguous: rows.filter((row) => counts.get(row.key) > 1).length };
}
