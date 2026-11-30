const { asyncWrapper } = require('../utils/asyncwrapper');
const appError = require('../utils/appError');
const logger = require('../config/logger');

const validateUpdateOrder = asyncWrapper(async (req, res, next) => {
    const { order_status } = req.body;

    if (!order_status) {
        logger.warn('Missing required order_status field');
        return next(new appError('Order status is required', 400));
    }

    next();
});

module.exports = {
    validateUpdateOrder
}