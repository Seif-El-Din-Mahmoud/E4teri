const sequelize = require('../config/database');
const { Sequelize, DataTypes } = require('sequelize');

const User = sequelize.define('User',{
    id:{
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },
    name:{
        type: DataTypes.STRING,
        allowNull: false,
    },
    email:{
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    password:{
        type: DataTypes.STRING,
        allowNull: false
    },
    phone_number:{
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    role:{
        type: DataTypes.ENUM('business', 'courier', 'admin'),
        allowNull: false
    },
},{
    tableName: 'users',
    timestamps: true
});

module.exports = User;
