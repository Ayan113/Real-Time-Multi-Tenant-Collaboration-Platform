const mongoose = require('mongoose');

const ACTIONS = {
    JOIN: 'join',
    LEAVE: 'leave',
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    INVITE: 'invite',
    ROLE_CHANGE: 'role_change',
    REMOVE_MEMBER: 'remove_member',
};

const TARGET_TYPES = {
    WORKSPACE: 'workspace',
    MEMBER: 'member',
    DOCUMENT: 'document',
    SETTINGS: 'settings',
};

const activityLogSchema = new mongoose.Schema(
    {
        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Workspace',
            required: [true, 'Workspace is required'],
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'User is required'],
        },
        action: {
            type: String,
            enum: Object.values(ACTIONS),
            required: [true, 'Action is required'],
        },
        targetType: {
            type: String,
            enum: Object.values(TARGET_TYPES),
            required: [true, 'Target type is required'],
        },
        targetId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null,
        },
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
        timestamp: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: false,
    }
);

// Index for efficient activity queries by workspace
activityLogSchema.index({ workspace: 1, timestamp: -1 });

// Index for user activity history
activityLogSchema.index({ user: 1, timestamp: -1 });

// TTL index for automatic cleanup after 90 days (optional, can be configured)
// activityLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 7776000 });

// Static method to log an activity
activityLogSchema.statics.logActivity = async function ({
    workspace,
    user,
    action,
    targetType,
    targetId = null,
    metadata = {},
}) {
    const activity = await this.create({
        workspace,
        user,
        action,
        targetType,
        targetId,
        metadata,
        timestamp: new Date(),
    });

    // Return populated activity
    return this.findById(activity._id).populate('user', 'name email avatar');
};

// Static method to get activities for a workspace
activityLogSchema.statics.getWorkspaceActivities = async function (
    workspaceId,
    options = {}
) {
    const { page = 1, limit = 20, startDate, endDate } = options;

    const query = { workspace: workspaceId };

    if (startDate || endDate) {
        query.timestamp = {};
        if (startDate) query.timestamp.$gte = new Date(startDate);
        if (endDate) query.timestamp.$lte = new Date(endDate);
    }

    const activities = await this.find(query)
        .populate('user', 'name email avatar')
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit);

    const total = await this.countDocuments(query);

    return {
        activities,
        pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
        },
    };
};

// Helper to create human-readable activity description
activityLogSchema.methods.getDescription = function () {
    const descriptions = {
        [ACTIONS.JOIN]: 'joined the workspace',
        [ACTIONS.LEAVE]: 'left the workspace',
        [ACTIONS.CREATE]: `created a ${this.targetType}`,
        [ACTIONS.UPDATE]: `updated ${this.targetType}`,
        [ACTIONS.DELETE]: `deleted a ${this.targetType}`,
        [ACTIONS.INVITE]: 'invited a new member',
        [ACTIONS.ROLE_CHANGE]: 'changed member role',
        [ACTIONS.REMOVE_MEMBER]: 'removed a member',
    };

    return descriptions[this.action] || this.action;
};

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);

module.exports = { ActivityLog, ACTIONS, TARGET_TYPES };
