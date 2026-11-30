const sequelize = require('../config/database');
const { Sequelize, DataTypes } = require('sequelize');

const Package = sequelize.define('Package', {
    order_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'orders',
            key: 'id'
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
    },
    customer_name: {
        type: DataTypes.STRING,
        allowNull: false
    },
    customer_number: {
        type: DataTypes.STRING,
        allowNull: false
    },
    price: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    package_name: {
        type: DataTypes.STRING,
        allowNull: false
    },
}, {
    tableName: 'packages',
    timestamps: true
});

module.exports = Package;