# M-Pesa Integration Setup Guide

## Step-by-Step Setup for Andrew

### Phase 1: Get Daraja API Access (15 minutes)

1. **Create Daraja Account**
   - Go to: https://developer.safaricom.co.ke
   - Click "Sign Up" (top right)
   - Fill in your details:
     - Name: Andrew Wekesa
     - Email: andrewwekesa675@gmail.com (or your preferred email)
     - Phone: Your Safaricom number
   - Verify your email

2. **Create a Sandbox App**
   - Log in to Daraja Portal
   - Click "My Apps" > "Add a New App"
   - Fill in:
     - App Name: "FundiPro Payment" (or any name)
     - Description: "M-Pesa integration for FundiPro"
   - Select APIs:
     - [x] Lipa Na M-Pesa Online (STK Push)
     - [x] Lipa Na M-Pesa Query
   - Click "Create App"

3. **Get Your Credentials**
   - In "My Apps", click your app name
   - You'll see:
     - **Consumer Key**: (copy this)
     - **Consumer Secret**: (copy this - click "Show")
   - Under "Lipa Na M-Pesa Online":
     - **Business Short Code**: 174379 (sandbox default)
     - **Passkey**: (copy this)

### Phase 2: Test Locally (10 minutes)

1. **Install Dependencies**
   ```powershell
   cd C:\dev\portfolio\mpesa-integration
   npm install
   ```

2. **Configure Environment**
   - Copy `.env.example` to `.env`:
     ```powershell
     Copy-Item .env.example .env
     ```
   
   - Edit `.env` and add your credentials:
     ```
     MPESA_CONSUMER_KEY=your_key_from_daraja
     MPESA_CONSUMER_SECRET=your_secret_from_daraja
     MPESA_PASSKEY=your_passkey_from_daraja
     MPESA_BUSINESS_SHORT_CODE=174379
     MPESA_ENVIRONMENT=sandbox
     MPESA_CALLBACK_URL=http://localhost:8787/mpesa/callback
     ```

3. **Run Tests**
   ```powershell
   npm test
   ```
   
   You should see:
   ```
   ✓ Phone formatting tests passed
   ✓ Password generation test passed
   ✓ Callback parsing tests passed
   ✓ Result code tests passed
   ALL TESTS PASSED ✓
   ```

4. **Start Development Server**
   ```powershell
   npm run dev
   ```
   
   Server starts at: http://localhost:8787

5. **Test Payment Flow**
   - Open `test-payment.html` in browser
   - Worker URL: `http://localhost:8787`
   - Phone: `254708374149` (sandbox test number)
   - Amount: `1` KES
   - Click "Initiate Payment"
   - You'll see a prompt on the test phone to enter PIN: `1234`
   - Payment should complete successfully!

### Phase 3: Deploy to Cloudflare (5 minutes)

1. **Set Secrets** (don't put sensitive data in wrangler.toml)
   ```powershell
   cd C:\dev\portfolio\mpesa-integration
   
   # Add Consumer Key
   wrangler secret put MPESA_CONSUMER_KEY
   # Paste your key when prompted
   
   # Add Consumer Secret
   wrangler secret put MPESA_CONSUMER_SECRET
   # Paste your secret when prompted
   
   # Add Passkey
   wrangler secret put MPESA_PASSKEY
   # Paste your passkey when prompted
   ```

2. **Update wrangler.toml**
   - Edit `wrangler.toml`
   - Change callback URL to your deployed Worker:
     ```toml
     MPESA_CALLBACK_URL = "https://mpesa-integration.your-subdomain.workers.dev/mpesa/callback"
     ```

3. **Deploy**
   ```powershell
   npm run deploy
   ```
   
   You'll get a URL like:
   ```
   https://mpesa-integration.your-subdomain.workers.dev
   ```

4. **Test Live**
   - Open `test-payment.html`
   - Change Worker URL to your deployed URL
   - Test with sandbox credentials again
   - Should work the same as local!

### Phase 4: Integrate with Your Projects

Choose which project to integrate first:

#### Option A: FundiPro (Artisan Payments)
```powershell
# Copy MPesa class to FundiPro
Copy-Item mpesa.js ..\fundipro-backend\src\

# Follow INTEGRATION_GUIDE.md for FundiPro
```

#### Option B: HMS (Hospital Billing)
```powershell
# Copy MPesa class to HMS
Copy-Item mpesa.js ..\hms-backend\src\

# Follow INTEGRATION_GUIDE.md for HMS
```

#### Option C: SmartBursary (Application Fees)
```powershell
# Copy MPesa class to SmartBursary
Copy-Item mpesa.js ..\smartbursary-backend\src\

# Follow INTEGRATION_GUIDE.md for SmartBursary
```

#### Option D: Client Management (Invoice Payments)
```powershell
# Copy MPesa class to cm-backend
Copy-Item mpesa.js ..\cm-backend\src\

# Follow INTEGRATION_GUIDE.md for Client Management
```

### Phase 5: Go to Production (When Ready)

**Prerequisites:**
- Business registered with eCitizen
- KRA PIN
- Business documents ready

**Steps:**

1. **Complete KYC on Daraja Portal**
   - Upload business documents
   - Upload KRA PIN
   - Upload ID/passport
   - Wait for approval (3-5 days)

2. **Apply for Paybill**
   - Contact: M-Pesa Business at 0711 051 000
   - Or visit Safaricom shop
   - Cost: KES 5,000-10,000 setup fee
   - Processing: 1-2 weeks

3. **Link Paybill to Co-op Bank**
   - Visit Co-op Bank branch with:
     - Paybill number
     - Account number
     - ID/business documents
   - Configure auto-sweep:
     - Instant sweep (recommended)
     - Or daily/weekly sweep
   - Test with small transaction

4. **Get Production Credentials**
   - In Daraja Portal: Request "Go Live"
   - You'll get production keys
   - Update your secrets:
     ```powershell
     wrangler secret put MPESA_CONSUMER_KEY
     # Enter production key
     
     wrangler secret put MPESA_CONSUMER_SECRET
     # Enter production secret
     
     wrangler secret put MPESA_PASSKEY
     # Enter production passkey
     ```

5. **Update Configuration**
   - Edit `wrangler.toml`:
     ```toml
     MPESA_ENVIRONMENT = "production"
     MPESA_BUSINESS_SHORT_CODE = "YOUR_PAYBILL_NUMBER"
     ```

6. **Deploy Production**
   ```powershell
   npm run deploy
   ```

7. **Test with Real Money**
   - Start with small amounts (KES 10-50)
   - Use your own phone number
   - Verify money reaches Co-op Bank account
   - Check auto-sweep is working
   - Test different scenarios:
     - Successful payment
     - Cancelled payment (don't enter PIN)
     - Insufficient funds

### Troubleshooting

#### "Invalid Credentials" Error
- Check Consumer Key and Secret are correct
- Ensure Passkey matches your app
- Verify you're using sandbox credentials in sandbox mode

#### "Invalid Phone Number" Error
- Must be in format: 254XXXXXXXXX
- Safaricom or Airtel (M-Pesa registered)
- For sandbox, use: 254708374149

#### "Timeout" Error
- User didn't enter PIN within 60 seconds
- Normal behavior, not an error
- Callback will show ResultCode: 1037

#### Callback Not Received
- Check callback URL is publicly accessible
- Local development? Use ngrok:
  ```powershell
  ngrok http 8787
  # Update MPESA_CALLBACK_URL to ngrok URL
  ```
- Check Cloudflare Workers logs:
  ```powershell
  wrangler tail
  ```

#### Payment Successful But Database Not Updated
- Check callback parsing logic
- Verify database connection
- Look at Worker logs for errors
- Manually query transaction:
  ```javascript
  const result = await mpesa.queryTransaction(checkoutRequestID);
  ```

### Monitoring

**Check Transaction Logs:**
```powershell
# View Worker logs in real-time
wrangler tail

# Filter for errors only
wrangler tail --status error
```

**Check M-Pesa Transactions:**
- Log in to Daraja Portal
- Go to "Transaction History"
- View all STK Push requests
- Check success/failure rates

**Check Bank Account:**
- Log in to Co-op Bank online
- View M-Pesa sweeps
- Verify amounts match M-Pesa transactions

### Cost Calculator

**Example: 100 transactions/month**

| Item | Cost |
|------|------|
| Paybill setup (one-time) | KES 5,000-10,000 |
| Transaction fee (1.5% × KES 50,000) | KES 750 |
| Paybill monthly fee | KES 0-500 |
| Cloudflare Workers | KES 0 (free tier) |
| **Total Monthly** | **KES 750-1,250** |

**Break-even Analysis:**

If your average transaction is KES 500:
- 100 transactions = KES 50,000 revenue
- M-Pesa fees = KES 750 (1.5%)
- Net revenue = KES 49,250
- **Fee impact: 1.5%**

### Next Steps

After successful setup:

1. **Add to FundiPro**
   - Artisan booking payments
   - Service completion confirmations
   - Payment history for clients

2. **Add to HMS**
   - Patient billing
   - Lab payments
   - Prescription payments

3. **Add to SmartBursary**
   - Application fee collection
   - Track paid applications
   - Generate receipts

4. **Add to Client Management**
   - Invoice payments
   - Automatic payment matching
   - Payment reminders

### Support Contacts

- **Daraja Portal**: https://developer.safaricom.co.ke
- **API Support**: apiops@safaricom.co.ke
- **M-Pesa Business**: 0711 051 000
- **Co-op Bank M-Pesa**: Visit branch or call 0711 049 000

### Useful Links

- Daraja Documentation: https://developer.safaricom.co.ke/Documentation
- API Reference: https://developer.safaricom.co.ke/APIs
- Cloudflare Workers Docs: https://developers.cloudflare.com/workers/
- Your Portfolio: https://portfolio-nu-drab-iy4swruayd.vercel.app

---

## Quick Reference

### Sandbox Test Credentials
```
Phone: 254708374149
PIN: 1234
Shortcode: 174379
```

### Common Commands
```powershell
# Local development
npm run dev

# Deploy to production
npm run deploy

# View logs
wrangler tail

# Set secret
wrangler secret put SECRET_NAME

# Run tests
npm test
```

### Phone Number Format
```
✓ 254712345678
✓ 0712345678
✗ 712345678 (will be auto-fixed to 254712345678)
✗ +254712345678 (will be auto-fixed)
```

### Result Codes
```
0     = Success
1     = Insufficient funds
1032  = Cancelled by user
1037  = Timeout (no PIN entered)
2001  = Invalid phone number
```

---

**You're all set!** Start with sandbox testing, then move to production when ready. The integration is reusable across all your projects. 🚀
