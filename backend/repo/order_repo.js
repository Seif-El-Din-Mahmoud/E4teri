const Order = require('../models/Orders');
const Package = require('../models/Package');
const Assigned_to = require('../models/Assigned_to');
const User = require('../models/Users');
const sequelize = require('../config/database');
const logger = require('../config/logger');
const appError = require('../utils/appError');

async function createOrder(orderData, packageData) {
    logger.debug('Starting transaction to create order and package');
    const transaction = await sequelize.transaction();
    try {
        const order = await Order.create(orderData, { transaction });
        logger.debug(`Order record created with ID: ${order.id}`);

        const pkg = await Package.create({
            order_id: order.id,
            ...packageData
        }, { transaction });
        logger.debug(`Package record created for Order ID: ${order.id}`);

        await transaction.commit();
        logger.info(`Order #${order.id} and associated package successfully created in database`);
        return { order, package: pkg };
    } catch (error) {
        await transaction.rollback();
        logger.error(`Transaction failed, rolled back: ${error.message}`);
        throw error;
    }
}

function findOrderById(id) {
    logger.debug(`Fetching order by ID: ${id}`);
    return Order.findByPk(id);
}

function findPackageByOrderId(order_id) {
    logger.debug(`Fetching package for Order ID: ${order_id}`);
    return Package.findOne({ where: { order_id } });
}

function findOrdersByBusinessId(business_id) {
    logger.debug(`Fetching orders for Business ID: ${business_id}`);
    return Order.findAll({ where: { business_id } });
}

async function findCourierByOrderId(order_id) {
    logger.debug(`Fetching courier assignment for Order ID: ${order_id}`);
    const assignment = await Assigned_to.findOne({ where: { order_id } });
    if (!assignment) return null;

    const courier = await User.findByPk(assignment.courier_id, {
        attributes: ['id', 'name', 'phone_number']
    });

    return {
        courier,
        accepted: assignment.accepted
    };
}

async function cancelOrder(order) {
    logger.debug(`Deleting Order ID: ${order.id} from database`);

    const assignment = await Assigned_to.findOne({ where: { order_id: order.id } });
    if(assignment && assignment.accepted==1){
        throw new appError('Cannot cancel an order that has already been accepted by a courier', 400);
    }
    await Assigned_to.destroy({ where: { order_id: order.id } });
    return order.destroy();
}

async function getAllOrders() {
    logger.debug('Fetching all orders from database');

    const orders = await Order.findAll({ include: [Package] });
    const assignments = await Assigned_to.findAll();
    const couriers = await User.findAll({
        where: { role: 'courier' },
        attributes: ['id', 'name', 'phone_number']
    });
    const courierById = new Map(couriers.map(c => [c.id, c]));

    const result = orders.map(order => {
        const orderData = order.toJSON();

        // existing field, unchanged: only couriers who accepted
        orderData.assignments = assignments
            .filter(a => a.order_id === order.id && a.accepted == true)
            .map(a => ({
                courier_id: a.courier_id,
            }));

        // new field: also shows assigned but not yet accepted, null when unassigned
        const assignment = assignments.find(a => a.order_id === order.id);
        orderData.courier = assignment
            ? { courier: courierById.get(assignment.courier_id) || null, accepted: assignment.accepted }
            : null;

        return orderData;
    });

    return result;
}

async function updateOrder(order_id, updates) {
    logger.debug(`Updating Order ID: ${order_id} with data: ${JSON.stringify(updates)}`);

    const order = await Order.findByPk(order_id);
    if (!order) {
        return null;
    }

    return order.update(updates);
}

async function assignCourierOrder(order_id, courier_id) {
    const existingAssignment = await Assigned_to.findOne({
        where: { order_id }
    });
    if (existingAssignment && existingAssignment.accepted) {
        throw new appError(
            'Cannot reassign an order that has already been accepted',
            409
        );
    }

    if (
        existingAssignment &&
        String(existingAssignment.courier_id) === String(courier_id)
    ) {
        return { reassigned: false };
    }

    
    if (existingAssignment) {
        await existingAssignment.destroy();

        await Assigned_to.create({
            order_id,
            courier_id,
            accepted: false
        });

        return { reassigned: true };
    }

    await Assigned_to.create({
        order_id,
        courier_id,
        accepted: false
    });

    return { reassigned: false };
}

async function getCourierAssignments(courier_id) {
    logger.debug(`Fetching assignments for courier ID: ${courier_id}`);
    const assignments = await Assigned_to.findAll({
        where: { courier_id }
    });
    return assignments;
}

async function deleteOrder(order_id) {
    logger.debug(`Deleting Order ID: ${order_id} from database`);
    await Assigned_to.destroy({
        where: { order_id }
    });

    return Order.destroy({
        where: { id: order_id }
    });
}

module.exports = {
    createOrder,
    findOrderById,
    findPackageByOrderId,
    findOrdersByBusinessId,
    findCourierByOrderId,
    cancelOrder,
    getAllOrders,
    updateOrder,
    assignCourierOrder,
    getCourierAssignments,
    deleteOrder
};
