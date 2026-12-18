import crypto from "crypto";
import AuthSession from "../models/AuthSession.js";

const IDLE_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_MS = 365 * 24 * 60 * 60 * 1000;
const COOKIE_NAME = "refresh_token";
const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");
const newToken = () => crypto.randomBytes(32).toString("hex");

function cookieOptions() {
  const secure =
    process.env.NODE_ENV === "production" ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/api/auth",
  };
}

export function readRefreshToken(req) {
  const cookie = String(req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));
  const token = cookie?.slice(COOKIE_NAME.length + 1) || "";
  return /^[a-f0-9]{64}$/.test(token) ? token : "";
}

function setCookie(res, token, expiresAt) {
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), expires: expiresAt });
}

export function clearRefreshCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

export async function createSession(user, res) {
  const token = newToken();
  const now = Date.now();
  const session = await AuthSession.create({
    userId: user._id,
    tokenHash: hash(token),
    expiresAt: new Date(now + IDLE_MS),
    absoluteExpiresAt: new Date(now + MAX_MS),
  });
  setCookie(res, token, session.expiresAt);
  return session;
}

export async function rotateSession(req, res) {
  const token = readRefreshToken(req);
  if (!token) return null;
  const now = new Date();
  const replacement = newToken();
  const session = await AuthSession.findOneAndUpdate(
    {
      tokenHash: hash(token),
      expiresAt: { $gt: now },
      absoluteExpiresAt: { $gt: now },
    },
    [
      {
        $set: {
          tokenHash: hash(replacement),
          expiresAt: {
            $min: ["$absoluteExpiresAt", new Date(now.getTime() + IDLE_MS)],
          },
        },
      },
    ],
    { new: true },
  );
  if (session) setCookie(res, replacement, session.expiresAt);
  return session;
}

export async function revokeSession(req) {
  const token = readRefreshToken(req);
  if (token) await AuthSession.deleteOne({ tokenHash: hash(token) });
}
