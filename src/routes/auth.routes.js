/**
 * Authentication Routes
 * Handles user authentication endpoints
 */

const express = require('express');
const router = express.Router();

// Import controllers and middleware
const authController = require('../controllers/auth.controller');
// const {
//   authenticate,
//   optionalAuth
// } = require('../middlewares/auth.middleware');

const {
  validateLogin,
  validateSignup,
  validateForgotPassword,
  validateResetPassword
} = require('../middlewares/validation.middleware');

const authRateLimit = (req, res, next) => next();
rdResetRateLimit = (req, res, next) => next();

/**
 * POST /api/auth/login
 * User login endpoint
 */
router.post(
  '/login',
  authRateLimit,
  validateLogin,
  authController.sendLoginOTP
);

/**
 * POST /api/auth/login
 * User login endpoint
 */
router.post('/verify-login-otp', authController.verifyLoginOTP);

/**
 * POST /api/auth/signup
 * User signup endpoint
 */

router.post('/signup', validateSignup, authController.signUp);

/**
 * POST /api/auth/verify-otp
 * User verify OTP endpoint
 */

router.post('/verify-otp', authController.verifySignUpOTP);

/**
 * POST /api/auth/resendOTP
 * User resend otp endpoint
 */

router.post('/resend-otp', authController.resendSignUpOTP);

module.exports = router;
