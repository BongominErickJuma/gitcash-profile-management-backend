/**
 * Validation Middleware (MySQL Version)
 * Input validation using express-validator
 */

const { body, param, query } = require('express-validator');
const ApiResponse = require('../utils/response');

/**
 * Middleware to validate profile completion
 */
const validateProfileCompletion = (req, res, next) => {
  if (!req.user) {
    return ApiResponse.error(res, 'Authentication required', 401);
  }

  if (!req.user.profile_completed) {
    return ApiResponse.error(
      res,
      'Profile must be completed before performing this action.',
      400
    );
  }

  next();
};

/**
 * Login validation
 */
const validateLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),

  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),

  body('rememberMe')
    .optional()
    .isBoolean()
    .withMessage('Remember me must be a boolean value')
];

/**
 * Signup validation
 */

const validateSignup = [
  body('fullname')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),

  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),

  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/[A-Z]/)
    .withMessage('Password must contain at least one uppercase letter')
    .matches(/[0-9]/)
    .withMessage('Password must contain at least one number'),

  body('role')
    .optional()
    .isIn(['user', 'developer', 'business'])
    .withMessage('Invalid role selected'),

  body('phone_full')
    .optional()
    .isMobilePhone()
    .withMessage('Invalid phone number'),

  body('companyName')
    .if(body('role').equals('business'))
    .notEmpty()
    .withMessage('Company name is required for business accounts')
    .isLength({ max: 150 })
    .withMessage('Company name cannot exceed 150 characters'),

  // 🔒 Terms of Service (REQUIRED + must be true)
  body('terms')
    .exists()
    .withMessage('You must accept the Terms of Service')
    .isBoolean()
    .withMessage('Invalid terms acceptance value')
    .custom(value => value === true)
    .withMessage('You must accept the Terms of Service'),

  // 🔒 Privacy Policy (REQUIRED + must be true)
  body('privacy')
    .exists()
    .withMessage('You must accept the Privacy Policy')
    .isBoolean()
    .withMessage('Invalid privacy acceptance value')
    .custom(value => value === true)
    .withMessage('You must accept the Privacy Policy'),

  // 📢 Marketing (OPTIONAL)
  body('marketing')
    .optional()
    .isBoolean()
    .withMessage('Marketing preference must be true or false')
];

/**
 * Forgot password validation
 */
const validateForgotPassword = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address')
];

/**
 * Reset password validation
 */
const validateResetPassword = [
  body('token')
    .notEmpty()
    .withMessage('Reset token is required')
    .isLength({ min: 64, max: 64 })
    .withMessage('Invalid reset token format'),

  body('password')
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be between 6 and 128 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage(
      'Password must contain at least one lowercase letter, one uppercase letter, and one number'
    )
];

/**
 * Create user validation
 */
const validateCreateUser = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),

  body('password')
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be between 6 and 128 characters'),

  body('role')
    .isIn(['developer', 'organization', 'admin'])
    .withMessage('Role must be developer, organization, or admin'),

  body('phone')
    .optional()
    .isMobilePhone('any', { strictMode: false })
    .withMessage('Please provide a valid phone number')
];

/**
 * Update user validation
 */
const validateUpdateUser = [
  body('phone')
    .optional()
    .isMobilePhone('any', { strictMode: false })
    .withMessage('Please provide a valid phone number'),

  body('role')
    .optional()
    .isIn(['developer', 'organization', 'admin'])
    .withMessage('Role must be developer, organization, or admin')
];

/**
 * Update user role validation (Admin only)
 */
const validateUpdateUserRole = [
  param('id').isInt({ min: 1 }).withMessage('Invalid user ID').toInt(),

  body('role')
    .isIn(['developer', 'organization', 'admin'])
    .withMessage('Role must be developer, organization, or admin')
];

/**
 * Validate numeric ID (BIGINT)
 */
const validateId = [
  param('id').isInt({ min: 1 }).withMessage('Invalid ID format').toInt()
];

/**
 * Pagination validation
 */
const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),

  query('sort')
    .optional()
    .isIn(['created_at', '-created_at', 'email', '-email', 'role', '-role'])
    .withMessage('Invalid sort field'),

  query('search')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search term cannot exceed 100 characters')
];

/**
 * User filter validation
 */
const validateUserFilters = [
  query('role')
    .optional()
    .isIn(['developer', 'organization', 'admin'])
    .withMessage('Invalid role filter'),

  query('profile_completed')
    .optional()
    .isBoolean()
    .withMessage('Profile completed filter must be boolean')
    .toBoolean()
];

/**
 * Change password validation
 */
const validateChangePassword = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),

  body('newPassword')
    .isLength({ min: 6, max: 128 })
    .withMessage('New password must be between 6 and 128 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage(
      'New password must contain at least one lowercase letter, one uppercase letter, and one number'
    ),

  body('confirmPassword').custom((value, { req }) => {
    if (value !== req.body.newPassword) {
      throw new Error('Password confirmation does not match new password');
    }
    return true;
  })
];

module.exports = {
  validateLogin,
  validateSignup,
  validateForgotPassword,
  validateResetPassword,
  validateCreateUser,
  validateUpdateUser,
  validateUpdateUserRole,
  validateId,
  validatePagination,
  validateUserFilters,
  validateChangePassword,
  validateProfileCompletion
};
