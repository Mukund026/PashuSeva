function errorHandler(err, req, res, next) {
  // eslint-disable-line no-unused-vars
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: details[0] || 'Validation failed',
      errors: details
    });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${field}`
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'identifier'}`
    });
  }

  const status = err.statusCode || 500;
  const message = status >= 500 ? 'Internal Server Error' : err.message;
  if (status >= 500) {
    console.error(err);
  }

  return res.status(status).json({
    success: false,
    message
  });
}

module.exports = { errorHandler };
