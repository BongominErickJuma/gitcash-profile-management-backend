/**
 * Authentication Middleware (MySQL Version)
 * Handles JWT token verification and user authentication
 */

const JWTUtils = require('../utils/jwt');
const ApiResponse = require('../utils/response');
const { asyncHandler } = require('./errorHandler.middleware');
const { queryOne } = require('../config/db.config.js');

/**
 * Authenticate requests using JWT
 */
const authenticate = asyncHandler(async (req, res, next) => {
  try {
    const token = JWTUtils.extractTokenFromHeader(req);

    if (!token) {
      return ApiResponse.unauthorized(res, 'Access token required');
    }

    const decoded = JWTUtils.verifyAccessToken(token);

    const user = await queryOne(
      `SELECT id, email, role, profile_completed, deleted_at
       FROM users
       WHERE id = ? LIMIT 1`,
      [decoded.id]
    );

    if (!user) {
      return ApiResponse.unauthorized(res, 'User not found');
    }

    if (user.deleted_at) {
      return ApiResponse.forbidden(res, 'Account is deactivated');
    }

    req.user = user;
    req.tokenPayload = decoded;

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return ApiResponse.unauthorized(res, 'Invalid token');
    }

    if (error.name === 'TokenExpiredError') {
      return ApiResponse.unauthorized(res, 'Token expired');
    }

    throw error;
  }
});

/**
 * Require specific role(s)
 */
const requireRole = roles => {
  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      return ApiResponse.unauthorized(res, 'Authentication required');
    }

    const allowedRoles = Array.isArray(roles) ? roles : [roles];

    if (!allowedRoles.includes(req.user.role)) {
      return ApiResponse.forbidden(
        res,
        `Access denied. Required role: ${allowedRoles.join(' or ')}`
      );
    }

    next();
  });
};

/**
 * Require admin role
 */
const requireAdmin = requireRole('admin');

/**
 * Optional authentication
 */
const optionalAuth = asyncHandler(async (req, res, next) => {
  try {
    const token = JWTUtils.extractTokenFromHeader(req);
    if (!token) return next();

    const decoded = JWTUtils.verifyAccessToken(token);

    const [rows] = await pool.execute(
      `SELECT id, email, role, profile_completed, deleted_at
       FROM users
       WHERE id = ? LIMIT 1`,
      [decoded.id]
    );

    if (rows.length > 0 && !rows[0].deleted_at) {
      req.user = rows[0];
      req.tokenPayload = decoded;
    }

    next();
  } catch (err) {
    next(); // ignore token errors
  }
});

/**
 * Require completed profile
 */
const requireCompleteProfile = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    return ApiResponse.unauthorized(res, 'Authentication required');
  }

  if (!req.user.profile_completed) {
    return ApiResponse.forbidden(
      res,
      'Please complete your profile before accessing this feature',
      {
        profileUrl: '/profile'
      }
    );
  }

  next();
});

/**
 * Require resource ownership or admin
 */
const requireOwnershipOrAdmin = (resourceUserField = 'user_id') => {
  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      return ApiResponse.unauthorized(res, 'Authentication required');
    }

    if (req.user.role === 'admin') {
      return next();
    }

    const resource = req.resource || req.document || req.item;

    if (!resource) {
      return ApiResponse.error(
        res,
        'Resource not found for ownership check',
        500
      );
    }

    const resourceUserId = String(resource[resourceUserField]);
    const currentUserId = String(req.user.id);

    if (resourceUserId !== currentUserId) {
      return ApiResponse.forbidden(
        res,
        'Access denied. You can only access your own resources'
      );
    }

    next();
  });
};

/**
 * Rate limit per authenticated user
 */
const authRateLimit = (windowMs = 15 * 60 * 1000, max = 100) => {
  const attempts = new Map();

  return asyncHandler(async (req, res, next) => {
    const userId = req.user?.id?.toString() || req.ip;
    const now = Date.now();
    const windowStart = now - windowMs;

    if (attempts.has(userId)) {
      const validAttempts = attempts
        .get(userId)
        .filter(time => time > windowStart);
      attempts.set(userId, validAttempts);
    }

    const currentAttempts = attempts.get(userId) || [];

    if (currentAttempts.length >= max) {
      return ApiResponse.error(res, 'Rate limit exceeded', 429, {
        retryAfter: Math.ceil((currentAttempts[0] + windowMs - now) / 1000)
      });
    }

    currentAttempts.push(now);
    attempts.set(userId, currentAttempts);

    next();
  });
};

module.exports = {
  authenticate,
  requireRole,
  requireAdmin,
  optionalAuth,
  requireCompleteProfile,
  requireOwnershipOrAdmin,
  authRateLimit
};
