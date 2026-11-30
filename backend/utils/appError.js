class AppError extends Error {
  constructor(message, statusCode, statusMessage) {
    super(message); 
    this.statusCode = statusCode;
    this.statusMessage = statusMessage || (statusCode >= 500 ? 'error' : 'fail');
    Error.captureStackTrace(this, this.constructor);
  }

  static create(message, statusCode, statusMessage) {
    return new AppError(message, statusCode, statusMessage);
  }
}

module.exports = AppError;