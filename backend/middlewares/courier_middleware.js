const { asyncWrapper } = require('../utils/asyncWrapper');
const appError = require('../utils/appError');
const logger = require('../config/logger');
const order_repo = require('../repo/order_repo');
const courier_repo = require('../repo/courier_repo');

// statuses a courier is allowed to send
const ALLOWED_COURIER_STATUSES = ['picked_up', 'in_transit', 'delivered'];

// accepted must be a real true or false
const validateRespond = (req, res, next) => {
    if (typeof req.body.accepted !== 'boolean') {
        logger.warn('Invalid or missing "accepted" field');
        return next(new appError('"accepted" is required and must be true or false', 400));
    }
    next();
};

// rejects any status that is not picked_up, in_transit or delivered
const validateCourierStatus = (req, res, next) => {
    const { order_status } = req.body;
    if (!ALLOWED_COURIER_STATUSES.includes(order_status)) {
        logger.warn(`Invalid courier status value: ${order_status}`);
        return next(new appError(`order_status must be one of: ${ALLOWED_COURIER_STATUSES.join(', ')}`, 400));
    }
    next();
};

// makes sure the order exists and is assigned to the logged in courier
const checkCourierAssignment = asyncWrapper(async (req, res, next) => {
    const { id } = req.params;
    const order = await order_repo.findOrderById(id);

    if (!order) {
        logger.warn(`Order not found with ID: ${id}`);
        return next(new appError('Order not found', 404));
    }

    const assignment = await courier_repo.findAssignment(id, req.user.id);
    if (!assignment) {
        logger.warn(`Forbidden: Courier ID ${req.user.id} is not assigned to Order ID ${id}`);
        return next(new appError('This order is not assigned to you', 403));
    }

    // pass both to the controller so it does not query again
    req.order = order;
    req.assignment = assignment;
    next();
});

module.exports = {
    validateRespond,
    validateCourierStatus,
    checkCourierAssignment
};