import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { workspacesAPI } from '../../services/api';
import './Dashboard.css';

const Dashboard = () => {
    const [workspaces, setWorkspaces] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [newWorkspace, setNewWorkspace] = useState({ name: '', description: '' });
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState('');

    const { user, logout } = useAuth();
    const { isConnected } = useSocket();
    const navigate = useNavigate();

    useEffect(() => {
        fetchWorkspaces();
    }, []);

    const fetchWorkspaces = async () => {
        try {
            const response = await workspacesAPI.getAll();
            setWorkspaces(response.data.data.workspaces);
        } catch (err) {
            console.error('Error fetching workspaces:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateWorkspace = async (e) => {
        e.preventDefault();
        setError('');
        setCreating(true);

        try {
            const response = await workspacesAPI.create(newWorkspace);
            setWorkspaces([response.data.data.workspace, ...workspaces]);
            setShowModal(false);
            setNewWorkspace({ name: '', description: '' });
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to create workspace');
        } finally {
            setCreating(false);
        }
    };

    const handleWorkspaceClick = (workspace) => {
        navigate(`/workspace/${workspace._id}`);
    };

    const getRoleBadgeClass = (role) => {
        const classes = {
            admin: 'badge-admin',
            member: 'badge-member',
            viewer: 'badge-viewer',
        };
        return classes[role] || 'badge-member';
    };

    const getInitials = (name) => {
        return name
            .split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    if (loading) {
        return (
            <div className="dashboard-loading">
                <div className="spinner"></div>
                <p>Loading workspaces...</p>
            </div>
        );
    }

    return (
        <div className="dashboard">
            {/* Header */}
            <header className="dashboard-header">
                <div className="header-left">
                    <div className="logo">
                        <span className="logo-icon">⚡</span>
                        <span className="logo-text">CollabSpace</span>
                    </div>
                </div>
                <div className="header-right">
                    <div className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
                        <span className="status-dot"></span>
                        <span>{isConnected ? 'Connected' : 'Connecting...'}</span>
                    </div>
                    <div className="user-menu">
                        <div className="avatar">{getInitials(user?.name || 'U')}</div>
                        <span className="user-name">{user?.name}</span>
                        <button className="btn btn-secondary btn-sm" onClick={logout}>
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="dashboard-main">
                <div className="dashboard-content">
                    <div className="dashboard-title-row">
                        <div>
                            <h1>Your Workspaces</h1>
                            <p className="subtitle">Collaborate with your team in real-time</p>
                        </div>
                        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                            <span>+</span> New Workspace
                        </button>
                    </div>

                    {workspaces.length === 0 ? (
                        <div className="empty-state">
                            <div className="empty-icon">📋</div>
                            <h2>No workspaces yet</h2>
                            <p>Create your first workspace to start collaborating with your team.</p>
                            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                                Create Workspace
                            </button>
                        </div>
                    ) : (
                        <div className="workspaces-grid">
                            {workspaces.map((workspace) => (
                                <div
                                    key={workspace._id}
                                    className="workspace-card"
                                    onClick={() => handleWorkspaceClick(workspace)}
                                >
                                    <div className="workspace-card-header">
                                        <div className="workspace-icon">
                                            {workspace.name.charAt(0).toUpperCase()}
                                        </div>
                                        <span className={`badge ${getRoleBadgeClass(workspace.role)}`}>
                                            {workspace.role}
                                        </span>
                                    </div>
                                    <h3>{workspace.name}</h3>
                                    <p className="workspace-description">
                                        {workspace.description || 'No description'}
                                    </p>
                                    <div className="workspace-meta">
                                        <span>{workspace.metadata?.memberCount || 1} members</span>
                                        <span>•</span>
                                        <span>
                                            Last active: {new Date(workspace.metadata?.lastActivityAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </main>

            {/* Create Workspace Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Create New Workspace</h2>
                            <button className="modal-close" onClick={() => setShowModal(false)}>
                                ×
                            </button>
                        </div>
                        <form onSubmit={handleCreateWorkspace}>
                            {error && <div className="auth-error">{error}</div>}
                            <div className="form-group">
                                <label htmlFor="workspaceName">Workspace Name</label>
                                <input
                                    id="workspaceName"
                                    type="text"
                                    className="input"
                                    placeholder="e.g., Marketing Team"
                                    value={newWorkspace.name}
                                    onChange={(e) => setNewWorkspace({ ...newWorkspace, name: e.target.value })}
                                    required
                                    autoFocus
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="workspaceDesc">Description (optional)</label>
                                <textarea
                                    id="workspaceDesc"
                                    className="input"
                                    placeholder="What is this workspace for?"
                                    rows={3}
                                    value={newWorkspace.description}
                                    onChange={(e) => setNewWorkspace({ ...newWorkspace, description: e.target.value })}
                                />
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={creating}>
                                    {creating ? 'Creating...' : 'Create Workspace'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Dashboard;
