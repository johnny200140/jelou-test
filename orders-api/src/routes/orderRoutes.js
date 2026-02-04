const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');

router.post('/', orderController.createOrder);
router.post('/:id/confirm', orderController.confirmOrder);
router.post('/:id/cancel', orderController.cancelOrder);
router.get('/', orderController.listOrders);
router.get('/:id', orderController.getOrderById);


module.exports = router;