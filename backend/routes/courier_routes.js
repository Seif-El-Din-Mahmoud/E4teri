const express = require('express');
const httpLogger = require('../middlewares/http_logger');
const { protectCourier } = require('../middlewares/protect');
const courier_middleware = require('../middlewares/courier_middleware');
const courier_controller = require('../controllers/courier_controller');

const router = express.Router();

// feature 7: list assigned orders
router.route('/courier/assigned')
    .get(httpLogger, protectCourier, courier_controller.getCourierOrders);

// feature 7: accept or decline
router.route('/:id/respond')
    .patch(httpLogger, protectCourier, courier_middleware.validateRespond, courier_middleware.checkCourierAssignment, courier_controller.respondToAssignment);

// feature 8: update status
router.route('/:id/status')
    .patch(httpLogger, protectCourier, courier_middleware.validateCourierStatus, courier_middleware.checkCourierAssignment, courier_controller.updateOrderStatus);

module.exports = router;