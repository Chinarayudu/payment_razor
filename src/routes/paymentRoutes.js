const express = require('express');
const router = express.Router();
const {
  createOrder,
  verifyPayment,
  getPayments,
  getPaymentByOrderId,
  handleWebhook,
} = require('../controllers/paymentController');

// Create Razorpay Order
router.post('/create-order', createOrder);

// Verify Payment Signature
router.post('/verify', verifyPayment);

// Payment History List
router.get('/history', getPayments);

// Single Order Lookup
router.get('/order/:orderId', getPaymentByOrderId);

// Webhook listener
router.post('/webhook', handleWebhook);

module.exports = router;
