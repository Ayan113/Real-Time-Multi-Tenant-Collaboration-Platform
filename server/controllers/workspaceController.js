const { validationResult } = require('express-validator');
const Workspace = require('../models/Workspace');
const { Member, ROLES } = require('../models/Member');
const { ActivityLog, ACTIONS, TARGET_TYPES } = require('../models/ActivityLog');
const { getIO } = require('../config/socket');

/**
 * Create a new workspace
 * POST /api/workspaces
 */
const createWorkspace = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array(),
            });
        }

        const { name, description, settings } = req.body;

        // Create workspace
        const workspace = await Workspace.create({
            name,
            description,
            owner: req.userId,
            settings: settings || {},
        });

        // Add creator as admin member
        await Member.create({
            user: req.userId,
            workspace: workspace._id,
            role: ROLES.ADMIN,
        });

        // Log activity
        await ActivityLog.logActivity({
            workspace: workspace._id,
            user: req.userId,
            action: ACTIONS.CREATE,
            targetType: TARGET_TYPES.WORKSPACE,
            targetId: workspace._id,
            metadata: { name: workspace.name },
        });

        res.status(201).json({
            success: true,
            message: 'Workspace created successfully.',
            data: { workspace },
        });
    } catch (error) {
        console.error('Create workspace error:', error);
        res.status(500).json({
            success: false,
            message: 'Error creating workspace.',
        });
    }
};

/**
 * Get all workspaces for current user
 * GET /api/workspaces
 */
const getWorkspaces = async (req, res) => {
    try {
        const { page = 1, limit = 20 } = req.query;

        // Get user's memberships
        const memberships = await Member.find({ user: req.userId })
            .populate({
                path: 'workspace',
                populate: { path: 'owner', select: 'name email avatar' },
            })
            .sort({ lastAccessedAt: -1 })
            .skip((page - 1) * limit)
            .limit(parseInt(limit));

        const workspaces = memberships.map((m) => ({
            ...m.workspace.toObject(),
            role: m.role,
            joinedAt: m.joinedAt,
            lastAccessedAt: m.lastAccessedAt,
        }));

        const total = await Member.countDocuments({ user: req.userId });

        res.json({
            success: true,
            data: {
                workspaces,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit),
                },
            },
        });
    } catch (error) {
        console.error('Get workspaces error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching workspaces.',
        });
    }
};

/**
 * Get single workspace
 * GET /api/workspaces/:id
 */
const getWorkspace = async (req, res) => {
    try {
        const workspace = await Workspace.findById(req.params.id).populate(
            'owner',
            'name email avatar'
        );

        if (!workspace) {
            return res.status(404).json({
                success: false,
                message: 'Workspace not found.',
            });
        }

        // Update last accessed time for member
        await Member.findOneAndUpdate(
            { user: req.userId, workspace: workspace._id },
            { lastAccessedAt: new Date() }
        );

        res.json({
            success: true,
            data: {
                workspace,
                role: req.memberRole,
            },
        });
    } catch (error) {
        console.error('Get workspace error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching workspace.',
        });
    }
};

/**
 * Update workspace
 * PUT /api/workspaces/:id
 */
const updateWorkspace = async (req, res) => {
    try {
        const { name, description, settings } = req.body;

        const workspace = await Workspace.findById(req.params.id);

        if (!workspace) {
            return res.status(404).json({
                success: false,
                message: 'Workspace not found.',
            });
        }

        // Update fields
        if (name) workspace.name = name;
        if (description !== undefined) workspace.description = description;
        if (settings) {
            workspace.settings = { ...workspace.settings, ...settings };
        }

        await workspace.save();

        // Log activity
        const activity = await ActivityLog.logActivity({
            workspace: workspace._id,
            user: req.userId,
            action: ACTIONS.UPDATE,
            targetType: TARGET_TYPES.WORKSPACE,
            targetId: workspace._id,
            metadata: { changes: { name, description, settings } },
        });

        // Broadcast update via socket
        try {
            const io = getIO();
            io.to(`workspace:${workspace._id}`).emit('workspace-update', {
                workspace,
                activity,
            });
        } catch (e) {
            // Socket not initialized, skip
        }

        res.json({
            success: true,
            message: 'Workspace updated successfully.',
            data: { workspace },
        });
    } catch (error) {
        console.error('Update workspace error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating workspace.',
        });
    }
};

/**
 * Delete workspace
 * DELETE /api/workspaces/:id
 */
const deleteWorkspace = async (req, res) => {
    try {
        const workspace = await Workspace.findById(req.params.id);

        if (!workspace) {
            return res.status(404).json({
                success: false,
                message: 'Workspace not found.',
            });
        }

        // Only owner can delete
        if (workspace.owner.toString() !== req.userId.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only the workspace owner can delete the workspace.',
            });
        }

        // Delete all related data
        await Promise.all([
            Member.deleteMany({ workspace: workspace._id }),
            ActivityLog.deleteMany({ workspace: workspace._id }),
            Workspace.findByIdAndDelete(workspace._id),
        ]);

        // Broadcast deletion via socket
        try {
            const io = getIO();
            io.to(`workspace:${workspace._id}`).emit('workspace-deleted', {
                workspaceId: workspace._id,
            });
        } catch (e) {
            // Socket not initialized, skip
        }

        res.json({
            success: true,
            message: 'Workspace deleted successfully.',
        });
    } catch (error) {
        console.error('Delete workspace error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting workspace.',
        });
    }
};

module.exports = {
    createWorkspace,
    getWorkspaces,
    getWorkspace,
    updateWorkspace,
    deleteWorkspace,
};
