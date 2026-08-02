# Free Deployment Guide - Node.js Express & Razorpay Backend

This guide lists the best platforms to host your Node.js Express payment backend completely **FREE** of cost.

---

## 🏆 1. Render (Recommended)
**Website:** [https://render.com](https://render.com)

Render offers a generous **Free Web Service** plan with free HTTPS/SSL certificates (required by Razorpay).

### Step-by-Step Deployment on Render:
1. **Push your code to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/payment_razor.git
   git push -u origin main
   ```
2. Sign up / Log in to [Render.com](https://render.com).
3. Click **New +** -> **Web Service**.
4. Connect your GitHub repository.
5. Configure the build settings:
   - **Name:** `razorpay-payment-backend`
   - **Environment:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
6. Scroll down to **Environment Variables** and add:
   - `PORT`: `5000`
   - `DATABASE_URL`: `postgresql://neondb_owner:npg_o9EVH2jfxmcv@ep-rapid-field-axaviltf-pooler.c-4.us-east-2.aws.neon.tech/neondb?sslmode=require`
   - `RAZORPAY_KEY_ID`: `rzp_test_TKuWNXFJ07FNRu`
   - `RAZORPAY_KEY_SECRET`: `E6ScLWdt1Nbqr1GNZnh45iTI`
7. Click **Create Web Service**. Render will deploy your backend and give you a free live HTTPS URL (e.g. `https://razorpay-payment-backend.onrender.com`).

---

## ⚡ 2. Koyeb
**Website:** [https://koyeb.com](https://koyeb.com)

Koyeb provides a fast, hassle-free free tier for Node.js web services with global CDN & automatic SSL.

### Step-by-Step Deployment on Koyeb:
1. Log in to Koyeb and click **Create App**.
2. Select **GitHub** as the source and choose your repository.
3. Add the Environment Variables (`DATABASE_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`).
4. Click **Deploy**.

---

## 🔺 3. Vercel (Serverless)
**Website:** [https://vercel.com](https://vercel.com)

Vercel is free, but requires a small configuration (`vercel.json`) to run Express as serverless function.

### `vercel.json` Configuration:
```json
{
  "version": 2,
  "builds": [
    {
      "src": "src/server.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "src/server.js"
    }
  ]
}
```

Then run `npx vercel` or link your GitHub repo on Vercel.

---

## 🎯 Summary Comparison

| Platform | Free Tier Features | Setup Difficulty | Automatic SSL | Recommended For |
| :--- | :--- | :--- | :--- | :--- |
| **Render** | 512 MB RAM, free web service | ⭐ Very Easy | ✅ Included | **Best overall for Express backends** |
| **Koyeb** | Free Nano instance | ⭐ Very Easy | ✅ Included | **Fast alternative to Render** |
| **Vercel** | Unlimited serverless invocations | ⭐⭐ Moderate (`vercel.json`) | ✅ Included | **Great if hosting React/Next.js frontend** |
