const sequelize = require('../config/database');
const { Sequelize, DataTypes } = require('sequelize');

const Order = sequelize.define('Order', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },
    pickup_address: {
        type: DataTypes.STRING,
        allowNull: false
    },
    dropoff_address: {
        type: DataTypes.STRING,
        allowNull: false
    },
    business_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'users',
            key: 'id',
            onDelete: 'SET NULL',
            onUpdate: 'CASCADE'
        }
    },
    order_status: {
        type: DataTypes.ENUM('pending', 'picked_up', 'in_transit', 'delivered'),
        allowNull: false
    },
    delivery_time: {
        type: DataTypes.DATE,
        allowNull: false
    }
}, {
    tableName: 'orders',
    timestamps: true
});

const Package = require('./Package');

Order.hasOne(Package, { foreignKey: 'order_id', onDelete: 'CASCADE', hooks: true });
Package.belongsTo(Order, { foreignKey: 'order_id' });

module.exports = Order;