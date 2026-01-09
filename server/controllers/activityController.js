const { ActivityLog } = require('../models/ActivityLog');

/**
 * Get activities for a workspace
 * GET /api/workspaces/:id/activities
 */
const getActivities = async (req, res) => {
    try {
        const { page = 1, limit = 20, startDate, endDate } = req.query;

        const result = await ActivityLog.getWorkspaceActivities(req.params.id, {
            page: parseInt(page),
            limit: parseInt(limit),
            startDate,
            endDate,
        });

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error('Get activities error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching activities.',
        });
    }
};

/**
 * Get activity statistics for a workspace
 * GET /api/workspaces/:id/activities/stats
 */
const getActivityStats = async (req, res) => {
    try {
        const workspaceId = req.params.id;
        const { days = 7 } = req.query;

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days));

        const stats = await ActivityLog.aggregate([
            {
                $match: {
                    workspace: require('mongoose').Types.ObjectId(workspaceId),
                    timestamp: { $gte: startDate },
                },
            },
            {
                $group: {
                    _id: {
                        action: '$action',
                        date: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
                    },
                    count: { $sum: 1 },
                },
            },
            {
                $group: {
                    _id: '$_id.action',
                    dailyCounts: {
                        $push: { date: '$_id.date', count: '$count' },
                    },
                    total: { $sum: '$count' },
                },
            },
            {
                $project: {
                    action: '$_id',
                    dailyCounts: 1,
                    total: 1,
                    _id: 0,
                },
            },
        ]);

        res.json({
            success: true,
            data: { stats, period: { days: parseInt(days), startDate } },
        });
    } catch (error) {
        console.error('Get activity stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching activity statistics.',
        });
    }
};

module.exports = {
    getActivities,
    getActivityStats,
};
