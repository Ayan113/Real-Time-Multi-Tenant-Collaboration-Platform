require('dotenv').config();

const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { connectDB, closeDB } = require('./config/database');
const { initializeSocket } = require('./config/socket');
const { initializeSocketHandlers } = require('./socket');
const routes = require('./routes');

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
const io = initializeSocket(server);
initializeSocketHandlers(io);

// Security middleware
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// CORS configuration
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Request logging
if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
}

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// API routes
app.use('/api', routes);

// Serve frontend in production
const path = require('path');
if (process.env.NODE_ENV === 'production') {
    // Serve static files from the React app build
    app.use(express.static(path.join(__dirname, '../client/dist')));

    // Handle React routing - serve index.html for non-API routes
    app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
            return next();
        }
        res.sendFile(path.join(__dirname, '../client/dist/index.html'));
    });
} else {
    // Root route for development
    app.get('/', (req, res) => {
        res.json({
            success: true,
            message: 'Real-Time Multi-Tenant Collaboration Platform API',
            version: '1.0.0',
            docs: '/api/health',
        });
    });
}

// 404 handler for API routes
app.use('/api/*', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'API route not found',
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);

    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal server error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
});

// Start server - Use 5001 to avoid macOS AirPlay on port 5000
const PORT = process.env.PORT || 5001;

const startServer = async () => {
    try {
        // Connect to database
        await connectDB();

        server.listen(PORT, () => {
            console.log(`
╔═══════════════════════════════════════════════════════════╗
║     Real-Time Multi-Tenant Collaboration Platform         ║
╠═══════════════════════════════════════════════════════════╣
║  Server running on port: ${PORT}                            ║
║  Environment: ${process.env.NODE_ENV || 'development'}                          ║
║  API: http://localhost:${PORT}/api                          ║
║  WebSocket: ws://localhost:${PORT}                          ║
╚═══════════════════════════════════════════════════════════╝
      `);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

// Handle graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received. Shutting down gracefully...');
    server.close(async () => {
        await closeDB();
        console.log('Server closed');
        process.exit(0);
    });
});

process.on('SIGINT', async () => {
    console.log('SIGINT received. Shutting down gracefully...');
    server.close(async () => {
        await closeDB();
        console.log('Server closed');
        process.exit(0);
    });
});

startServer();

module.exports = { app, server };
