/**
 * JWT Utility Functions (MySQL Version)
 * Handles JWT generation and verification
 */

const jwt = require('jsonwebtoken');

class JWTUtils {
  /**
   * Generate access token
   * @param {Object} user - User object from DB
   * @returns {string} JWT access token
   */
  static generateAccessToken(user) {
    const payload = {
      id: user.id, // ✅ Must match authenticate middleware
      email: user.email,
      role: user.role
    };

    return jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRE || '7d',
      audience: 'gitcash-api'
    });
  }

  /**
   * Verify access token
   * @param {string} token
   * @returns {Object} Decoded payload
   */
  static verifyAccessToken(token) {
    return jwt.verify(token, process.env.JWT_SECRET, {
      audience: 'gitcash-api'
    });
  }

  /**
   * Extract Bearer token from header
   * @param {Object} req
   * @returns {string|null}
   */
  static extractTokenFromHeader(req) {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }

    return null;
  }
}

module.exports = JWTUtils;
