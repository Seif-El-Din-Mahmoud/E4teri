const logger = require('../config/logger');

const httpLogger = (req, res, next) => {
    const fullUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    logger.http(`${req.method} ${fullUrl}`);
    next();
};

module.exports = httpLogger;
