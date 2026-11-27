module.exports = (err, req, res, next) => {
  const status = err.statusCode ||
    (err.name === "ValidationError" || err.name === "CastError" ? 400 :
      err.code === 11000 ? 409 : 500);

  console.error("[API ERROR]", {
    method: req.method,
    path: req.originalUrl,
    status,
    message: err.message,
    code: err.code,
    providerCode: err.providerCode,
    command: err.command,
  });

  const message = status >= 500
    ? (err.exposeMessage || status === 503
        ? err.message
        : "Something went wrong on the server.")
    : err.message;

  return res.status(status).json({
    success: false,
    message: message || "Something went wrong.",
  });
};
