const express = require('express');
const httpLogger = require('../middlewares/http_logger');
const { protectBusiness, protectCourier } = require('../middlewares/protect');
const order_middleware = require('../middlewares/order_middleware');
const order_controller = require('../controllers/order_controller');

const router = express.Router();

router.route('/')
    .post(httpLogger, protectBusiness, order_middleware.validateCreateOrder, order_controller.createOrder)
    .get(httpLogger, protectBusiness, order_controller.getMyOrders);

router.route('/:id')
    .get(httpLogger, protectBusiness, order_middleware.checkOrderOwnership, order_controller.getOrderDetails)
    .delete(httpLogger, protectBusiness, order_middleware.checkOrderOwnership, order_controller.cancelOrder);

module.exports = router;
