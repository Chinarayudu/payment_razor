# Frontend Developer Integration Guide - Razorpay & Express Payment API

This guide provides frontend developers with step-by-step instructions, API documentation, and code examples (Vanilla JS & React) for integrating with the Razorpay Express Backend.

---

## 🔄 Payment Architecture & Sequence Diagram

```
+------------------+         +------------------+         +--------------------+         +-------------------+
|  Frontend App    |         | Express Backend  |         | Razorpay Servers   |         | Neon PostgreSQL   |
+--------+---------+         +--------+---------+         +---------+----------+         +---------+---------+
         |                            |                             |                              |
         | 1. Submit User & Amount    |                             |                              |
         |--------------------------->| 2. Create Order API         |                              |
         |  POST /api/payment/        |---------------------------->|                              |
         |       create-order         |                             |                              |
         |                            | 3. Order Created (order_id) |                              |
         |                            |<----------------------------|                              |
         |                            |                                                            |
         |                            | 4. Insert Pending Record ('created')                       |
         |                            |----------------------------------------------------------->|
         | 5. Return (order_id,       |                                                            |
         |    key_id, amount)         |                                                            |
         |<---------------------------|                                                            |
         |                                                                                         |
         | 6. Open Razorpay Checkout Modal                                                         |
         |--------------------------------------------------------->|                              |
         |                                                          |                              |
         | 7. Payment Completed (returns payment_id & signature)    |                              |
         |<---------------------------------------------------------|                              |
         |                                                                                         |
         | 8. Send Verification Payload                                                            |
         |  POST /api/payment/verify (order_id, payment_id, signature)                             |
         |--------------------------->|                                                            |
         |                            | 9. Compute HMAC-SHA256 & Verify Signature                  |
         |                            |------------------------------------------------------------+
         |                            |                                                            |
         |                            | 10. Update DB Status ('paid')                              |
         |                            |----------------------------------------------------------->|
         | 11. Payment Success        |                                                            |
         |<---------------------------|                                                            |
```

---

## 🛠️ Step 1: Add Razorpay Checkout SDK to Frontend

Add the official Razorpay script tag to your HTML `<head>` or `index.html`:

```html
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
```

---

## 📡 API Endpoints Reference

### 1. Create Razorpay Order
- **URL:** `/api/payment/create-order`
- **Method:** `POST`
- **Headers:** `Content-Type: application/json`
- **Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "9876543210",
  "amount": 500,
  "currency": "INR"
}
```
- **Response Success (`201 Created`):**
```json
{
  "success": true,
  "message": "Razorpay order created successfully",
  "order": {
    "id": "order_PxK123456789",
    "amount": 50000,
    "currency": "INR",
    "receipt": "rcpt_1722600000_123"
  },
  "key_id": "rzp_test_TKuWNXFJ07FNRu",
  "paymentRecord": {
    "id": 1,
    "order_id": "order_PxK123456789",
    "user_name": "John Doe",
    "user_email": "john@example.com",
    "user_phone": "9876543210",
    "amount": "500.00",
    "currency": "INR",
    "status": "created"
  }
}
```

---

### 2. Verify Payment Signature
- **URL:** `/api/payment/verify`
- **Method:** `POST`
- **Headers:** `Content-Type: application/json`
- **Request Body:** *(Obtained from Razorpay Modal Handler)*
```json
{
  "razorpay_order_id": "order_PxK123456789",
  "razorpay_payment_id": "pay_PxK987654321",
  "razorpay_signature": "9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b..."
}
```
- **Response Success (`200 OK`):**
```json
{
  "success": true,
  "message": "Payment verified and recorded successfully",
  "paymentRecord": {
    "id": 1,
    "order_id": "order_PxK123456789",
    "payment_id": "pay_PxK987654321",
    "user_name": "John Doe",
    "user_email": "john@example.com",
    "amount": "500.00",
    "status": "paid"
  }
}
```

---

### 3. Get All Payments / History
- **URL:** `/api/payment/history`
- **Method:** `GET`
- **Response (`200 OK`):**
```json
{
  "success": true,
  "count": 2,
  "payments": [
    {
      "id": 1,
      "order_id": "order_PxK123456789",
      "payment_id": "pay_PxK987654321",
      "user_name": "John Doe",
      "user_email": "john@example.com",
      "amount": "500.00",
      "status": "paid",
      "created_at": "2026-08-02T13:12:29.000Z"
    }
  ]
}
```

---

## 💻 Frontend Implementation Examples

### Option A: Vanilla JavaScript Integration

```javascript
const BASE_URL = 'http://localhost:5000'; // Replace with your backend domain

async function handlePayment(userFormDetails) {
  try {
    // 1. Call Backend to Create Order
    const createOrderResponse = await fetch(`${BASE_URL}/api/payment/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: userFormDetails.name,
        email: userFormDetails.email,
        phone: userFormDetails.phone,
        amount: userFormDetails.amount, // e.g. 500
      }),
    });

    const orderData = await createOrderResponse.json();
    if (!orderData.success) {
      alert(`Order creation failed: ${orderData.message}`);
      return;
    }

    const { order, key_id } = orderData;

    // 2. Options for Razorpay Checkout Modal
    const options = {
      key: key_id,
      amount: order.amount,
      currency: order.currency,
      name: "Your App Name",
      description: "Order Checkout Payment",
      order_id: order.id,
      prefill: {
        name: userFormDetails.name,
        email: userFormDetails.email,
        contact: userFormDetails.phone,
      },
      theme: { color: "#6366f1" },
      handler: async function (razorpayResponse) {
        // 3. Send payment response to Backend for Signature Verification
        const verifyResponse = await fetch(`${BASE_URL}/api/payment/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            razorpay_order_id: razorpayResponse.razorpay_order_id,
            razorpay_payment_id: razorpayResponse.razorpay_payment_id,
            razorpay_signature: razorpayResponse.razorpay_signature,
          }),
        });

        const verifyData = await verifyResponse.json();
        if (verifyData.success) {
          alert('🎉 Payment Verified Successfully!');
          console.log('Payment details:', verifyData.paymentRecord);
          // Redirect or update UI state
        } else {
          alert('❌ Payment Verification Failed!');
        }
      },
      modal: {
        ondismiss: function () {
          console.warn('User closed payment checkout modal.');
        }
      }
    };

    // 3. Open Razorpay Checkout Window
    const rzp = new window.Razorpay(options);
    rzp.open();

  } catch (error) {
    console.error('Payment Error:', error);
    alert('An unexpected error occurred during payment.');
  }
}
```

---

### Option B: React.js Component Integration

```jsx
import React, { useState, useEffect } from 'react';

const API_BASE_URL = 'http://localhost:5000';

export default function CheckoutButton({ user, amount }) {
  const [loading, setLoading] = useState(false);

  // Helper to dynamically load Razorpay script
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const processPayment = async () => {
    setLoading(true);

    const isScriptLoaded = await loadRazorpayScript();
    if (!isScriptLoaded) {
      alert('Failed to load Razorpay SDK. Check connection.');
      setLoading(false);
      return;
    }

    try {
      // Step 1: Create Order
      const res = await fetch(`${API_BASE_URL}/api/payment/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: user.name,
          email: user.email,
          phone: user.phone,
          amount: amount,
        }),
      });

      const data = await res.json();
      if (!data.success) {
        alert(data.message);
        setLoading(false);
        return;
      }

      // Step 2: Configure Checkout Options
      const options = {
        key: data.key_id,
        amount: data.order.amount,
        currency: data.order.currency,
        name: "My Application",
        description: "Service Purchase",
        order_id: data.order.id,
        prefill: {
          name: user.name,
          email: user.email,
          contact: user.phone,
        },
        handler: async (response) => {
          // Step 3: Verify Payment
          const verifyRes = await fetch(`${API_BASE_URL}/api/payment/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          });
          const verifyData = await verifyRes.json();
          
          if (verifyData.success) {
            alert('Payment Successful!');
          } else {
            alert('Signature verification failed.');
          }
          setLoading(false);
        },
        modal: {
          ondismiss: () => setLoading(false),
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();

    } catch (err) {
      console.error(err);
      alert('Payment processing error');
      setLoading(false);
    }
  };

  return (
    <button onClick={processPayment} disabled={loading}>
      {loading ? 'Processing...' : `Pay ₹${amount}`}
    </button>
  );
}
```

---

## 🚨 Critical Security Checklist for Frontend Developers

1. **Never Calculate Signatures on Frontend:** HMAC-SHA256 signature verification MUST be executed on the Node.js Express backend. Never put your `RAZORPAY_KEY_SECRET` in frontend code.
2. **Always Verify Signature Server-side:** Do NOT mark an order as paid on the frontend just because the Razorpay modal called `handler`. Always send the payload to `/api/payment/verify` first.
3. **Amount Formatting:** Frontend passes standard currency unit (e.g. `500` for ₹500). The backend automatically converts it to paise (`50000`) before sending to Razorpay.
