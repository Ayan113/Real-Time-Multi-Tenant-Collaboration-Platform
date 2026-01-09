import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const useSocket = () => {
    const context = useContext(SocketContext);
    if (!context) {
        throw new Error('useSocket must be used within a SocketProvider');
    }
    return context;
};

export const SocketProvider = ({ children }) => {
    const { token, isAuthenticated } = useAuth();
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    const [currentWorkspace, setCurrentWorkspace] = useState(null);
    const [onlineUsers, setOnlineUsers] = useState([]);
    const [typingUsers, setTypingUsers] = useState([]);
    const listenersRef = useRef(new Map());

    // Connect socket when authenticated
    useEffect(() => {
        if (!isAuthenticated || !token) {
            if (socket) {
                socket.disconnect();
                setSocket(null);
                setIsConnected(false);
            }
            return;
        }

        // Use environment variable for production, fallback to current origin for dev
        const wsUrl = import.meta.env.VITE_WS_URL || window.location.origin;

        const newSocket = io(wsUrl, {
            auth: { token },
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 1000,
        });

        newSocket.on('connect', () => {
            console.log('Socket connected');
            setIsConnected(true);
        });

        newSocket.on('disconnect', () => {
            console.log('Socket disconnected');
            setIsConnected(false);
        });

        newSocket.on('connect_error', (error) => {
            console.error('Socket connection error:', error.message);
            setIsConnected(false);
        });

        newSocket.on('error', ({ message }) => {
            console.error('Socket error:', message);
        });

        // Presence events
        newSocket.on('presence-sync', ({ users }) => {
            setOnlineUsers(users);
        });

        newSocket.on('user-joined', ({ user }) => {
            setOnlineUsers(prev => {
                if (prev.find(u => u.id === user.id)) return prev;
                return [...prev, user];
            });
        });

        newSocket.on('user-left', ({ userId }) => {
            setOnlineUsers(prev => prev.filter(u => u.id !== userId));
            setTypingUsers(prev => prev.filter(u => u.userId !== userId));
        });

        newSocket.on('user-typing', ({ userId, name, isTyping }) => {
            setTypingUsers(prev => {
                if (isTyping) {
                    if (prev.find(u => u.userId === userId)) return prev;
                    return [...prev, { userId, name }];
                } else {
                    return prev.filter(u => u.userId !== userId);
                }
            });
        });

        setSocket(newSocket);

        return () => {
            newSocket.disconnect();
        };
    }, [isAuthenticated, token]);

    // Join workspace
    const joinWorkspace = useCallback((workspaceId) => {
        if (socket && workspaceId) {
            if (currentWorkspace && currentWorkspace !== workspaceId) {
                socket.emit('leave-workspace', currentWorkspace);
            }
            socket.emit('join-workspace', workspaceId);
            setCurrentWorkspace(workspaceId);
            setOnlineUsers([]);
            setTypingUsers([]);
        }
    }, [socket, currentWorkspace]);

    // Leave workspace
    const leaveWorkspace = useCallback(() => {
        if (socket && currentWorkspace) {
            socket.emit('leave-workspace', currentWorkspace);
            setCurrentWorkspace(null);
            setOnlineUsers([]);
            setTypingUsers([]);
        }
    }, [socket, currentWorkspace]);

    // Send typing indicator
    const sendTyping = useCallback((isTyping) => {
        if (socket && currentWorkspace) {
            socket.emit(isTyping ? 'typing-start' : 'typing-stop', {
                workspaceId: currentWorkspace
            });
        }
    }, [socket, currentWorkspace]);

    // Send message to workspace
    const sendMessage = useCallback((message) => {
        if (socket && currentWorkspace) {
            socket.emit('workspace-message', {
                workspaceId: currentWorkspace,
                message
            });
        }
    }, [socket, currentWorkspace]);

    // Add event listener
    const addEventListener = useCallback((event, callback) => {
        if (socket) {
            socket.on(event, callback);
            listenersRef.current.set(`${event}-${callback}`, { event, callback });
        }

        return () => {
            if (socket) {
                socket.off(event, callback);
                listenersRef.current.delete(`${event}-${callback}`);
            }
        };
    }, [socket]);

    // Remove event listener
    const removeEventListener = useCallback((event, callback) => {
        if (socket) {
            socket.off(event, callback);
        }
    }, [socket]);

    const value = {
        socket,
        isConnected,
        currentWorkspace,
        onlineUsers,
        typingUsers,
        joinWorkspace,
        leaveWorkspace,
        sendTyping,
        sendMessage,
        addEventListener,
        removeEventListener,
    };

    return (
        <SocketContext.Provider value={value}>
            {children}
        </SocketContext.Provider>
    );
};
