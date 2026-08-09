const express = require('express');
const router = express.Router();
const {
  createOrder,
  verifyPayment,
  getPayments,
  getPaymentByOrderId,
  handleWebhook,
} = require('../controllers/paymentController');

const { generatePaymentLink, getPaymentLinks } = require('../controllers/paymentLinkController');
const { authenticateToken } = require('../middleware/authMiddleware');

// ── Existing order-based routes ──────────────────────────────────────────────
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

// ── New Payment Links routes (protected) ─────────────────────────────────────
// POST /api/payment/generate-link — create & send Razorpay payment link via SMS + WhatsApp
router.post('/generate-link', authenticateToken, generatePaymentLink);

// GET  /api/payment/links — list all generated payment links
router.get('/links', authenticateToken, getPaymentLinks);

module.exports = router;
