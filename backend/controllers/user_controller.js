const { asyncWrapper } = require('../utils/asyncwrapper');
const appError = require('../utils/appError');
const logger = require('../config/logger');
const JWT = require('../utils/jwt');
const bcrypt = require('bcrypt');
const user_repo = require('../repo/user_repo');

const register = asyncWrapper(async (req, res, next) => {
    const input = req.body;
    const user = await user_repo.register(input);
    logger.info('User registered successfully', user.email);
    res.status(201).json({
        status: "success",
        message: 'User registered successfully',
        data: {
            user_id: user.id,
            role: user.role,
            name: user.name,
            email: user.email,
        }
    });
});

const login = asyncWrapper(async (req, res, next) => {
    const { email, password } = req.body;
    const user = await user_repo.findUserByEmail(email);
    if (!user) {
        logger.warn('User not found');
        return next(new appError('User not found', 404));
    }
    logger.debug(`the email: ${email} is valid`)
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
        logger.warn('Invalid password');
        return next(new appError('Invalid password', 401));
    }
    const token = JWT.generateToken({ id: user.id, role: user.role });
    logger.info('User logged in successfully', user.email);
    res.status(200).json({
        status: "success",
        message: 'User logged in successfully',
        data: {
            user_id: user.id,
            role: user.role,
            name: user.name,
            email: user.email,
            token: token
        }
    });
});

const me = asyncWrapper(async (req, res, next) => {
    const user = req.user.id;
    const userDetails = await user_repo.findUserById(user);
    if (!userDetails) {
        logger.warn('User not found');
        return next(new appError('User not found', 404));
    }
    res.status(200).json({
        status: "success",
        message: 'User details retrieved successfully',
        data: {
            user_id: userDetails.id,
            name: userDetails.name,
            email: userDetails.email,
            role: userDetails.role,
            phone_number: userDetails.phone_number
        }
    });
});

module.exports = {
    register,
    login,
    me
}   
