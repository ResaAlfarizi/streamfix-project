/**
 * Week 4: Graceful Error Handling Middleware
 * Provides consistent error responses and prevents system crashes
 */

// Not Found handler
const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

// Global error handler
const errorHandler = (err, req, res, next) => {
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  
  // Log error details (in production, send to logging service)
  console.error('Error occurred:', {
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    method: req.method,
    path: req.path,
    timestamp: new Date().toISOString()
  });

  // Week 4: Graceful degradation response
  res.status(statusCode).json({
    error: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    timestamp: new Date().toISOString(),
    path: req.path,
    
    // Provide fallback suggestions
    ...(statusCode >= 500 && {
      suggestion: 'Service temporarily unavailable. Some features may still work.',
      canRetry: true
    })
  });
};

// Database connection error handler
const handleDatabaseError = (error, req, res, next) => {
  if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
    console.error('Database connection error:', error);
    
    return res.status(503).json({
      error: 'Database temporarily unavailable',
      message: 'Please try again in a few moments',
      canBrowse: true, // Frontend knows some features still work
      fallbackMode: true
    });
  }
  
  next(error);
};

module.exports = {
  notFound,
  errorHandler,
  handleDatabaseError
};
