const User = require('../models/Users');


function register(user) {
    return User.create(user);
}

function findUserByEmail(email) {
    return User.findOne({ where: { email } });
}

function findUserByPhone(phone_number) {
    return User.findOne({ where: { phone_number } });
}

function findUserById(id) {
    return User.findByPk(id);
}

function findAllCouriers() {
    return User.findAll({
        where: { role: 'courier' },
        attributes: ['id', 'name', 'phone_number'],
        order: [['name', 'ASC']]
    });
}

module.exports = {
    register,
    findUserByEmail,
    findUserByPhone,
    findUserById,
    findAllCouriers
}