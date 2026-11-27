const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const User = require("../models/User");

const RESET_TTL_MS = 15 * 60 * 1000;
const BCRYPT_MAX_BYTES = 72;

function validEmail(email) {
  return typeof email === "string" && email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function validatePassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  if (Buffer.byteLength(password, "utf8") > BCRYPT_MAX_BYTES) {
    return "Password must be no longer than 72 UTF-8 bytes.";
  }
  return null;
}

function makeToken(userId) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    const error = new Error("JWT_SECRET must contain at least 32 characters.");
    error.statusCode = 503;
    throw error;
  }
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

function sendAuth(res, user, status = 200) {
  const token = makeToken(user._id);
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return res.status(status).json({
    success: true,
    message: "Authentication successful",
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      profileImage: user.profileImage || "",
    },
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
  }[char]));
}

function getFrontendUrl() {
  const fallback = `http://localhost:${process.env.PORT || 5000}`;
  let parsed;
  try {
    parsed = new URL(process.env.FRONTEND_URL || fallback);
  } catch {
    const error = new Error("FRONTEND_URL must be a valid absolute URL.");
    error.statusCode = 503;
    throw error;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    const error = new Error("FRONTEND_URL must use HTTP or HTTPS.");
    error.statusCode = 503;
    throw error;
  }
  if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") {
    const error = new Error("FRONTEND_URL must use HTTPS in production.");
    error.statusCode = 503;
    throw error;
  }
  return parsed.origin;
}

function createSmtpTransporter() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, "");
  if (!host || !user || !pass) return null;

  const port = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    const error = new Error("SMTP_PORT must be a valid TCP port.");
    error.statusCode = 503;
    throw error;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    tls: { minVersion: "TLSv1.2" },
  });
}

async function sendResetEmail({ to, name, resetURL }) {
  const subject = "Historical Archives - Password Reset";
  const safeName = escapeHtml(name);
  const text = `Hello ${name},\n\nWe received a request to reset your Historical Archives password.\n\nUse this link within 15 minutes:\n${resetURL}\n\nIf you did not request this, ignore this email.`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:550px;margin:auto;padding:30px;color:#333;border:1px solid #eee;border-radius:12px">
      <h2>Historical Archives</h2>
      <h3>Password Reset Request</h3>
      <p>Hello ${safeName},</p>
      <p>We received a request to reset your password. Use the button below within 15 minutes.</p>
      <p><a href="${resetURL}" style="display:inline-block;background:#7558d8;color:#fff;padding:13px 22px;text-decoration:none;border-radius:8px">Reset Password</a></p>
      <p>If you did not request this reset, you can safely ignore this email.</p>
      <hr><small>Historical Archives Team</small>
    </div>`;

  // Render Free instances block SMTP submission ports 25, 465 and 587.
  // Prefer Resend's HTTPS API (port 443) so password reset works on Free.
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const from = process.env.EMAIL_FROM?.trim() || "Historical Archives <onboarding@resend.dev>";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(15000),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.message || payload.name || `Resend API returned HTTP ${response.status}.`);
      error.statusCode = response.status === 401 || response.status === 403 ? 503 : 502;
      error.providerCode = payload.name || payload.statusCode || response.status;
      throw error;
    }
    return payload;
  }

  // SMTP remains available for local development or paid hosting that permits it.
  const transporter = createSmtpTransporter();
  if (!transporter) {
    const error = new Error("Email is not configured. Add RESEND_API_KEY (recommended on Render Free) or valid SMTP settings.");
    error.statusCode = 503;
    throw error;
  }

  await transporter.verify();
  return transporter.sendMail({
    from: process.env.SMTP_FROM?.trim() || process.env.SMTP_USER.trim(),
    to,
    subject,
    text,
    html,
  });
}

exports.register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    if (typeof name !== "string" || !name.trim() || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required." });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!validEmail(normalizedEmail)) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }
    if (name.trim().length > 80) {
      return res.status(400).json({ message: "Name cannot exceed 80 characters." });
    }
    const passwordError = validatePassword(password);
    if (passwordError) return res.status(400).json({ message: passwordError });
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      return res.status(503).json({ message: "JWT_SECRET is missing or invalid in the deployment environment." });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
    });
    return sendAuth(res, user, 201);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Email already registered. Please login." });
    }
    return next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || typeof password !== "string" || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!validEmail(normalizedEmail)) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }
    const user = await User.findOne({ email: normalizedEmail }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }
    return sendAuth(res, user);
  } catch (error) {
    return next(error);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!validEmail(email)) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }

    const genericResponse = {
      success: true,
      message: "If an account exists with this email, password reset instructions will be sent.",
    };
    const user = await User.findOne({ email });
    if (!user) return res.status(200).json(genericResponse);

    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");
    const resetURL = `${getFrontendUrl()}/#resetToken=${resetToken}`;

    // Save before sending so a recipient cannot open the link before MongoDB
    // knows about it. If delivery fails, immediately remove the token.
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          resetPasswordToken: hashedToken,
          resetPasswordExpires: new Date(Date.now() + RESET_TTL_MS),
        },
      },
    );

    try {
      await sendResetEmail({ to: user.email, name: user.name, resetURL });
    } catch (emailError) {
      await User.updateOne(
        { _id: user._id },
        { $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 } },
      );
      console.error("[PASSWORD RESET EMAIL FAILED]", {
        message: emailError.message,
        code: emailError.code,
        providerCode: emailError.providerCode,
        command: emailError.command,
        responseCode: emailError.responseCode,
      });
      const error = new Error("The password-reset email could not be sent. Check the email provider settings and try again.");
      error.statusCode = 503;
      error.exposeMessage = true;
      return next(error);
    }

    return res.status(200).json(genericResponse);
  } catch (error) {
    return next(error);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(400).json({ message: "Password reset link is invalid or has expired. Please request a new one." });
    }
    const passwordError = validatePassword(password);
    if (passwordError) return res.status(400).json({ message: passwordError });

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const hashedPassword = await bcrypt.hash(password, 12);

    // Atomic match-and-consume: one reset token can succeed only once.
    const user = await User.findOneAndUpdate(
      {
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: new Date() },
      },
      {
        $set: { password: hashedPassword },
        $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 },
      },
      { new: true, runValidators: true },
    );

    if (!user) {
      return res.status(400).json({ message: "Password reset link is invalid or has expired. Please request a new one." });
    }
    return res.status(200).json({
      success: true,
      message: "Password reset successfully. Please login with your new password.",
    });
  } catch (error) {
    return next(error);
  }
};

exports.logout = (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  return res.json({ success: true, message: "Logged out successfully." });
};

exports.me = (req, res) => {
  return res.json({ success: true, authenticated: Boolean(req.user), user: req.user || null });
};
