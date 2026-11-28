import jwt from "jsonwebtoken";

export function signToken(user, session) {
  return jwt.sign(
    { sub: user._id.toString(), householdId: user.householdId?.toString(), sid: session._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );
}
