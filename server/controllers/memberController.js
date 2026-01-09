const { validationResult } = require('express-validator');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const { Member, ROLES } = require('../models/Member');
const { ActivityLog, ACTIONS, TARGET_TYPES } = require('../models/ActivityLog');
const { getIO } = require('../config/socket');

/**
 * Get all members of a workspace
 * GET /api/workspaces/:id/members
 */
const getMembers = async (req, res) => {
    try {
        const { page = 1, limit = 50 } = req.query;

        const members = await Member.getWorkspaceMembers(req.params.id, {
            page: parseInt(page),
            limit: parseInt(limit),
        });

        const total = await Member.countDocuments({ workspace: req.params.id });

        res.json({
            success: true,
            data: {
                members,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit),
                },
            },
        });
    } catch (error) {
        console.error('Get members error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching members.',
        });
    }
};

/**
 * Add a member to workspace
 * POST /api/workspaces/:id/members
 */
const addMember = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array(),
            });
        }

        const { email, role = ROLES.MEMBER } = req.body;
        const workspaceId = req.params.id;

        // Find user by email
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User with this email not found.',
            });
        }

        // Check if already a member
        const existing = await Member.findOne({
            user: user._id,
            workspace: workspaceId,
        });

        if (existing) {
            return res.status(400).json({
                success: false,
                message: 'User is already a member of this workspace.',
            });
        }

        // Check workspace member limit
        const workspace = await Workspace.findById(workspaceId);
        const memberCount = await Member.countDocuments({ workspace: workspaceId });

        if (memberCount >= workspace.settings.maxMembers) {
            return res.status(400).json({
                success: false,
                message: `Workspace has reached maximum member limit (${workspace.settings.maxMembers}).`,
            });
        }

        // Validate role
        if (!Object.values(ROLES).includes(role)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid role specified.',
            });
        }

        // Create membership
        const member = await Member.create({
            user: user._id,
            workspace: workspaceId,
            role,
            invitedBy: req.userId,
        });

        // Populate user data
        await member.populate('user', 'name email avatar lastSeen');

        // Update workspace member count
        await workspace.updateMemberCount(memberCount + 1);

        // Log activity
        const activity = await ActivityLog.logActivity({
            workspace: workspaceId,
            user: req.userId,
            action: ACTIONS.INVITE,
            targetType: TARGET_TYPES.MEMBER,
            targetId: user._id,
            metadata: { email: user.email, name: user.name, role },
        });

        // Broadcast update via socket
        try {
            const io = getIO();
            io.to(`workspace:${workspaceId}`).emit('member-added', {
                member,
                activity,
            });
        } catch (e) {
            // Socket not initialized
        }

        res.status(201).json({
            success: true,
            message: 'Member added successfully.',
            data: { member },
        });
    } catch (error) {
        console.error('Add member error:', error);
        res.status(500).json({
            success: false,
            message: 'Error adding member.',
        });
    }
};

/**
 * Update member role
 * PUT /api/workspaces/:id/members/:userId
 */
const updateMemberRole = async (req, res) => {
    try {
        const { role } = req.body;
        const { id: workspaceId, userId } = req.params;

        if (!Object.values(ROLES).includes(role)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid role specified.',
            });
        }

        const member = await Member.findOne({
            user: userId,
            workspace: workspaceId,
        });

        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found.',
            });
        }

        // Check if trying to modify workspace owner
        const workspace = await Workspace.findById(workspaceId);
        if (workspace.owner.toString() === userId) {
            return res.status(400).json({
                success: false,
                message: 'Cannot change the role of workspace owner.',
            });
        }

        const oldRole = member.role;
        member.role = role;
        await member.save();

        await member.populate('user', 'name email avatar');

        // Log activity
        const activity = await ActivityLog.logActivity({
            workspace: workspaceId,
            user: req.userId,
            action: ACTIONS.ROLE_CHANGE,
            targetType: TARGET_TYPES.MEMBER,
            targetId: userId,
            metadata: { oldRole, newRole: role },
        });

        // Broadcast update
        try {
            const io = getIO();
            io.to(`workspace:${workspaceId}`).emit('member-updated', {
                member,
                activity,
            });
        } catch (e) {
            // Socket not initialized
        }

        res.json({
            success: true,
            message: 'Member role updated successfully.',
            data: { member },
        });
    } catch (error) {
        console.error('Update member role error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating member role.',
        });
    }
};

/**
 * Remove member from workspace
 * DELETE /api/workspaces/:id/members/:userId
 */
const removeMember = async (req, res) => {
    try {
        const { id: workspaceId, userId } = req.params;

        // Check if trying to remove workspace owner
        const workspace = await Workspace.findById(workspaceId);
        if (workspace.owner.toString() === userId) {
            return res.status(400).json({
                success: false,
                message: 'Cannot remove the workspace owner. Transfer ownership first.',
            });
        }

        const member = await Member.findOne({
            user: userId,
            workspace: workspaceId,
        }).populate('user', 'name email');

        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found.',
            });
        }

        await Member.deleteOne({ _id: member._id });

        // Update member count
        const memberCount = await Member.countDocuments({ workspace: workspaceId });
        await workspace.updateMemberCount(memberCount);

        // Log activity
        const activity = await ActivityLog.logActivity({
            workspace: workspaceId,
            user: req.userId,
            action: ACTIONS.REMOVE_MEMBER,
            targetType: TARGET_TYPES.MEMBER,
            targetId: userId,
            metadata: { email: member.user.email, name: member.user.name },
        });

        // Broadcast update
        try {
            const io = getIO();
            io.to(`workspace:${workspaceId}`).emit('member-removed', {
                userId,
                activity,
            });
        } catch (e) {
            // Socket not initialized
        }

        res.json({
            success: true,
            message: 'Member removed successfully.',
        });
    } catch (error) {
        console.error('Remove member error:', error);
        res.status(500).json({
            success: false,
            message: 'Error removing member.',
        });
    }
};

/**
 * Leave workspace
 * POST /api/workspaces/:id/leave
 */
const leaveWorkspace = async (req, res) => {
    try {
        const workspaceId = req.params.id;

        const workspace = await Workspace.findById(workspaceId);

        // Owner cannot leave
        if (workspace.owner.toString() === req.userId.toString()) {
            return res.status(400).json({
                success: false,
                message: 'Workspace owner cannot leave. Transfer ownership or delete the workspace.',
            });
        }

        const member = await Member.findOneAndDelete({
            user: req.userId,
            workspace: workspaceId,
        });

        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'You are not a member of this workspace.',
            });
        }

        // Update member count
        const memberCount = await Member.countDocuments({ workspace: workspaceId });
        await workspace.updateMemberCount(memberCount);

        // Log activity
        const activity = await ActivityLog.logActivity({
            workspace: workspaceId,
            user: req.userId,
            action: ACTIONS.LEAVE,
            targetType: TARGET_TYPES.MEMBER,
            targetId: req.userId,
        });

        // Broadcast update
        try {
            const io = getIO();
            io.to(`workspace:${workspaceId}`).emit('member-left', {
                userId: req.userId,
                activity,
            });
        } catch (e) {
            // Socket not initialized
        }

        res.json({
            success: true,
            message: 'Left workspace successfully.',
        });
    } catch (error) {
        console.error('Leave workspace error:', error);
        res.status(500).json({
            success: false,
            message: 'Error leaving workspace.',
        });
    }
};

module.exports = {
    getMembers,
    addMember,
    updateMemberRole,
    removeMember,
    leaveWorkspace,
};
