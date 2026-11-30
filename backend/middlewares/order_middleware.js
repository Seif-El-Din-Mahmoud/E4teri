const { asyncWrapper } = require('../utils/asyncWrapper');
const appError = require('../utils/appError');
const logger = require('../config/logger');
const order_repo = require('../repo/order_repo');

const validateCreateOrder = asyncWrapper(async (req, res, next) => {
    const { order, package: pkg } = req.body;

    if (!order || !pkg) {
        logger.warn('Order and package objects are required');
        return next(new appError('Both order and package objects are required', 400));
    }

    const { pickup_address, dropoff_address, delivery_time } = order;
    const { customer_name, customer_number, price, package_name } = pkg;

    if (!pickup_address || !dropoff_address || !delivery_time) {
        logger.warn('Missing required order fields');
        return next(new appError('Order fields required: pickup_address, dropoff_address, delivery_time', 400));
    }

    if (!customer_name || !customer_number || price === undefined || price === null || !package_name) {
        logger.warn('Missing required package fields');
        return next(new appError('Package fields required: customer_name, customer_number, price, package_name', 400));
    }

    if (isNaN(new Date(delivery_time).getTime())) {
        logger.warn(`Invalid delivery time: ${delivery_time}`);
        return next(new appError('Invalid delivery_time format', 400));
    }

    if (isNaN(Number(price)) || Number(price) < 0) {
        logger.warn(`Invalid package price: ${price}`);
        return next(new appError('Price must be a valid positive number', 400));
    }

    logger.debug('Order and package data are valid');
    next();
});

const checkOrderOwnership = asyncWrapper(async (req, res, next) => {
    const { id } = req.params;
    const order = await order_repo.findOrderById(id);

    if (!order) {
        logger.warn(`Order not found with ID: ${id}`);
        return next(new appError('Order not found', 404));
    }

    if (order.business_id !== req.user.id) {
        logger.warn(`Forbidden: User ID ${req.user.id} attempted to access Order ID ${id} owned by Business ID ${order.business_id}`);
        return next(new appError('You do not have permission to access this order', 403));
    }

    req.order = order;
    logger.debug(`Order ownership verified for User ID ${req.user.id} on Order ID ${id}`);
    next();
});



module.exports = {
    validateCreateOrder,
    checkOrderOwnership
};
