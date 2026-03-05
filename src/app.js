const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');

// Import error handling middleware
const {
  errorHandlerWithLogging,
  handleNotFound
} = require('./middlewares/errorHandler.middleware');
const ApiResponse = require('./utils/response');

// Import security middleware
const {
  securityHeaders,
  requestSizeLimiter
} = require('./middlewares/security.middleware');

// Import CORS configuration
const { corsOptions } = require('./config/cors.config');

const app = express();

// Trust proxy for rate limiting and IP detection
app.set('trust proxy', 1);

// Apply security headers
app.use(securityHeaders);

// CORS configuration
app.use(cors(corsOptions));

// Request size limiting
app.use(requestSizeLimiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Cookie parsing middleware
app.use(cookieParser(process.env.COOKIE_SECRET));

// Static files
app.use(express.static(path.join(__dirname, '../public')));

// Health check endpoints
app.get('/', (req, res) => {
  ApiResponse.success(
    res,
    {
      service: 'Gitcash API',
      version: '1.0.0',
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    },
    'Gitcash API Server Running'
  );
});

app.get('/api/health', (req, res) => {
  ApiResponse.success(
    res,
    {
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    },
    'API is healthy'
  );
});

// API Routes
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const adminRoutes = require('./routes/admin.routes');

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);

// Handle unhandled routes (404)
app.all('*', handleNotFound);

// Global error handling middleware (must be last)
app.use(errorHandlerWithLogging);

module.exports = app;
