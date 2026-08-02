const Razorpay = require('razorpay');
require('dotenv').config();

const key_id = process.env.RAZORPAY_KEY_ID;
const key_secret = process.env.RAZORPAY_KEY_SECRET;

if (!key_id || !key_secret) {
  console.warn('WARNING: RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing in environment variables.');
}

const razorpayInstance = new Razorpay({
  key_id: key_id || '',
  key_secret: key_secret || '',
});

module.exports = razorpayInstance;
