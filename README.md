# Real-Time Multi-Tenant Collaboration Platform

A production-grade MERN stack application featuring real-time collaboration, multi-tenant workspaces with isolation, JWT authentication, and role-based access control.

![Node.js](https://img.shields.io/badge/Node.js-18+-green)
![React](https://img.shields.io/badge/React-18.2-blue)
![MongoDB](https://img.shields.io/badge/MongoDB-6+-green)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.6-black)

## 🚀 Features

- **Multi-Tenant Architecture**: Isolated workspaces with shared database, application-layer tenant isolation
- **Real-Time Collaboration**: WebSocket-based presence system, live activity feeds, typing indicators
- **Role-Based Access Control**: Three-tier permission system (Admin > Member > Viewer)
- **JWT Authentication**: Secure token-based authentication with bcrypt password hashing
- **Activity Logging**: Comprehensive audit trail for all workspace actions
- **Responsive UI**: Modern dark theme with glassmorphism effects

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Client (React + Vite)                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │  AuthContext │  │SocketContext│  │   API Services   │   │
│  └──────────────┘  └──────────────┘  └──────────────────┘   │
└────────────────────────────┬────────────────────────────────┘
                             │ HTTP / WebSocket
┌────────────────────────────┴────────────────────────────────┐
│                  Server (Node.js + Express)                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │ JWT Middleware│  │    RBAC     │  │   Socket.IO      │   │
│  └──────────────┘  └──────────────┘  └──────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              REST API Controllers                     │   │
│  │  • Auth  • Workspaces  • Members  • Activities       │   │
│  └──────────────────────────────────────────────────────┘   │
└────────────────────────────┬────────────────────────────────┘
                             │
┌────────────────────────────┴────────────────────────────────┐
│                        MongoDB                               │
│  ┌──────────┐ ┌───────────┐ ┌────────┐ ┌──────────────┐     │
│  │  Users   │ │ Workspaces│ │ Members│ │ ActivityLogs │     │
│  └──────────┘ └───────────┘ └────────┘ └──────────────┘     │
└─────────────────────────────────────────────────────────────┘
```

## 📁 Project Structure

```
├── server/                     # Backend
│   ├── config/                 # Configuration files
│   │   ├── database.js         # MongoDB connection
│   │   └── socket.js           # Socket.IO setup
│   ├── controllers/            # Route handlers
│   │   ├── authController.js
│   │   ├── workspaceController.js
│   │   ├── memberController.js
│   │   └── activityController.js
│   ├── middleware/             # Auth & RBAC middleware
│   │   ├── auth.js             # JWT verification
│   │   └── rbac.js             # Role-based access
│   ├── models/                 # MongoDB schemas
│   │   ├── User.js
│   │   ├── Workspace.js
│   │   ├── Member.js
│   │   └── ActivityLog.js
│   ├── routes/                 # API routes
│   ├── socket/                 # Socket.IO handlers
│   │   └── handlers.js         # Real-time events
│   └── index.js                # Entry point
│
├── client/                     # Frontend
│   ├── src/
│   │   ├── context/            # React Context
│   │   │   ├── AuthContext.jsx
│   │   │   └── SocketContext.jsx
│   │   ├── pages/              # Page components
│   │   │   ├── Login/
│   │   │   ├── Register/
│   │   │   ├── Dashboard/
│   │   │   └── Workspace/
│   │   ├── services/           # API layer
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   └── index.html
│
└── README.md
```

## 🔧 Installation

### Prerequisites

- Node.js 18+
- MongoDB 6+ (local or Atlas)
- npm or yarn

### Setup

1. **Clone and install dependencies**

```bash
# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

2. **Configure environment**

```bash
# In server directory, copy .env.example to .env
cp .env.example .env

# Edit .env with your settings:
# - MONGODB_URI: Your MongoDB connection string
# - JWT_SECRET: A secure random string for JWT signing
```

3. **Start development servers**

```bash
# Terminal 1: Start backend (from server directory)
npm run dev

# Terminal 2: Start frontend (from client directory)
npm run dev
```

4. **Access the application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:5000/api

## 🔐 Authentication & Authorization

### Role Hierarchy

| Role   | Permissions                                    |
|--------|-----------------------------------------------|
| Admin  | Full access - manage workspace, members, roles |
| Member | Read/write access - view and participate       |
| Viewer | Read-only access - view workspace and activity |

### JWT Authentication Flow

1. User registers/logs in → receives JWT token
2. Token stored in localStorage
3. Token sent in `Authorization: Bearer <token>` header
4. Server validates token on protected routes

## 📡 API Endpoints

### Authentication
| Method | Endpoint           | Description          |
|--------|-------------------|----------------------|
| POST   | /api/auth/register | Register new user   |
| POST   | /api/auth/login    | User login          |
| GET    | /api/auth/me       | Get current user    |
| PUT    | /api/auth/profile  | Update profile      |
| POST   | /api/auth/logout   | Logout              |

### Workspaces
| Method | Endpoint             | Auth   | Description           |
|--------|---------------------|--------|----------------------|
| GET    | /api/workspaces     | All    | List user's workspaces |
| POST   | /api/workspaces     | All    | Create workspace      |
| GET    | /api/workspaces/:id | Member | Get workspace details |
| PUT    | /api/workspaces/:id | Admin  | Update workspace      |
| DELETE | /api/workspaces/:id | Admin  | Delete workspace      |

### Members
| Method | Endpoint                           | Auth  | Description      |
|--------|-----------------------------------|-------|------------------|
| GET    | /api/workspaces/:id/members       | All   | List members     |
| POST   | /api/workspaces/:id/members       | Admin | Add member       |
| PUT    | /api/workspaces/:id/members/:uid  | Admin | Update role      |
| DELETE | /api/workspaces/:id/members/:uid  | Admin | Remove member    |

### Activities
| Method | Endpoint                          | Description            |
|--------|----------------------------------|------------------------|
| GET    | /api/workspaces/:id/activities   | Get activity logs      |

## 🔌 Real-Time Events (Socket.IO)

### Client → Server
| Event            | Payload         | Description              |
|-----------------|-----------------|--------------------------|
| join-workspace  | workspaceId     | Join workspace room      |
| leave-workspace | workspaceId     | Leave workspace room     |
| typing-start    | { workspaceId } | Start typing indicator   |
| typing-stop     | { workspaceId } | Stop typing indicator    |

### Server → Client
| Event           | Payload        | Description              |
|-----------------|----------------|--------------------------|
| user-joined     | { user }       | User joined workspace    |
| user-left       | { userId }     | User left workspace      |
| presence-sync   | { users }      | Current online users     |
| activity-update | { activity }   | New activity occurred    |
| member-added    | { member }     | Member added to workspace|
| member-updated  | { member }     | Member role changed      |
| member-removed  | { userId }     | Member removed           |

## 🗄️ Database Schema

### User
```javascript
{
  email: String (unique),
  password: String (hashed),
  name: String,
  avatar: String,
  isActive: Boolean,
  lastSeen: Date
}
```

### Workspace
```javascript
{
  name: String,
  description: String,
  owner: ObjectId (ref: User),
  slug: String (unique),
  settings: {
    isPublic: Boolean,
    allowInvites: Boolean,
    maxMembers: Number
  },
  metadata: {
    memberCount: Number,
    lastActivityAt: Date
  }
}
```

### Member (Junction Table)
```javascript
{
  user: ObjectId (ref: User),
  workspace: ObjectId (ref: Workspace),
  role: 'admin' | 'member' | 'viewer',
  invitedBy: ObjectId (ref: User),
  joinedAt: Date
}
// Compound index: { user: 1, workspace: 1 } - unique
```

### ActivityLog
```javascript
{
  workspace: ObjectId (ref: Workspace),
  user: ObjectId (ref: User),
  action: 'join' | 'leave' | 'create' | 'update' | 'delete' | 'invite' | 'role_change',
  targetType: 'workspace' | 'member' | 'document',
  targetId: ObjectId,
  metadata: Object,
  timestamp: Date
}
// Index: { workspace: 1, timestamp: -1 }
```

## 🚀 Scalability Considerations

- **Compound indexes** on Member collection for efficient permission lookups
- **Connection pooling** in MongoDB with configurable pool size
- **Socket.IO rooms** for efficient broadcast to workspace members only
- **Stateless JWT** authentication for horizontal scaling
- **Activity logs with TTL** index option for automatic cleanup

## 📝 License

MIT License - See [LICENSE](LICENSE) for details.
