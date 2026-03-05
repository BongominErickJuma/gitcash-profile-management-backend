/**
 * User Management Routes
 * Handles user CRUD operations and profile management
 */

const express = require('express');
const router = express.Router();

// Import controllers and middleware
const userController = require('../controllers/user.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const uploadsMiddleware = require('../middlewares/uploads.middleware');

router.get('/profile', authenticate, userController.getProfile);

router.patch(
  '/profile',
  authenticate,
  uploadsMiddleware.uploadProfileFiles,
  uploadsMiddleware.processProfileFiles,
  userController.updateProfile
);

router.patch('/change-password', authenticate, userController.changePassword);

module.exports = router;
