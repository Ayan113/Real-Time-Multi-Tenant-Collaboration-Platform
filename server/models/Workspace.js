const mongoose = require('mongoose');

const workspaceSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Workspace name is required'],
            trim: true,
            maxlength: [100, 'Workspace name cannot exceed 100 characters'],
        },
        description: {
            type: String,
            trim: true,
            maxlength: [500, 'Description cannot exceed 500 characters'],
            default: '',
        },
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'Workspace must have an owner'],
        },
        slug: {
            type: String,
            unique: true,
            lowercase: true,
        },
        settings: {
            isPublic: {
                type: Boolean,
                default: false,
            },
            allowInvites: {
                type: Boolean,
                default: true,
            },
            maxMembers: {
                type: Number,
                default: 50,
            },
        },
        metadata: {
            memberCount: {
                type: Number,
                default: 1,
            },
            lastActivityAt: {
                type: Date,
                default: Date.now,
            },
        },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

// Indexes for efficient querying
workspaceSchema.index({ owner: 1 });
workspaceSchema.index({ slug: 1 });
workspaceSchema.index({ 'metadata.lastActivityAt': -1 });

// Generate slug before saving
workspaceSchema.pre('save', function (next) {
    if (this.isModified('name') || !this.slug) {
        const baseSlug = this.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');
        this.slug = `${baseSlug}-${Date.now().toString(36)}`;
    }
    next();
});

// Update last activity
workspaceSchema.methods.updateActivity = function () {
    this.metadata.lastActivityAt = new Date();
    return this.save({ validateBeforeSave: false });
};

// Update member count
workspaceSchema.methods.updateMemberCount = async function (count) {
    this.metadata.memberCount = count;
    return this.save({ validateBeforeSave: false });
};

const Workspace = mongoose.model('Workspace', workspaceSchema);

module.exports = Workspace;
