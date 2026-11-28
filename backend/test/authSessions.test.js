import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import AuthSession from "../src/models/AuthSession.js";
import { createSession, rotateSession, revokeSession, readRefreshToken } from "../src/services/authSessions.js";
import { signToken } from "../src/utils/jwt.js";

test("refresh sessions store hashes, rotate once, and can be revoked", async (t) => {
  let record;
  const digest = (value) => crypto.createHash("sha256").update(value).digest("hex");
  t.mock.method(AuthSession, "create", async (data) => (record = { ...data, _id: "session-id" }));
  t.mock.method(AuthSession, "findOneAndUpdate", async (filter, update) => {
    if (record.tokenHash !== filter.tokenHash || record.expiresAt <= filter.expiresAt.$gt || record.absoluteExpiresAt <= filter.absoluteExpiresAt.$gt) return null;
    record.tokenHash = update[0].$set.tokenHash;
    record.expiresAt = new Date(Math.min(record.absoluteExpiresAt, update[0].$set.expiresAt.$min[1]));
    return record;
  });
  t.mock.method(AuthSession, "deleteOne", async ({ tokenHash }) => {
    if (record?.tokenHash === tokenHash) record = null;
  });
  let cookie;
  const res = { cookie: (name, value, options) => { cookie = { name, value, options }; } };
  await createSession({ _id: "user-id" }, res);
  const original = cookie.value;
  assert.equal(record.tokenHash, digest(original));
  assert.equal(cookie.options.httpOnly, true);
  assert.equal(readRefreshToken({ headers: { cookie: `refresh_token=${original}` } }), original);
  const req = { headers: { cookie: `refresh_token=${original}` } };
  assert.ok(await rotateSession(req, res));
  assert.notEqual(cookie.value, original);
  assert.equal(record.tokenHash, digest(cookie.value));
  assert.equal(await rotateSession(req, res), null);
  await revokeSession({ headers: { cookie: `refresh_token=${cookie.value}` } });
  assert.equal(record, null);
});

test("access tokens contain a session ID and expire after 15 minutes", () => {
  const previous = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret";
  try {
    const payload = jwt.verify(signToken({ _id: "user-id" }, { _id: "session-id" }), process.env.JWT_SECRET);
    assert.equal(payload.sid, "session-id");
    assert.equal(payload.exp - payload.iat, 15 * 60);
  } finally {
    if (previous === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous;
  }
});
