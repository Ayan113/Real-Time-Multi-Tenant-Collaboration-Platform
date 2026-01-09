import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { workspacesAPI, membersAPI, activitiesAPI } from '../../services/api';
import './Workspace.css';

const Workspace = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const {
        isConnected,
        joinWorkspace,
        leaveWorkspace,
        onlineUsers,
        addEventListener
    } = useSocket();

    const [workspace, setWorkspace] = useState(null);
    const [members, setMembers] = useState([]);
    const [activities, setActivities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('activity');
    const [showAddMember, setShowAddMember] = useState(false);
    const [newMemberEmail, setNewMemberEmail] = useState('');
    const [newMemberRole, setNewMemberRole] = useState('member');
    const [addingMember, setAddingMember] = useState(false);
    const [error, setError] = useState('');
    const [userRole, setUserRole] = useState(null);

    // Fetch workspace data
    useEffect(() => {
        const fetchData = async () => {
            try {
                const [workspaceRes, membersRes, activitiesRes] = await Promise.all([
                    workspacesAPI.getOne(id),
                    membersAPI.getAll(id),
                    activitiesAPI.getAll(id),
                ]);

                setWorkspace(workspaceRes.data.data.workspace);
                setUserRole(workspaceRes.data.data.role);
                setMembers(membersRes.data.data.members);
                setActivities(activitiesRes.data.data.activities);
            } catch (err) {
                console.error('Error fetching workspace:', err);
                if (err.response?.status === 403 || err.response?.status === 404) {
                    navigate('/dashboard');
                }
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id, navigate]);

    // Join workspace room
    useEffect(() => {
        if (workspace && isConnected) {
            joinWorkspace(id);
        }

        return () => {
            if (isConnected) {
                leaveWorkspace();
            }
        };
    }, [workspace, isConnected, id, joinWorkspace, leaveWorkspace]);

    // Socket event handlers
    useEffect(() => {
        const handleActivityUpdate = (data) => {
            setActivities(prev => [data.activity, ...prev].slice(0, 50));
        };

        const handleMemberAdded = ({ member }) => {
            setMembers(prev => [...prev, member]);
        };

        const handleMemberUpdated = ({ member }) => {
            setMembers(prev => prev.map(m =>
                m.user._id === member.user._id ? member : m
            ));
        };

        const handleMemberRemoved = ({ userId }) => {
            setMembers(prev => prev.filter(m => m.user._id !== userId));
        };

        const handleWorkspaceUpdate = ({ workspace: updated }) => {
            setWorkspace(updated);
        };

        const cleanups = [
            addEventListener('activity-update', handleActivityUpdate),
            addEventListener('member-added', handleMemberAdded),
            addEventListener('member-updated', handleMemberUpdated),
            addEventListener('member-removed', handleMemberRemoved),
            addEventListener('workspace-update', handleWorkspaceUpdate),
        ];

        return () => cleanups.forEach(cleanup => cleanup?.());
    }, [addEventListener]);

    const handleAddMember = async (e) => {
        e.preventDefault();
        setError('');
        setAddingMember(true);

        try {
            await membersAPI.add(id, { email: newMemberEmail, role: newMemberRole });
            setShowAddMember(false);
            setNewMemberEmail('');
            setNewMemberRole('member');
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to add member');
        } finally {
            setAddingMember(false);
        }
    };

    const handleRemoveMember = async (userId) => {
        if (!confirm('Are you sure you want to remove this member?')) return;

        try {
            await membersAPI.remove(id, userId);
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to remove member');
        }
    };

    const handleUpdateRole = async (userId, role) => {
        try {
            await membersAPI.updateRole(id, userId, { role });
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to update role');
        }
    };

    const getInitials = (name) => {
        return name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '??';
    };

    const isUserOnline = useCallback((userId) => {
        return onlineUsers.some(u => u.id === userId);
    }, [onlineUsers]);

    const getActivityDescription = (activity) => {
        const descriptions = {
            join: 'joined the workspace',
            leave: 'left the workspace',
            create: `created a ${activity.targetType}`,
            update: `updated ${activity.targetType}`,
            delete: `deleted a ${activity.targetType}`,
            invite: 'invited a new member',
            role_change: 'changed member role',
            remove_member: 'removed a member',
        };
        return descriptions[activity.action] || activity.action;
    };

    const formatTime = (date) => {
        const d = new Date(date);
        const now = new Date();
        const diff = now - d;

        if (diff < 60000) return 'Just now';
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
        return d.toLocaleDateString();
    };

    if (loading) {
        return (
            <div className="workspace-loading">
                <div className="spinner"></div>
                <p>Loading workspace...</p>
            </div>
        );
    }

    if (!workspace) {
        return (
            <div className="workspace-loading">
                <p>Workspace not found</p>
                <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>
                    Go to Dashboard
                </button>
            </div>
        );
    }

    const isAdmin = userRole === 'admin';

    return (
        <div className="workspace">
            {/* Sidebar */}
            <aside className="workspace-sidebar">
                <div className="sidebar-header">
                    <button className="back-btn" onClick={() => navigate('/dashboard')}>
                        ← Back
                    </button>
                </div>

                <div className="workspace-info">
                    <div className="workspace-icon-lg">
                        {workspace.name.charAt(0).toUpperCase()}
                    </div>
                    <h2>{workspace.name}</h2>
                    <p>{workspace.description || 'No description'}</p>
                    <span className={`badge badge-${userRole}`}>{userRole}</span>
                </div>

                <div className="online-section">
                    <h3>Online Now ({onlineUsers.length})</h3>
                    <div className="online-users">
                        {onlineUsers.map((u) => (
                            <div key={u.id} className="online-user">
                                <div className="avatar avatar-sm">{getInitials(u.name)}</div>
                                <span>{u.name}</span>
                                <span className="online-dot"></span>
                            </div>
                        ))}
                        {onlineUsers.length === 0 && (
                            <p className="no-users">No users online</p>
                        )}
                    </div>
                </div>

                <div className="connection-info">
                    <span className={`status-indicator ${isConnected ? 'connected' : ''}`}></span>
                    {isConnected ? 'Real-time connected' : 'Connecting...'}
                </div>
            </aside>

            {/* Main Content */}
            <main className="workspace-main">
                <div className="workspace-tabs">
                    <button
                        className={`tab ${activeTab === 'activity' ? 'active' : ''}`}
                        onClick={() => setActiveTab('activity')}
                    >
                        Activity Feed
                    </button>
                    <button
                        className={`tab ${activeTab === 'members' ? 'active' : ''}`}
                        onClick={() => setActiveTab('members')}
                    >
                        Members ({members.length})
                    </button>
                </div>

                {/* Activity Tab */}
                {activeTab === 'activity' && (
                    <div className="activity-feed">
                        <div className="feed-header">
                            <h3>Recent Activity</h3>
                        </div>
                        <div className="activities-list">
                            {activities.length === 0 ? (
                                <div className="empty-activities">
                                    <p>No activities yet. Start collaborating!</p>
                                </div>
                            ) : (
                                activities.map((activity) => (
                                    <div key={activity._id} className="activity-item">
                                        <div className="avatar avatar-sm">
                                            {getInitials(activity.user?.name)}
                                        </div>
                                        <div className="activity-content">
                                            <p>
                                                <strong>{activity.user?.name}</strong>{' '}
                                                {getActivityDescription(activity)}
                                            </p>
                                            <span className="activity-time">
                                                {formatTime(activity.timestamp)}
                                            </span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* Members Tab */}
                {activeTab === 'members' && (
                    <div className="members-panel">
                        <div className="members-header">
                            <h3>Team Members</h3>
                            {isAdmin && (
                                <button
                                    className="btn btn-primary btn-sm"
                                    onClick={() => setShowAddMember(true)}
                                >
                                    + Add Member
                                </button>
                            )}
                        </div>
                        <div className="members-list">
                            {members.map((member) => (
                                <div key={member._id} className="member-item">
                                    <div className="member-info">
                                        <div className="avatar-wrapper">
                                            <div className="avatar">{getInitials(member.user?.name)}</div>
                                            {isUserOnline(member.user?._id) && (
                                                <span className="online-indicator"></span>
                                            )}
                                        </div>
                                        <div className="member-details">
                                            <span className="member-name">
                                                {member.user?.name}
                                                {member.user?._id === user?.id && ' (You)'}
                                            </span>
                                            <span className="member-email">{member.user?.email}</span>
                                        </div>
                                    </div>
                                    <div className="member-actions">
                                        {isAdmin && member.user?._id !== user?.id && member.user?._id !== workspace.owner?._id && (
                                            <>
                                                <select
                                                    value={member.role}
                                                    onChange={(e) => handleUpdateRole(member.user?._id, e.target.value)}
                                                    className="role-select"
                                                >
                                                    <option value="admin">Admin</option>
                                                    <option value="member">Member</option>
                                                    <option value="viewer">Viewer</option>
                                                </select>
                                                <button
                                                    className="btn btn-danger btn-sm"
                                                    onClick={() => handleRemoveMember(member.user?._id)}
                                                >
                                                    Remove
                                                </button>
                                            </>
                                        )}
                                        {(!isAdmin || member.user?._id === user?.id || member.user?._id === workspace.owner?._id) && (
                                            <span className={`badge badge-${member.role}`}>{member.role}</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </main>

            {/* Add Member Modal */}
            {showAddMember && (
                <div className="modal-overlay" onClick={() => setShowAddMember(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Add Team Member</h2>
                            <button className="modal-close" onClick={() => setShowAddMember(false)}>
                                ×
                            </button>
                        </div>
                        <form onSubmit={handleAddMember}>
                            {error && <div className="auth-error">{error}</div>}
                            <div className="form-group">
                                <label>Email Address</label>
                                <input
                                    type="email"
                                    className="input"
                                    placeholder="colleague@example.com"
                                    value={newMemberEmail}
                                    onChange={(e) => setNewMemberEmail(e.target.value)}
                                    required
                                    autoFocus
                                />
                            </div>
                            <div className="form-group">
                                <label>Role</label>
                                <select
                                    className="input"
                                    value={newMemberRole}
                                    onChange={(e) => setNewMemberRole(e.target.value)}
                                >
                                    <option value="admin">Admin - Full access</option>
                                    <option value="member">Member - Read & write</option>
                                    <option value="viewer">Viewer - Read only</option>
                                </select>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowAddMember(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={addingMember}>
                                    {addingMember ? 'Adding...' : 'Add Member'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Workspace;
