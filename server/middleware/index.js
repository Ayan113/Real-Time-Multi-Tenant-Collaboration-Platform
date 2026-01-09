const { authenticate, optionalAuth, generateToken, verifyToken } = require('./auth');
const {
    isMember,
    requireRole,
    requireAdmin,
    requireMember,
    requireViewer,
    isWorkspaceOwner,
    checkSocketPermission,
    ROLES,
    ROLE_HIERARCHY,
} = require('./rbac');

module.exports = {
    // Auth middleware
    authenticate,
    optionalAuth,
    generateToken,
    verifyToken,

    // RBAC middleware
    isMember,
    requireRole,
    requireAdmin,
    requireMember,
    requireViewer,
    isWorkspaceOwner,
    checkSocketPermission,

    // Constants
    ROLES,
    ROLE_HIERARCHY,
};
