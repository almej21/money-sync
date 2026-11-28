import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AuthSession from "../models/AuthSession.js";

export async function requireAuth(req, res, next) {
  try {
    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Unauthorized" });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.sid) return res.status(401).json({ message: "Invalid token" });
    const session = await AuthSession.exists({ _id: decoded.sid, userId: decoded.sub, expiresAt: { $gt: new Date() }, absoluteExpiresAt: { $gt: new Date() } });
    if (!session) return res.status(401).json({ message: "Invalid token" });
    const user = await User.findById(decoded.sub);
    if (!user) return res.status(401).json({ message: "User not found" });

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}
