const razorpay = require('../config/razorpay');
const db = require('../config/db');

/**
 * POST /api/payment/generate-link
 * Protected: Requires valid JWT (Authorization: Bearer <token>)
 * Body: { phone, amount, planName, customerName }
 *
 * Calls Razorpay Payment Links API with notify: { sms: true, whatsapp: true }
 * Razorpay automatically sends the link to the customer via SMS + WhatsApp.
 */
const generatePaymentLink = async (req, res) => {
  try {
    const { phone, amount, planName, customerName } = req.body;

    // --- Validation ---
    if (!phone || !amount || !planName || !customerName) {
      return res.status(400).json({
        success: false,
        message: 'phone, amount, planName, and customerName are required.',
      });
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'amount must be a positive number.',
      });
    }

    // Razorpay expects amount in paise (smallest unit): ₹100 = 10000 paise
    const amountInPaise = Math.round(numericAmount * 100);

    // Sanitise phone: ensure it has country code prefix
    const sanitisedPhone = phone.startsWith('+')
      ? phone.replace(/\s+/g, '')
      : `+91${phone.replace(/\s+/g, '')}`;

    // --- Razorpay Payment Link payload ---
    const linkPayload = {
      amount: amountInPaise,
      currency: 'INR',
      accept_partial: false,
      description: planName,
      customer: {
        name: customerName,
        contact: sanitisedPhone,
      },
      notify: {
        sms: true,
        whatsapp: true,
      },
      reminder_enable: true,
      notes: {
        planName,
        generatedBy: req.user?.email || 'admin',
      },
      callback_url: process.env.PAYMENT_CALLBACK_URL || '',
      callback_method: 'get',
    };

    // --- Call Razorpay API ---
    const paymentLink = await razorpay.paymentLink.create(linkPayload);

    // --- Persist to DB ---
    const insertQuery = `
      INSERT INTO payment_links
        (link_id, phone, customer_name, plan_name, amount, short_url, status, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *;
    `;
    const values = [
      paymentLink.id,
      sanitisedPhone,
      customerName,
      planName,
      numericAmount,
      paymentLink.short_url,
      paymentLink.status || 'created',
      req.user?.email || 'admin',
    ];

    const { rows } = await db.query(insertQuery, values);

    return res.status(200).json({
      success: true,
      message: `Payment link sent to ${sanitisedPhone} via SMS & WhatsApp`,
      linkId: paymentLink.id,
      shortUrl: paymentLink.short_url,
      record: rows[0],
    });
  } catch (error) {
    console.error('Error generating payment link:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate payment link.',
      error: error.error?.description || error.message,
    });
  }
};

/**
 * GET /api/payment/links
 * Protected: Requires valid JWT (Authorization: Bearer <token>)
 * Returns all payment links ordered by most recent first.
 */
const getPaymentLinks = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT
         link_id    AS "linkId",
         phone,
         customer_name  AS "customerName",
         plan_name      AS "planName",
         amount,
         short_url      AS "shortUrl",
         status,
         created_at     AS "createdAt"
       FROM payment_links
       ORDER BY created_at DESC
       LIMIT 200;`
    );

    return res.status(200).json({
      success: true,
      count: rows.length,
      links: rows,
    });
  } catch (error) {
    console.error('Error fetching payment links:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch payment links.',
      error: error.message,
    });
  }
};

module.exports = { generatePaymentLink, getPaymentLinks };
