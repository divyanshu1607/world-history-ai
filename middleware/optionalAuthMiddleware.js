const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Unlike protect(), this middleware treats a missing/expired cookie as
// an anonymous visitor. It is intended for the /api/auth/me bootstrap call.
module.exports = async function optionalProtect(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ")
    ? header.slice(7)
    : req.cookies?.token;

  req.user = null;
  if (!token || !process.env.JWT_SECRET) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select("_id name email profileImage");
  } catch {
    // A stale cookie should not prevent the login screen from loading.
    req.user = null;
  }

  return next();
};
