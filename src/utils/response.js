/**
 * Standardized API Response Utility
 * Provides consistent response formatting across all endpoints
 */

class ApiResponse {
  /**
   * Generate ISO timestamp
   * @returns {string}
   */
  static getTimestamp() {
    return new Date().toISOString();
  }

  /**
   * Send success response
   * @param {Object} res - Express response object
   * @param {Object} data - Response data
   * @param {string} message - Success message
   * @param {number} statusCode - HTTP status code (default: 200)
   */
  static success(
    res,
    data = {},
    message = 'Operation successful',
    statusCode = 200
  ) {
    // HTTP 204 must not return body
    if (statusCode === 204) {
      return res.status(204).send();
    }

    return res.status(statusCode).json({
      success: true,
      data,
      message,
      timestamp: this.getTimestamp()
    });
  }

  /**
   * Send 201 Created response
   * @param {Object} res - Express response object
   * @param {Object} data - Created resource
   * @param {string} message - Success message
   */
  static created(res, data, message = 'Resource created successfully') {
    return this.success(res, data, message, 201);
  }

  /**
   * Send error response
   * @param {Object} res - Express response object
   * @param {string} message - Error message
   * @param {number} statusCode - HTTP status code (default: 500)
   * @param {Object|null} details - Additional error details
   */
  static error(
    res,
    message = 'Internal server error',
    statusCode = 500,
    details = null
  ) {
    const response = {
      success: false,
      error: {
        code: this.getErrorCode(statusCode),
        message
      },
      timestamp: this.getTimestamp()
    };

    if (details) {
      response.error.details = details;
    }

    return res.status(statusCode).json(response);
  }

  /**
   * Send paginated response
   * @param {Object} res - Express response object
   * @param {Array} items - Data items
   * @param {Object} pagination - Pagination info
   * @param {string} message - Success message
   */
  static paginated(
    res,
    items = [],
    pagination = {},
    message = 'Data retrieved successfully'
  ) {
    const page = pagination.page || 1;
    const limit = pagination.limit || 1; // prevent divide-by-zero
    const total = pagination.total || 0;

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      data: {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      },
      message,
      timestamp: this.getTimestamp()
    });
  }

  /**
   * Send validation error response
   * @param {Object} res - Express response object
   * @param {Array} errors - Validation errors array
   */
  static validationError(res, errors = []) {
    return res.status(422).json({
      success: false,
      error: {
        code: 'ERR_VALIDATION',
        message: 'Validation failed',
        details: errors
      },
      timestamp: this.getTimestamp()
    });
  }

  /**
   * Send authentication error response
   * @param {Object} res - Express response object
   * @param {string} message - Error message
   */
  static unauthorized(res, message = 'Authentication required') {
    return res.status(401).json({
      success: false,
      error: {
        code: 'ERR_UNAUTHORIZED',
        message
      },
      timestamp: this.getTimestamp()
    });
  }

  /**
   * Send forbidden error response
   * @param {Object} res - Express response object
   * @param {string} message - Error message
   */
  static forbidden(res, message = 'Access denied') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'ERR_FORBIDDEN',
        message
      },
      timestamp: this.getTimestamp()
    });
  }

  /**
   * Send not found error response
   * @param {Object} res - Express response object
   * @param {string} message - Error message
   */
  static notFound(res, message = 'Resource not found') {
    return res.status(404).json({
      success: false,
      error: {
        code: 'ERR_NOT_FOUND',
        message
      },
      timestamp: this.getTimestamp()
    });
  }

  /**
   * Map HTTP status codes to internal error codes
   * @param {number} statusCode
   * @returns {string}
   */
  static getErrorCode(statusCode) {
    const errorCodes = {
      400: 'ERR_BAD_REQUEST',
      401: 'ERR_UNAUTHORIZED',
      403: 'ERR_FORBIDDEN',
      404: 'ERR_NOT_FOUND',
      409: 'ERR_CONFLICT',
      422: 'ERR_VALIDATION',
      429: 'ERR_RATE_LIMIT',
      500: 'ERR_INTERNAL_SERVER'
    };

    return errorCodes[statusCode] || 'ERR_UNKNOWN';
  }
}

module.exports = ApiResponse;
