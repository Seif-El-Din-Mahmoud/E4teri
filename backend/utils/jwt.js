const jwt = require('jsonwebtoken');
const AppError = require('./appError');

const SECRET = process.env.JWT_SECRET;
const EXPIRATION = process.env.JWT_EXPIRATION;

const generateToken = (payload) => {
    return jwt.sign(payload, SECRET, { expiresIn: EXPIRATION });
};

const verifyToken = (token) => {
    try {
        return jwt.verify(token, SECRET);
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            throw AppError.create('Token has expired, please log in again', 401);
        }
        throw AppError.create('Invalid token, please log in again', 401);
    }
};

module.exports = { generateToken, verifyToken };
