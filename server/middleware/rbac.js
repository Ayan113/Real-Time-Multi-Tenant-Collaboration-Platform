const { Member, ROLES, ROLE_HIERARCHY } = require('../models/Member');

/**
 * Role-based access control middleware
 * Checks if user has required role in the workspace
 */

/**
 * Check if user is a member of the workspace
 */
const isMember = async (req, res, next) => {
    try {
        const workspaceId = req.params.workspaceId || req.params.id;

        if (!workspaceId) {
            return res.status(400).json({
                success: false,
                message: 'Workspace ID is required.',
            });
        }

        const member = await Member.findOne({
            user: req.userId,
            workspace: workspaceId,
        });

        if (!member) {
            return res.status(403).json({
                success: false,
                message: 'You are not a member of this workspace.',
            });
        }

        // Attach member info to request
        req.member = member;
        req.memberRole = member.role;

        next();
    } catch (error) {
        console.error('RBAC middleware error:', error);
        return res.status(500).json({
            success: false,
            message: 'Authorization error.',
        });
    }
};

/**
 * Check if user has minimum required role
 * @param {string} requiredRole - Minimum role required
 */
const requireRole = (requiredRole) => {
    return async (req, res, next) => {
        try {
            const workspaceId = req.params.workspaceId || req.params.id;

            if (!workspaceId) {
                return res.status(400).json({
                    success: false,
                    message: 'Workspace ID is required.',
                });
            }

            const member = await Member.findOne({
                user: req.userId,
                workspace: workspaceId,
            });

            if (!member) {
                return res.status(403).json({
                    success: false,
                    message: 'You are not a member of this workspace.',
                });
            }

            // Check role hierarchy
            if (ROLE_HIERARCHY[member.role] < ROLE_HIERARCHY[requiredRole]) {
                return res.status(403).json({
                    success: false,
                    message: `This action requires ${requiredRole} role or higher.`,
                });
            }

            // Attach member info to request
            req.member = member;
            req.memberRole = member.role;

            next();
        } catch (error) {
            console.error('RBAC middleware error:', error);
            return res.status(500).json({
                success: false,
                message: 'Authorization error.',
            });
        }
    };
};

/**
 * Require admin role
 */
const requireAdmin = requireRole(ROLES.ADMIN);

/**
 * Require member role (or higher)
 */
const requireMember = requireRole(ROLES.MEMBER);

/**
 * Require viewer role (or higher) - effectively same as isMember
 */
const requireViewer = requireRole(ROLES.VIEWER);

/**
 * Check if user is the workspace owner
 */
const isWorkspaceOwner = async (req, res, next) => {
    try {
        const workspaceId = req.params.workspaceId || req.params.id;
        const Workspace = require('../models/Workspace');

        const workspace = await Workspace.findById(workspaceId);

        if (!workspace) {
            return res.status(404).json({
                success: false,
                message: 'Workspace not found.',
            });
        }

        if (workspace.owner.toString() !== req.userId.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only the workspace owner can perform this action.',
            });
        }

        req.workspace = workspace;
        next();
    } catch (error) {
        console.error('Owner check error:', error);
        return res.status(500).json({
            success: false,
            message: 'Authorization error.',
        });
    }
};

/**
 * Check permissions for socket events
 */
const checkSocketPermission = async (userId, workspaceId, requiredRole = ROLES.VIEWER) => {
    try {
        const member = await Member.findOne({
            user: userId,
            workspace: workspaceId,
        });

        if (!member) {
            return { allowed: false, reason: 'Not a member' };
        }

        if (ROLE_HIERARCHY[member.role] < ROLE_HIERARCHY[requiredRole]) {
            return { allowed: false, reason: 'Insufficient permissions' };
        }

        return { allowed: true, member };
    } catch (error) {
        return { allowed: false, reason: 'Error checking permissions' };
    }
};

module.exports = {
    isMember,
    requireRole,
    requireAdmin,
    requireMember,
    requireViewer,
    isWorkspaceOwner,
    checkSocketPermission,
    ROLES,
    ROLE_HIERARCHY,
};
