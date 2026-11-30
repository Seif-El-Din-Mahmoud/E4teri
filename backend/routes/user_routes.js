const express = require('express');
const user_middleware = require('../middlewares/user_middleware');
const user_controller = require('../controllers/user_controller');
const httpLogger = require('../middlewares/http_logger')
const { protect } = require('../middlewares/protect');

const router = express.Router();

router.route('/auth/register')
    .post(httpLogger, user_middleware.validateRegistration, user_middleware.encryptPassword, user_controller.register);

router.route('/auth/login')
    .post(httpLogger, user_controller.login);

router.route('/me')
    .get(httpLogger, protect, user_controller.me);

module.exports = router;
