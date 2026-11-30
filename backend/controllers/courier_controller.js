const { asyncWrapper } = require('../utils/asyncWrapper');
const appError = require('../utils/appError');
const logger = require('../config/logger');
const courier_repo = require('../repo/courier_repo');

// each status can only move to the next one in this list
const STATUS_FLOW = {
    pending: 'picked_up',
    picked_up: 'in_transit',
    in_transit: 'delivered'
};

// feature 7: list the logged in courier's assigned orders
const getCourierOrders = asyncWrapper(async (req, res, next) => {
    const orders = await courier_repo.findAssignedOrdersByCourierId(req.user.id);
    logger.info(`Retrieved ${orders.length} assigned orders for courier ID: ${req.user.id}`);

    res.status(200).json({
        status: "success",
        message: "Assigned orders retrieved successfully",
        data: {
            orders
        }
    });
});

// feature 7: courier accepts or declines an assignment
const respondToAssignment = asyncWrapper(async (req, res, next) => {
    const { accepted } = req.body;
    const order = req.order;
    const assignment = req.assignment;

    // can't respond once the delivery has started
    if (order.order_status !== 'pending') {
        return next(new appError(`Cannot respond: order is already '${order.order_status}'`, 400));
    }

    // can't accept twice
    if (assignment.accepted === true) {
        return next(new appError('You have already accepted this order', 400));
    }

    if (accepted) {
        await courier_repo.acceptAssignment(assignment);
        logger.info(`Courier #${req.user.id} accepted Order #${order.id}`);
    } else {
        await courier_repo.declineAssignment(assignment);
        logger.info(`Courier #${req.user.id} declined Order #${order.id}`);
    }

    res.status(200).json({
        status: "success",
        message: accepted ? "Order accepted successfully" : "Order declined successfully"
    });
});

// feature 8: courier moves the order to the next status
const updateOrderStatus = asyncWrapper(async (req, res, next) => {
    const { order_status } = req.body;
    const order = req.order;
    const assignment = req.assignment;

    // courier must accept before working on the order
    if (assignment.accepted !== true) {
        return next(new appError('You must accept the order before updating its status', 400));
    }

    // look up the only status allowed next
    const expectedNext = STATUS_FLOW[order.order_status];

    // delivered has no next status
    if (!expectedNext) {
        return next(new appError('This order is already delivered', 400));
    }

    // blocks skipping steps or going backwards
    if (order_status !== expectedNext) {
        return next(new appError(
            `Invalid status change: order is '${order.order_status}', the next allowed status is '${expectedNext}'`,
            400
        ));
    }

    const updatedOrder = await courier_repo.updateOrderStatus(order, order_status);
    logger.info(`Order #${order.id} status changed to '${order_status}' by courier #${req.user.id}`);

    res.status(200).json({
        status: "success",
        message: "Order status updated successfully",
        data: {
            order: updatedOrder
        }
    });
});

module.exports = {
    getCourierOrders,
    respondToAssignment,
    updateOrderStatus
};