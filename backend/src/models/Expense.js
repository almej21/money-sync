import mongoose from "mongoose";

const expenseSchema = new mongoose.Schema(
  {
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Household",
      required: true,
    },
    source: { type: String, default: "manual" },
    maxWorkbookKey: { type: String, default: "" },
    externalId: { type: String },
    sourceCompanyId: { type: String, default: "" },
    sourceConnectionKey: { type: String, default: "" },
    sourceAccountId: { type: String, default: "" },
    sourceAccountName: { type: String, default: "" },
    sourceTransactionType: { type: String, default: "normal" },
    processedDate: { type: Date, default: null },
    installmentNumber: { type: Number, default: null },
    installmentTotal: { type: Number, default: null },
    isInstallmentCharged: { type: Boolean, default: null },
    dedupKey: { type: String, default: "" },
    visibilityScope: {
      type: String,
      enum: ["shared", "private"],
      default: "shared",
    },
    visibleToUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    date: { type: Date, required: true },
    amount: { type: Number, required: true },
    transactionType: {
      type: String,
      enum: ["expense", "return"],
      default: "expense",
    },
    status: {
      type: String,
      enum: ["posted", "pending"],
      default: "posted",
    },
    currency: { type: String, default: "₪" },
    description: { type: String, required: true },
    merchant: { type: String },
    category: { type: String, default: "Uncategorized" },
    notes: { type: String, default: "" },
    tags: [{ type: String }],
    isReviewed: { type: Boolean, default: false },
    isUserAltered: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    editedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

expenseSchema.index({ householdId: 1, date: -1 });
expenseSchema.index({ householdId: 1, visibilityScope: 1, visibleToUserId: 1 });
expenseSchema.index({ householdId: 1, updatedAt: 1, _id: 1 });
expenseSchema.index({ householdId: 1, externalId: 1 }, { unique: false });
expenseSchema.index(
  { householdId: 1, source: 1, externalId: 1, sourceConnectionKey: 1 },
  { unique: false },
);
expenseSchema.index(
  { householdId: 1, source: 1, sourceConnectionKey: 1, dedupKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      dedupKey: { $exists: true, $ne: "" },
    },
  },
);

export default mongoose.model("Expense", expenseSchema);
