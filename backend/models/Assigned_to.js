const sequelize = require('../config/database');
const { Sequelize, DataTypes } = require('sequelize');

const Assigned_to = sequelize.define('Assigned_to', {
    courier_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
            model: 'users',
            key: 'id',
            onDelete: 'SET NULL',
            onUpdate: 'CASCADE'
        }
    },
    order_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
            model: 'orders',
            key: 'id',
            onDelete: 'SET NULL',
            onUpdate: 'CASCADE'
        }
    },
    accepted: {
        type: DataTypes.BOOLEAN,
        allowNull: true
    }
}, {
    tableName: 'assigned_to',
    timestamps: true
});

module.exports = Assigned_to;
