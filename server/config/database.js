const mongoose = require('mongoose');

let mongoServer = null;

const connectDB = async () => {
  try {
    let uri = process.env.MONGODB_URI;

    // If local MongoDB fails, use in-memory MongoDB for development
    if (process.env.NODE_ENV !== 'production') {
      try {
        // First try to connect to the configured MongoDB
        await mongoose.connect(uri, {
          maxPoolSize: 10,
          serverSelectionTimeoutMS: 3000,
          socketTimeoutMS: 45000,
        });
        console.log(`MongoDB Connected: ${mongoose.connection.host}`);
      } catch (mongoError) {
        console.log('Local MongoDB not available, starting in-memory database...');

        // Use MongoDB Memory Server as fallback
        const { MongoMemoryServer } = require('mongodb-memory-server');
        mongoServer = await MongoMemoryServer.create();
        uri = mongoServer.getUri();

        await mongoose.connect(uri, {
          maxPoolSize: 10,
        });
        console.log('MongoDB In-Memory Server Connected');
        console.log('⚠️  Note: Data will be lost when server restarts');
      }
    } else {
      // Production: fail if MongoDB is not available
      await mongoose.connect(uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });
      console.log(`MongoDB Connected: ${mongoose.connection.host}`);
    }

    // Handle connection events
    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected.');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('MongoDB reconnected');
    });

    return mongoose.connection;
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

// Cleanup function for graceful shutdown
const closeDB = async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
};

module.exports = { connectDB, closeDB };
