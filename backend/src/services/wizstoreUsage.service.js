import { createHash } from "node:crypto";
import mongoose from "mongoose";

const schema = new mongoose.Schema({
  keyHash: { type: String, required: true },
  basket: { type: Boolean, required: true },
  day: { type: String, required: true },
  at: { type: Date, required: true, expires: 60 * 60 * 24 * 62 },
});
schema.index({ keyHash: 1, day: 1 });
const Usage = mongoose.models.WizstoreUsage || mongoose.model("WizstoreUsage", schema);
const keyHash = () => createHash("sha256").update(process.env.WIZSTORE_API_KEY).digest("hex");
const israelDay = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

export async function recordWizstoreRequest(path) {
  // Standalone service tests do not connect to MongoDB; the application does.
  if (mongoose.connection.readyState !== 1) return;
  const at = new Date();
  await Usage.create({ keyHash: keyHash(), basket: path === "/basket", day: israelDay(at), at });
}

export async function getWizstoreUsage(now = new Date()) {
  if (!process.env.WIZSTORE_API_KEY) return null;
  const day = israelDay(now);
  const filter = { keyHash: keyHash() };
  const [today, monthBaskets, hourBaskets] = await Promise.all([
    Usage.countDocuments({ ...filter, day }),
    Usage.countDocuments({ ...filter, basket: true, day: { $gte: `${day.slice(0, 7)}-01`, $lte: day } }),
    Usage.countDocuments({ ...filter, basket: true, at: { $gt: new Date(now.getTime() - 3600000), $lte: now } }),
  ]);
  return { today, dailyRemaining: Math.max(0, 1000 - today), monthBaskets, hourBaskets, hourlyRemaining: Math.max(0, 30 - hourBaskets) };
}
