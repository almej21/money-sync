import mongoose from "mongoose";

const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  total: { type: Number, default: 0 },
  startedAt: { type: Date, required: true },
}, { versionKey: false });
const Usage = mongoose.models.OpenSupermarketsUsage || mongoose.model("OpenSupermarketsUsage", schema);
const COUNTER_ID = "all-requests";

export async function recordOpenSupermarketsRequest() {
  if (mongoose.connection.readyState !== 1) return;
  try {
    await Usage.updateOne({ _id: COUNTER_ID }, { $inc: { total: 1 }, $setOnInsert: { startedAt: new Date() } }, { upsert: true });
  } catch (error) {
    console.error("[OPEN SUPERMARKETS] Could not record API request", error.message);
  }
}

export async function getOpenSupermarketsUsage() {
  const usage = await Usage.findById(COUNTER_ID).lean();
  return { total: usage?.total || 0, startedAt: usage?.startedAt || null };
}

export async function trackedOpenSupermarketsFetch(url, options) {
  await recordOpenSupermarketsRequest();
  return fetch(url, options);
}
