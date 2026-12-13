import crypto from "node:crypto";
import Expense from "../models/Expense.js";
import Household from "../models/Household.js";
import { prepareMaxWorkbookRows } from "../services/maxWorkbookImport.js";
import { buildHouseholdConnectionVisibilityMap, resolveExpenseVisibilityForConnection } from "../services/expenseVisibility.js";
import { normalizeExpenseCategory } from "../utils/categoryNormalization.js";

// POST /api/bank/credentials/:connectionId/max-workbook: manager session required.
export async function importMaxWorkbook(req, res, next) {
  if ((req.user.role || "manager") !== "manager") return res.status(403).json({ message: "Only household managers can import bank transactions" });
  let parsed;
  try {
    parsed = prepareMaxWorkbookRows(req.body?.transactions);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
  const householdId = req.user.householdId;
  const connectionId = req.params.connectionId;
  const household = await Household.findById(householdId).lean();
  const connection = household?.bankConnections?.find((c) => String(c._id) === connectionId && c.companyId === "max");
  if (!connection) return res.status(404).json({ message: "MAX connection not found" });
  const lockOwner = `max-workbook:${crypto.randomUUID()}`;
  const now = new Date();
  const lock = await Household.findOneAndUpdate(
    { _id: householdId, $or: [{ "bankSync.lockUntil": { $exists: false } }, { "bankSync.lockUntil": null }, { "bankSync.lockUntil": { $lte: now } }] },
    {
      $set: {
        "bankSync.lockUntil": new Date(now.getTime() + 10 * 60 * 1000),
        "bankSync.lockOwner": lockOwner,
        "bankSync.lastStartedAt": now,
        "bankSync.lastReason": "max_workbook_import",
      },
    },
    { new: true },
  );
  if (!lock) return res.status(409).json({ message: "A bank sync is already running" });
  const result = { imported: 0, updated: 0, unchanged: 0, ambiguous: parsed.ambiguous, total: req.body.transactions.length };
  try {
    const visibilityMap = buildHouseholdConnectionVisibilityMap(household);
    for (const row of parsed.rows) {
      const scope = { householdId, sourceCompanyId: "max", sourceConnectionKey: connectionId };
      let matches = await Expense.find({ ...scope, maxWorkbookKey: row.key })
        .limit(2)
        .lean();
      if (!matches.length) {
        const midnight = new Date(`${row.date}T00:00:00.000Z`);
        const start = new Date(midnight.getTime() - 86400000);
        const end = new Date(midnight.getTime() + 2 * 86400000);
        matches = await Expense.find({
          ...scope,
          sourceAccountId: row.accountId,
          transactionType: row.transactionType,
          date: { $gte: start, $lt: end },
          amount: { $in: [row.amount, row.originalAmount] },
          $or: [{ merchant: row.description }, { description: row.description }],
          $and: [{ $or: [{ maxWorkbookKey: "" }, { maxWorkbookKey: { $exists: false } }] }],
        })
          .limit(10)
          .lean();
        const jerusalemDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" });
        matches = matches.filter((candidate) => candidate.date && jerusalemDay.format(new Date(candidate.date)) === row.date);
      }
      if (matches.length > 1) {
        result.ambiguous++;
        continue;
      }
      const existing = matches[0];
      if (existing?.status === "posted" && row.status === "pending") {
        result.unchanged++;
        continue;
      }
      const visibility = resolveExpenseVisibilityForConnection({
        sourceConnectionKey: connectionId,
        sourceAccountId: row.accountId,
        connectionVisibilityMap: visibilityMap,
        fallbackOwnerUserId: req.user._id,
      });
      const fields = {
        maxWorkbookKey: row.key,
        status: row.status,
        amount: row.amount,
        processedDate: row.chargeDate ? new Date(`${row.chargeDate}T00:00:00.000Z`) : null,
        sourceCompanyId: "max",
        sourceConnectionKey: connectionId,
        sourceAccountId: row.accountId,
        transactionType: row.transactionType,
        ...visibility,
      };
      if (existing) {
        if (!existing.isUserAltered) {
          fields.description = row.description;
          fields.category = normalizeExpenseCategory(row.category, "Imported");
          fields.merchant = row.description;
        }
        await Expense.updateOne({ _id: existing._id }, { $set: fields });
        result.updated++;
      } else {
        await Expense.create({
          ...fields,
          householdId,
          source: "israeli-bank-scrapers",
          externalId: `max-workbook:${row.key}`,
          dedupKey: crypto.createHash("sha256").update(`max-workbook:${row.key}`).digest("hex"),
          date: new Date(`${row.date}T00:00:00.000Z`),
          currency: "₪",
          description: row.description,
          merchant: row.description,
          category: normalizeExpenseCategory(row.category, "Imported"),
          notes: row.notes,
          createdBy: req.user._id,
          editedBy: req.user._id,
        });
        result.imported++;
      }
    }
    return res.json(result);
  } catch (error) {
    return next(error);
  } finally {
    await Household.updateOne(
      { _id: householdId, "bankSync.lockOwner": lockOwner },
      {
        $set: {
          "bankSync.lockUntil": new Date(0),
          "bankSync.lockOwner": "",
          "bankSync.lastCompletedAt": new Date(),
          "bankSync.lastReason": "max_workbook_import",
        },
      },
    );
  }
}
