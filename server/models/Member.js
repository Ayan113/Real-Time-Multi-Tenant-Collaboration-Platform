const mongoose = require('mongoose');

const ROLES = {
    ADMIN: 'admin',
    MEMBER: 'member',
    VIEWER: 'viewer',
};

const ROLE_HIERARCHY = {
    [ROLES.ADMIN]: 3,
    [ROLES.MEMBER]: 2,
    [ROLES.VIEWER]: 1,
};

const memberSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'User is required'],
        },
        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Workspace',
            required: [true, 'Workspace is required'],
        },
        role: {
            type: String,
            enum: Object.values(ROLES),
            default: ROLES.MEMBER,
        },
        invitedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null,
        },
        joinedAt: {
            type: Date,
            default: Date.now,
        },
        lastAccessedAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
    }
);

// Compound unique index to ensure one membership per user-workspace pair
memberSchema.index({ user: 1, workspace: 1 }, { unique: true });

// Index for workspace member queries
memberSchema.index({ workspace: 1, role: 1 });

// Index for user's workspaces
memberSchema.index({ user: 1, lastAccessedAt: -1 });

// Check if user has minimum required role
memberSchema.methods.hasRole = function (requiredRole) {
    return ROLE_HIERARCHY[this.role] >= ROLE_HIERARCHY[requiredRole];
};

// Check if user can perform action
memberSchema.methods.canManageMembers = function () {
    return this.role === ROLES.ADMIN;
};

memberSchema.methods.canEdit = function () {
    return this.role === ROLES.ADMIN || this.role === ROLES.MEMBER;
};

memberSchema.methods.canView = function () {
    return true; // All roles can view
};

// Update last accessed time
memberSchema.methods.updateLastAccessed = function () {
    this.lastAccessedAt = new Date();
    return this.save({ validateBeforeSave: false });
};

// Static method to get user's role in a workspace
memberSchema.statics.getUserRole = async function (userId, workspaceId) {
    const member = await this.findOne({ user: userId, workspace: workspaceId });
    return member ? member.role : null;
};

// Static method to check if user is member of workspace
memberSchema.statics.isMember = async function (userId, workspaceId) {
    const count = await this.countDocuments({ user: userId, workspace: workspaceId });
    return count > 0;
};

// Static method to get all members of a workspace
memberSchema.statics.getWorkspaceMembers = async function (workspaceId, options = {}) {
    const { page = 1, limit = 50 } = options;

    return this.find({ workspace: workspaceId })
        .populate('user', 'name email avatar lastSeen')
        .sort({ role: 1, joinedAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit);
};

const Member = mongoose.model('Member', memberSchema);

module.exports = { Member, ROLES, ROLE_HIERARCHY };
