const {asyncWrapper}=require('../utils/asyncwrapper');
const appError=require('../utils/appError');
const logger = require('../config/logger');
const JWT= require('../utils/jwt');
const user_repo = require('../repo/user_repo');

const protect = asyncWrapper(async (req, res, next) => {
    let token;
    const authHeader = req.headers.authorization || req.headers.Authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    }

    if (!token) {
        logger.warn('Access denied: No token provided');
        return next(new appError('You are not logged in! Please log in to get access.', 401));
    }

    const decoded = JWT.verifyToken(token);
    const currentUser = await user_repo.findUserById(decoded.id);
    if (!currentUser) {
        logger.warn(`Access denied: User with ID ${decoded.id} no longer exists`);
        return next(new appError('The user belonging to this token no longer exists.', 401));
    }

    req.user = currentUser;
    logger.debug(`User authenticated: ${currentUser.email} [${currentUser.role}]`);
    next();
});

const restrictTo = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            logger.warn(`Forbidden: User with role '${req.user ? req.user.role : 'guest'}' tried accessing restricted route`);
            return next(new appError('You do not have permission to perform this action', 403));
        }
        next();
    };
};

const protectAdmin = [protect, restrictTo('admin')];
const protectBusiness = [protect, restrictTo('business')];
const protectCourier = [protect, restrictTo('courier')];

module.exports = {
    protect,
    restrictTo,
    protectAdmin,
    protectBusiness,
    protectCourier
};
