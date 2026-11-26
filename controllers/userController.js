const bcrypt = require("bcryptjs");
const User = require("../models/User");
exports.profile = (req, res) => res.json({ user: req.user });
exports.updateProfile = async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) return res.status(400).json({ message: "Name is required." });
    const user = await User.findByIdAndUpdate(req.user._id, { name: name.slice(0, 80) }, { new: true }).select("_id name email profileImage");
    res.json({ user });
  } catch (e) { next(e); }
};
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select("+password");
    if (!currentPassword || !(await bcrypt.compare(currentPassword, user.password))) return res.status(400).json({ message: "Current password is incorrect." });
    if (!newPassword || newPassword.length < 8) return res.status(400).json({ message: "New password must be at least 8 characters." });
    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();
    res.json({ message: "Password updated. Please log in again if you use another device." });
  } catch (e) { next(e); }
};
