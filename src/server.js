// server.js
require('dotenv').config();

const app = require('./app');
const { testConnection } = require('./config/db.config');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Test DB connection first
    await testConnection();

    const server = app.listen(PORT, () => {
      console.log(`🚀 Server running in ${process.env.NODE_ENV} mode`);
      console.log(`📍 Listening on port ${PORT}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('SIGTERM received. Shutting down gracefully...');
      server.close(() => {
        console.log('Process terminated');
      });
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
