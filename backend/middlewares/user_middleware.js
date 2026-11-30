const {asyncWrapper}=require('../utils/asyncwrapper');
const appError=require('../utils/appError');
const logger = require('../config/logger');
const bcrypt = require('bcrypt')

const user_repo = require('../repo/user_repo');

const validateRegistration = asyncWrapper(async (req, res, next) => {
    const {name, email, password, phone_number, role} = req.body;
    
    if(!name || !email || !password || !phone_number || !role){
        logger.warn('All fields are required');
        return next(new appError('All fields are required', 400));
    }
    logger.debug(`All inputs exist`)
    
    const user = await user_repo.findUserByEmail(email);
    if(user){
        logger.warn('User already exists');
        return next(new appError('User already exists', 400));
    }
    logger.debug(`the email: ${email} is valid`)        
    
    const phone = await user_repo.findUserByPhone(phone_number);
    if(phone){
        logger.warn('Phone number already exists');
        return next(new appError('Phone number already exists', 400));
    }
    logger.debug(`the phone_number: ${phone_number} is valid`)
    
    const roleRegex = /^(business|admin|courier)$/;
    if (!roleRegex.test(role)) {
        logger.warn(`Invalid role: ${role}`);
        return next(new appError('Invalid role. Allowed roles: business, admin, courier', 400));
    }
    logger.debug(`the role: ${role} is valid`)
    logger.debug(`inputs are valid`)
    next();
});

const encryptPassword = asyncWrapper(async (req, res, next) => {
    const {password} = req.body;
    try{
        const hashedPassword = await bcrypt.hash(password, 10);
        req.body.password = hashedPassword;
        logger.debug(`password is encrypted`)
        next();
    }catch(error){
        logger.error('Error encrypting password');
        return next(new appError('Error encrypting password', 500));
    }
});



module.exports={
    validateRegistration,
    encryptPassword
}