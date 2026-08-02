const crypto = require('crypto');
const razorpay = require('../config/razorpay');
const db = require('../config/db');

/**
 * Create a new Razorpay order & record pending payment in DB
 * @route POST /api/payment/create-order
 */
const createOrder = async (req, res) => {
  try {
    const { name, email, phone, amount, currency = 'INR' } = req.body;

    // Basic Validation
    if (!name || !email || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and amount are required fields.',
      });
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Amount must be a positive number.',
      });
    }

    // Razorpay accepts amount in smallest currency unit (e.g. paise for INR: ₹100 = 10000 paise)
    const amountInPaise = Math.round(numericAmount * 100);
    const receipt = `rcpt_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const options = {
      amount: amountInPaise,
      currency: currency.toUpperCase(),
      receipt: receipt,
      notes: {
        userName: name,
        userEmail: email,
        userPhone: phone || '',
      },
    };

    // 1. Create order via Razorpay API
    const razorpayOrder = await razorpay.orders.create(options);

    // 2. Insert order details into Neon DB
    const insertQuery = `
      INSERT INTO payments (order_id, user_name, user_email, user_phone, amount, currency, status)
      VALUES ($1, $2, $3, $4, $5, $6, 'created')
      RETURNING *;
    `;
    const values = [
      razorpayOrder.id,
      name,
      email,
      phone || null,
      numericAmount,
      currency.toUpperCase(),
    ];

    const dbResult = await db.query(insertQuery, values);

    return res.status(201).json({
      success: true,
      message: 'Razorpay order created successfully',
      order: {
        id: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        receipt: razorpayOrder.receipt,
      },
      key_id: process.env.RAZORPAY_KEY_ID,
      paymentRecord: dbResult.rows[0],
    });
  } catch (error) {
    console.error('Error creating Razorpay order:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create payment order',
      error: error.message,
    });
  }
};

/**
 * Verify Razorpay payment signature & update DB status to paid
 * @route POST /api/payment/verify
 */
const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required',
      });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    const body = `${razorpay_order_id}|${razorpay_payment_id}`;

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body.toString())
      .digest('hex');

    const isAuthentic = expectedSignature === razorpay_signature;

    if (isAuthentic) {
      // Update DB record to 'paid'
      const updateQuery = `
        UPDATE payments
        SET payment_id = $1, signature = $2, status = 'paid', updated_at = CURRENT_TIMESTAMP
        WHERE order_id = $3
        RETURNING *;
      `;
      const dbResult = await db.query(updateQuery, [
        razorpay_payment_id,
        razorpay_signature,
        razorpay_order_id,
      ]);

      if (dbResult.rowCount === 0) {
        return res.status(404).json({
          success: false,
          message: 'Order record not found in database',
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Payment verified and recorded successfully',
        paymentRecord: dbResult.rows[0],
      });
    } else {
      // Update DB record to 'failed'
      await db.query(
        `UPDATE payments SET status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE order_id = $1`,
        [razorpay_order_id]
      );

      return res.status(400).json({
        success: false,
        message: 'Invalid payment signature verification',
      });
    }
  } catch (error) {
    console.error('Error verifying Razorpay payment:', error);
    return res.status(500).json({
      success: false,
      message: 'Payment verification failed',
      error: error.message,
    });
  }
};

/**
 * Get all payment records from database
 * @route GET /api/payment/history
 */
const getPayments = async (req, res) => {
  try {
    const queryText = `SELECT * FROM payments ORDER BY created_at DESC LIMIT 100;`;
    const { rows } = await db.query(queryText);
    return res.status(200).json({
      success: true,
      count: rows.length,
      payments: rows,
    });
  } catch (error) {
    console.error('Error fetching payments:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch payments',
      error: error.message,
    });
  }
};

/**
 * Get single payment record by order_id
 * @route GET /api/payment/order/:orderId
 */
const getPaymentByOrderId = async (req, res) => {
  try {
    const { orderId } = req.params;
    const queryText = `SELECT * FROM payments WHERE order_id = $1;`;
    const { rows } = await db.query(queryText, [orderId]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Payment record not found',
      });
    }

    return res.status(200).json({
      success: true,
      payment: rows[0],
    });
  } catch (error) {
    console.error('Error fetching payment by orderId:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch payment record',
      error: error.message,
    });
  }
};

/**
 * Webhook listener for asynchronous updates from Razorpay
 * @route POST /api/payment/webhook
 */
const handleWebhook = async (req, res) => {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers['x-razorpay-signature'];

    if (secret && signature) {
      const shasum = crypto.createHmac('sha256', secret);
      shasum.update(JSON.stringify(req.body));
      const digest = shasum.digest('hex');

      if (digest !== signature) {
        return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
      }
    }

    const event = req.body.event;
    const payload = req.body.payload;

    console.log(`Received Razorpay Webhook Event: ${event}`);

    if (event === 'payment.captured' || event === 'order.paid') {
      const paymentEntity = payload.payment.entity;
      const orderId = paymentEntity.order_id;
      const paymentId = paymentEntity.id;

      await db.query(
        `UPDATE payments SET payment_id = $1, status = 'paid', updated_at = CURRENT_TIMESTAMP WHERE order_id = $2`,
        [paymentId, orderId]
      );
    } else if (event === 'payment.failed') {
      const paymentEntity = payload.payment.entity;
      const orderId = paymentEntity.order_id;

      await db.query(
        `UPDATE payments SET status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE order_id = $1`,
        [orderId]
      );
    }

    return res.status(200).json({ status: 'ok' });
  } catch (error) {
    console.error('Error handling webhook:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = {
  createOrder,
  verifyPayment,
  getPayments,
  getPaymentByOrderId,
  handleWebhook,
};
