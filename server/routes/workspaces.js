const express = require('express');
const { body } = require('express-validator');
const { workspaceController } = require('../controllers');
const { authenticate, requireAdmin, isMember } = require('../middleware');

const router = express.Router();

// Validation rules
const createWorkspaceValidation = [
    body('name')
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Workspace name must be between 2 and 100 characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Description cannot exceed 500 characters'),
];

// All routes require authentication
router.use(authenticate);

// Routes
router.post('/', createWorkspaceValidation, workspaceController.createWorkspace);
router.get('/', workspaceController.getWorkspaces);
router.get('/:id', isMember, workspaceController.getWorkspace);
router.put('/:id', requireAdmin, workspaceController.updateWorkspace);
router.delete('/:id', requireAdmin, workspaceController.deleteWorkspace);

module.exports = router;
