const express = require('express');
const authRoutes = require('./auth');
const workspaceRoutes = require('./workspaces');
const memberRoutes = require('./members');
const activityRoutes = require('./activities');
const { memberController } = require('../controllers');
const { authenticate, isMember } = require('../middleware');

const router = express.Router();

// Health check
router.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'API is running',
        timestamp: new Date().toISOString(),
    });
});

// Mount routes
router.use('/auth', authRoutes);
router.use('/workspaces', workspaceRoutes);
router.use('/workspaces/:id/members', memberRoutes);
router.use('/workspaces/:id/activities', activityRoutes);

// Leave workspace route (needs special handling)
router.post('/workspaces/:id/leave', authenticate, isMember, memberController.leaveWorkspace);

module.exports = router;
