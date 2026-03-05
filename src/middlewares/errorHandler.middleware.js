/**
 * Global Error Handling Middleware (MySQL Version)
 */

const ApiResponse = require('../utils/response');

/**
 * Global error handler with logging
 */
const errorHandlerWithLogging = (err, req, res, next) => {
  // Log error details
  console.error(`Error occurred on ${req.method} ${req.path}:`, {
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    user: req.user?.id || 'anonymous',
    ip: req.ip || req.connection?.remoteAddress,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  });

  /**
   * ============================
   * JWT Errors
   * ============================
   */
  if (err.name === 'JsonWebTokenError') {
    return ApiResponse.unauthorized(res, 'Invalid token');
  }

  if (err.name === 'TokenExpiredError') {
    return ApiResponse.unauthorized(res, 'Token expired');
  }

  /**
   * ============================
   * MySQL Duplicate Entry Error
   * ============================
   * ER_DUP_ENTRY = 1062
   */
  if (err.code === 'ER_DUP_ENTRY') {
    // Extract field name from error message
    const match = err.sqlMessage.match(/for key '(.+?)'/);
    const field = match ? match[1] : 'Field';

    return ApiResponse.error(res, `${field} already exists`, 409);
  }

  /**
   * ============================
   * MySQL Connection Errors
   * ============================
   */
  if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST') {
    return ApiResponse.error(res, 'Database connection failed', 503);
  }

  /**
   * ============================
   * Multer File Upload Errors
   * ============================
   */
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return ApiResponse.error(res, 'File too large', 413);
    }

    return ApiResponse.error(res, `File upload error: ${err.message}`, 400);
  }

  /**
   * ============================
   * Rate Limit Errors
   * ============================
   */
  if (err.status === 429) {
    return ApiResponse.error(
      res,
      'Too many requests, please try again later',
      429,
      {
        retryAfter: err.retryAfter || 60
      }
    );
  }

  /**
   * ============================
   * Validation Errors (manual/custom)
   * ============================
   */
  if (err.statusCode === 400) {
    return ApiResponse.error(res, err.message, 400);
  }

  /**
   * ============================
   * Default Internal Error
   * ============================
   */
  const message =
    process.env.NODE_ENV === 'development'
      ? err.message
      : 'Something went wrong on our end';

  return ApiResponse.error(res, message, err.statusCode || 500);
};

/**
 * Handle 404 Not Found
 */
const handleNotFound = (req, res) => {
  ApiResponse.notFound(res, `Route ${req.method} ${req.originalUrl} not found`);
};

/**
 * Async error wrapper
 */
const asyncHandler = fn => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

module.exports = {
  errorHandlerWithLogging,
  handleNotFound,
  asyncHandler
};
