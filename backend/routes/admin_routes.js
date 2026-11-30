const express = require('express');
const httpLogger = require('../middlewares/http_logger');
const { protectAdmin } = require('../middlewares/protect');
const admin_middleware = require('../middlewares/admin_middleware');
const admin_controller = require('../controllers/admin_controller');

const router = express.Router();

router.route('/')
    .get(httpLogger, protectAdmin, admin_controller.getAllOrders);


router.route('/assign-courier')
    .post(httpLogger, protectAdmin, admin_controller.assignCourierOrder);

router.route('/get-courier-assignments/:id')
    .get(httpLogger, protectAdmin, admin_controller.getCourierAssignments);

router.route('/get-couriers')
    .get(httpLogger, protectAdmin, admin_controller.getCouriers);


router.route('/:id')
    .patch(httpLogger, protectAdmin, admin_middleware.validateUpdateOrder, admin_controller.updateOrder)
    .delete(httpLogger, protectAdmin, admin_controller.deleteOrder);

module.exports = router;