const { asyncWrapper } = require('../utils/asyncwrapper');
const appError = require('../utils/appError');
const logger = require('../config/logger');
const order_repo = require('../repo/order_repo');
const user_repo = require('../repo/user_repo');

const getAllOrders = asyncWrapper(async (req, res, next) => {
    const orders = await order_repo.getAllOrders();
    logger.info(`Retrieved ${orders.length} orders from database`);

    res.status(200).json({
        status: "success",
        message: "Orders retrieved successfully",
        data: {
            orders
        }
    });
});

const updateOrder = asyncWrapper(async (req, res, next) => {
    const order = req.params.id;
    const updateData = req.body;
    const updatedOrder = await order_repo.updateOrder(order, updateData);

    logger.info(`Order #${updatedOrder.id} updated successfully`);

    res.status(200).json({
        status: "success",
        message: "Order updated successfully",
        data: {
            order: updatedOrder
        }
    });
});

const assignCourierOrder = asyncWrapper(async (req, res, next) => {
    const { order_id, courier_id } = req.body;

    if (!order_id || !courier_id) {
        return next(new appError('order_id and courier_id are required', 400));
    }

    const order = await order_repo.findOrderById(order_id);

    if (!order) {
        return next(new appError('Order not found', 404));
    }

    const courier = await user_repo.findUserById(courier_id);

    if (!courier || courier.role !== 'courier') {
        return next(new appError('Invalid courier ID', 400));
    }

    const result = await order_repo.assignCourierOrder(
        order_id,
        courier_id
    );

    logger.info(
        `Order #${order_id} ${result.reassigned ? 'reassigned' : 'assigned'} to courier #${courier_id}`
    );

    res.status(200).json({
        status: 'success',
        message: result.reassigned
            ? 'Order reassigned to courier successfully'
            : 'Order assigned to courier successfully',
        data: result
    });
});

const getCourierAssignments = asyncWrapper(async (req, res, next) => {
    const courier_id = req.params.id;
    const assignments = await order_repo.getCourierAssignments(courier_id);

    logger.info(`Retrieved ${assignments.length} assignments for Courier ID: ${courier_id}`);

    res.status(200).json({
        status: "success",
        message: "Courier assignments retrieved successfully",
        data: {
            assignments
        }
    });
});

const deleteOrder = asyncWrapper(async (req, res, next) => {
    const order_id = req.params.id;

    await order_repo.deleteOrder(order_id);
    logger.info(`Order #${order_id} deleted from database successfully`);

    res.status(200).json({
        status: "success",
        message: "Order deleted from database successfully"
    });
});

// lists all couriers so the admin can pick one to assign
const getCouriers = asyncWrapper(async (req, res, next) => {
    const couriers = await user_repo.findAllCouriers();
    logger.info(`Retrieved ${couriers.length} couriers`);

    res.status(200).json({
        status: "success",
        message: "Couriers retrieved successfully",
        data: {
            couriers
        }
    });
});

module.exports = {
    getAllOrders,
    updateOrder,
    assignCourierOrder,
    getCouriers,
    getCourierAssignments,
    deleteOrder,
};
