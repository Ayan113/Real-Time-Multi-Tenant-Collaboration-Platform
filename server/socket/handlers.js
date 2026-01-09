const User = require('../models/User');
const { Member, ROLES } = require('../models/Member');
const { ActivityLog, ACTIONS, TARGET_TYPES } = require('../models/ActivityLog');
const { verifyToken } = require('../middleware/auth');
const { checkSocketPermission } = require('../middleware/rbac');

// Store for online users per workspace
const workspacePresence = new Map();

/**
 * Initialize Socket.IO handlers
 * @param {Server} io - Socket.IO server instance
 */
const initializeSocketHandlers = (io) => {
    // Authentication middleware for socket connections
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token;

            if (!token) {
                return next(new Error('Authentication required'));
            }

            const decoded = verifyToken(token);
            if (!decoded) {
                return next(new Error('Invalid token'));
            }

            const user = await User.findById(decoded.userId).select('-password');
            if (!user || !user.isActive) {
                return next(new Error('User not found or inactive'));
            }

            socket.userId = user._id.toString();
            socket.user = user;
            next();
        } catch (error) {
            next(new Error('Authentication failed'));
        }
    });

    io.on('connection', (socket) => {
        console.log(`User connected: ${socket.user.name} (${socket.userId})`);

        // Update user's last seen
        User.findByIdAndUpdate(socket.userId, { lastSeen: new Date() }).exec();

        /**
         * Join a workspace room
         */
        socket.on('join-workspace', async (workspaceId) => {
            try {
                const { allowed, member } = await checkSocketPermission(
                    socket.userId,
                    workspaceId
                );

                if (!allowed) {
                    socket.emit('error', { message: 'Not authorized to join this workspace' });
                    return;
                }

                const roomName = `workspace:${workspaceId}`;
                socket.join(roomName);

                // Track presence
                if (!workspacePresence.has(workspaceId)) {
                    workspacePresence.set(workspaceId, new Map());
                }
                const presence = workspacePresence.get(workspaceId);
                presence.set(socket.userId, {
                    id: socket.userId,
                    name: socket.user.name,
                    avatar: socket.user.avatar,
                    socketId: socket.id,
                    joinedAt: new Date(),
                });

                // Notify other users
                socket.to(roomName).emit('user-joined', {
                    user: {
                        id: socket.userId,
                        name: socket.user.name,
                        avatar: socket.user.avatar,
                    },
                    timestamp: new Date(),
                });

                // Send current presence list to the joining user
                socket.emit('presence-sync', {
                    workspaceId,
                    users: Array.from(presence.values()),
                });

                // Log activity
                await ActivityLog.logActivity({
                    workspace: workspaceId,
                    user: socket.userId,
                    action: ACTIONS.JOIN,
                    targetType: TARGET_TYPES.WORKSPACE,
                    targetId: workspaceId,
                });

                // Update member's last accessed
                await Member.findOneAndUpdate(
                    { user: socket.userId, workspace: workspaceId },
                    { lastAccessedAt: new Date() }
                );

                console.log(`${socket.user.name} joined workspace ${workspaceId}`);
            } catch (error) {
                console.error('Join workspace error:', error);
                socket.emit('error', { message: 'Failed to join workspace' });
            }
        });

        /**
         * Leave a workspace room
         */
        socket.on('leave-workspace', async (workspaceId) => {
            try {
                const roomName = `workspace:${workspaceId}`;
                socket.leave(roomName);

                // Remove from presence
                const presence = workspacePresence.get(workspaceId);
                if (presence) {
                    presence.delete(socket.userId);
                    if (presence.size === 0) {
                        workspacePresence.delete(workspaceId);
                    }
                }

                // Notify other users
                socket.to(roomName).emit('user-left', {
                    userId: socket.userId,
                    timestamp: new Date(),
                });

                console.log(`${socket.user.name} left workspace ${workspaceId}`);
            } catch (error) {
                console.error('Leave workspace error:', error);
            }
        });

        /**
         * Typing indicator
         */
        socket.on('typing-start', ({ workspaceId }) => {
            socket.to(`workspace:${workspaceId}`).emit('user-typing', {
                userId: socket.userId,
                name: socket.user.name,
                isTyping: true,
            });
        });

        socket.on('typing-stop', ({ workspaceId }) => {
            socket.to(`workspace:${workspaceId}`).emit('user-typing', {
                userId: socket.userId,
                name: socket.user.name,
                isTyping: false,
            });
        });

        /**
         * Broadcast a message to workspace
         */
        socket.on('workspace-message', async ({ workspaceId, message }) => {
            try {
                const { allowed } = await checkSocketPermission(
                    socket.userId,
                    workspaceId,
                    ROLES.MEMBER
                );

                if (!allowed) {
                    socket.emit('error', { message: 'Not authorized to send messages' });
                    return;
                }

                io.to(`workspace:${workspaceId}`).emit('new-message', {
                    userId: socket.userId,
                    user: {
                        id: socket.userId,
                        name: socket.user.name,
                        avatar: socket.user.avatar,
                    },
                    message,
                    timestamp: new Date(),
                });
            } catch (error) {
                console.error('Message error:', error);
                socket.emit('error', { message: 'Failed to send message' });
            }
        });

        /**
         * Request presence sync
         */
        socket.on('request-presence', (workspaceId) => {
            const presence = workspacePresence.get(workspaceId);
            socket.emit('presence-sync', {
                workspaceId,
                users: presence ? Array.from(presence.values()) : [],
            });
        });

        /**
         * Handle disconnection
         */
        socket.on('disconnect', () => {
            console.log(`User disconnected: ${socket.user.name}`);

            // Update last seen
            User.findByIdAndUpdate(socket.userId, { lastSeen: new Date() }).exec();

            // Remove from all workspace presences and notify
            workspacePresence.forEach((presence, workspaceId) => {
                if (presence.has(socket.userId)) {
                    presence.delete(socket.userId);
                    if (presence.size === 0) {
                        workspacePresence.delete(workspaceId);
                    }

                    // Notify remaining users
                    io.to(`workspace:${workspaceId}`).emit('user-left', {
                        userId: socket.userId,
                        timestamp: new Date(),
                    });
                }
            });
        });
    });

    return io;
};

/**
 * Get online users for a workspace
 */
const getWorkspacePresence = (workspaceId) => {
    const presence = workspacePresence.get(workspaceId);
    return presence ? Array.from(presence.values()) : [];
};

module.exports = {
    initializeSocketHandlers,
    getWorkspacePresence,
};
