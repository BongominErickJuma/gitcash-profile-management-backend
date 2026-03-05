/**
 * Admin Management Routes
 * Handles developer & organization moderation
 */

const express = require('express');
const router = express.Router();

// Import controller & middleware
const adminController = require('../controllers/admin.controller');
const {
  authenticate,
  requireAdmin
} = require('../middlewares/auth.middleware');

/* =====================================================
   All routes below require authentication
===================================================== */
router.use(authenticate);
router.use(requireAdmin);

/* =====================================================
   VIEW DATA
===================================================== */

// Get all developers
router.get('/developers', adminController.getDevelopers);

// Get all organizations
router.get('/organizations', adminController.getOrganizations);

// Get all verifications (filterable)
// Example: /admin/verifications?status=pending
router.get('/verifications', adminController.getVerifications);

/* =====================================================
   MODERATION ACTIONS
===================================================== */

// Approve profile
// PATCH /admin/verifications/developer/15/approve
router.patch(
  '/verifications/:type/:id/approve',
  adminController.approveProfile
);

// Reject profile
// PATCH /admin/verifications/organization/7/reject
router.patch('/verifications/:type/:id/reject', adminController.rejectProfile);

module.exports = router;
