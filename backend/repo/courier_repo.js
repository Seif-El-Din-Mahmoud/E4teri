const Order = require('../models/Orders');
const Package = require('../models/Package');
const Assigned_to = require('../models/Assigned_to');
const logger = require('../config/logger');

// gets all orders assigned to a courier, with package info and accepted flag
async function findAssignedOrdersByCourierId(courier_id) {
    logger.debug(`Fetching assigned orders for courier ID: ${courier_id}`);
    const assignments = await Assigned_to.findAll({ where: { courier_id } });
    if (assignments.length === 0) return [];

    // map of order_id -> accepted, so we can attach it to each order
    const acceptedMap = new Map(assignments.map(a => [a.order_id, a.accepted]));
    const orders = await Order.findAll({
        where: { id: assignments.map(a => a.order_id) },
        include: [Package]
    });

    return orders.map(order => ({
        ...order.toJSON(),
        accepted: acceptedMap.get(order.id)
    }));
}

// finds the assignment row linking one order to one courier
function findAssignment(order_id, courier_id) {
    logger.debug(`Fetching assignment of Order ID: ${order_id} for Courier ID: ${courier_id}`);
    return Assigned_to.findOne({ where: { order_id, courier_id } });
}

// courier accepts: accepted becomes true
function acceptAssignment(assignment) {
    logger.debug(`Courier ID: ${assignment.courier_id} accepting Order ID: ${assignment.order_id}`);
    return assignment.update({ accepted: true });
}

// courier declines: row is deleted so the admin can reassign the order
function declineAssignment(assignment) {
    logger.debug(`Courier ID: ${assignment.courier_id} declining Order ID: ${assignment.order_id}`);
    return assignment.destroy();
}

// saves the new status in the order_status column
function updateOrderStatus(order, new_status) {
    logger.debug(`Updating Order ID: ${order.id} status to '${new_status}'`);
    return order.update({ order_status: new_status });
}

module.exports = {
    findAssignedOrdersByCourierId,
    findAssignment,
    acceptAssignment,
    declineAssignment,
    updateOrderStatus
};