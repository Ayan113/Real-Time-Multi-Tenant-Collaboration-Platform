const express = require('express');
const { activityController } = require('../controllers');
const { authenticate, isMember } = require('../middleware');

const router = express.Router({ mergeParams: true });

// All routes require authentication
router.use(authenticate);

// Routes
router.get('/', isMember, activityController.getActivities);
router.get('/stats', isMember, activityController.getActivityStats);

module.exports = router;
