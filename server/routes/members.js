const express = require('express');
const { body } = require('express-validator');
const { memberController } = require('../controllers');
const { authenticate, requireAdmin, isMember } = require('../middleware');

const router = express.Router({ mergeParams: true });

// Validation rules
const addMemberValidation = [
    body('email')
        .isEmail()
        .withMessage('Please enter a valid email')
        .normalizeEmail(),
    body('role')
        .optional()
        .isIn(['admin', 'member', 'viewer'])
        .withMessage('Role must be admin, member, or viewer'),
];

const updateRoleValidation = [
    body('role')
        .isIn(['admin', 'member', 'viewer'])
        .withMessage('Role must be admin, member, or viewer'),
];

// All routes require authentication
router.use(authenticate);

// Routes
router.get('/', isMember, memberController.getMembers);
router.post('/', requireAdmin, addMemberValidation, memberController.addMember);
router.put('/:userId', requireAdmin, updateRoleValidation, memberController.updateMemberRole);
router.delete('/:userId', requireAdmin, memberController.removeMember);

module.exports = router;
