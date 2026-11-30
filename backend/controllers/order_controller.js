const { asyncWrapper } = require('../utils/asyncWrapper');
const appError = require('../utils/appError');
const logger = require('../config/logger');
const order_repo = require('../repo/order_repo');
const user_repo = require('../repo/user_repo');

const createOrder = asyncWrapper(async (req, res, next) => {
    const { order, package: pkg } = req.body;

    const orderData = {
        pickup_address: order.pickup_address,
        dropoff_address: order.dropoff_address,
        delivery_time: order.delivery_time,
        business_id: req.user.id,
        order_status: 'pending'
    };

    const packageData = {
        customer_name: pkg.customer_name,
        customer_number: pkg.customer_number,
        price: pkg.price,
        package_name: pkg.package_name
    };

    const result = await order_repo.createOrder(orderData, packageData);

    logger.info(`Order created successfully with ID: ${result.order.id} by user ID: ${req.user.id}`);

    res.status(201).json({
        status: "success",
        message: "Order created successfully",
        data: {
            order: result.order,
            package: result.package
        }
    });
});

const getMyOrders = asyncWrapper(async (req, res, next) => {
    const orders = await order_repo.findOrdersByBusinessId(req.user.id);
    logger.info(`Retrieved ${orders.length} orders for user ID: ${req.user.id}`);

    res.status(200).json({
        status: "success",
        message: "Orders retrieved successfully",
        data: {
            orders
        }
    });
});

const getOrderDetails = asyncWrapper(async (req, res, next) => {
    const order = req.order;
    const pkg = await order_repo.findPackageByOrderId(order.id);
    const courierInfo = await order_repo.findCourierByOrderId(order.id);

    logger.info(`Retrieved details for Order ID: ${order.id}`);

    res.status(200).json({
        status: "success",
        message: "Order details retrieved successfully",
        data: {
            order,
            package: pkg,
            courier: courierInfo
        }
    });
});

const cancelOrder = asyncWrapper(async (req, res, next) => {
    const order = req.order;

    if (order.order_status !== 'pending') {
        logger.warn(`Order #${order.id} cannot be cancelled because its status is '${order.order_status}'`);
        return next(new appError('Only pending orders can be cancelled', 400));
    }

    await order_repo.cancelOrder(order);
    logger.info(`Order #${order.id} cancelled and removed from database successfully`);

    res.status(200).json({
        status: "success",
        message: "Order cancelled and removed from database successfully"
    });
});

module.exports = {
    createOrder,
    getMyOrders,
    getOrderDetails,
    cancelOrder,
};
