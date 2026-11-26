const jwt = require("jsonwebtoken");
const User = require("../models/User");
module.exports = async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : req.cookies?.token;
    if (!token) return res.status(401).json({ message: "Please log in to continue." });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("_id name email profileImage");
    if (!user) return res.status(401).json({ message: "Account not found." });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Your session is invalid or expired. Please log in again." });
  }
};
