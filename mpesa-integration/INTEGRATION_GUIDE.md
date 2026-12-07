# Integration Guide for Your Projects

## Quick Start

### 1. For FundiPro (Artisan Marketplace)

**Use Case**: Customer pays for artisan services

```javascript
// In your FundiPro Worker (src/index.js)
import { MPesa } from './mpesa.js';

export default {
  async fetch(request, env) {
    const mpesa = new MPesa(env);
    
    // When customer books an artisan
    if (url.pathname === '/api/bookings' && request.method === 'POST') {
      const { artisanId, serviceId, customerId, amount, phone } = await request.json();
      
      // Initiate payment
      const payment = await mpesa.stkPush({
        phoneNumber: phone,
        amount: amount,
        accountReference: `BOOKING-${Date.now()}`,
        transactionDesc: `Artisan Service Payment`
      });
      
      if (payment.success) {
        // Store booking with pending status
        await env.DB.prepare(`
          INSERT INTO bookings (checkout_id, artisan_id, customer_id, amount, status)
          VALUES (?, ?, ?, ?, 'pending')
        `).bind(
          payment.CheckoutRequestID,
          artisanId,
          customerId,
          amount
        ).run();
        
        return Response.json({
          message: 'Payment request sent to your phone',
          checkoutId: payment.CheckoutRequestID
        });
      }
    }
    
    // Handle M-Pesa callback
    if (url.pathname === '/api/mpesa/callback' && request.method === 'POST') {
      const callback = await request.json();
      const parsed = mpesa.parseCallback(callback);
      
      if (parsed.success) {
        // Update booking to confirmed
        await env.DB.prepare(`
          UPDATE bookings 
          SET status = 'confirmed', 
              mpesa_receipt = ?,
              paid_at = datetime('now')
          WHERE checkout_id = ?
        `).bind(parsed.MpesaReceiptNumber, parsed.CheckoutRequestID).run();
        
        // Notify artisan and customer via email/SMS
      }
      
      return new Response('OK', { status: 200 });
    }
  }
};
```

**Database Schema Addition**:
```sql
ALTER TABLE bookings ADD COLUMN checkout_id TEXT;
ALTER TABLE bookings ADD COLUMN mpesa_receipt TEXT;
ALTER TABLE bookings ADD COLUMN paid_at DATETIME;
```

---

### 2. For HMS (Hospital Management System)

**Use Case**: Patient pays for hospital bills

```javascript
// In your HMS Worker
import { MPesa } from './mpesa.js';

export default {
  async fetch(request, env) {
    const mpesa = new MPesa(env);
    
    // Patient initiates bill payment
    if (url.pathname === '/api/billing/pay' && request.method === 'POST') {
      const { invoiceId, patientId, amount, phone } = await request.json();
      
      // Get invoice details
      const invoice = await env.DB.prepare(
        'SELECT * FROM invoices WHERE id = ?'
      ).bind(invoiceId).first();
      
      if (!invoice) {
        return Response.json({ error: 'Invoice not found' }, { status: 404 });
      }
      
      // Initiate payment
      const payment = await mpesa.stkPush({
        phoneNumber: phone,
        amount: amount,
        accountReference: `INV-${invoiceId}`,
        transactionDesc: 'Hospital Bill Payment'
      });
      
      if (payment.success) {
        // Log payment attempt
        await env.DB.prepare(`
          INSERT INTO payment_attempts 
          (checkout_id, invoice_id, patient_id, amount, status)
          VALUES (?, ?, ?, ?, 'pending')
        `).bind(
          payment.CheckoutRequestID,
          invoiceId,
          patientId,
          amount
        ).run();
        
        return Response.json({
          message: 'Payment request sent',
          checkoutId: payment.CheckoutRequestID
        });
      }
    }
    
    // M-Pesa callback
    if (url.pathname === '/api/mpesa/callback' && request.method === 'POST') {
      const callback = await request.json();
      const parsed = mpesa.parseCallback(callback);
      
      if (parsed.success) {
        // Update payment attempt
        await env.DB.prepare(`
          UPDATE payment_attempts 
          SET status = 'completed', mpesa_receipt = ?
          WHERE checkout_id = ?
        `).bind(parsed.MpesaReceiptNumber, parsed.CheckoutRequestID).run();
        
        // Update invoice
        await env.DB.prepare(`
          UPDATE invoices 
          SET status = 'paid', 
              paid_amount = paid_amount + ?,
              paid_at = datetime('now')
          WHERE id = (
            SELECT invoice_id FROM payment_attempts 
            WHERE checkout_id = ?
          )
        `).bind(parsed.Amount, parsed.CheckoutRequestID).run();
        
        // Generate receipt PDF and email to patient
      }
      
      return new Response('OK', { status: 200 });
    }
  }
};
```

**Database Schema Addition**:
```sql
CREATE TABLE IF NOT EXISTS payment_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  checkout_id TEXT UNIQUE NOT NULL,
  invoice_id INTEGER NOT NULL,
  patient_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  mpesa_receipt TEXT,
  status TEXT DEFAULT 'pending',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (invoice_id) REFERENCES invoices(id),
  FOREIGN KEY (patient_id) REFERENCES patients(id)
);
```

---

### 3. For SmartBursary (NG-CDF Application)

**Use Case**: Students pay application fee

```javascript
// In your SmartBursary Worker
import { MPesa } from './mpesa.js';

export default {
  async fetch(request, env) {
    const mpesa = new MPesa(env);
    
    // Student pays application fee
    if (url.pathname === '/api/applications/pay-fee' && request.method === 'POST') {
      const { applicationId, studentId, phone } = await request.json();
      
      const APPLICATION_FEE = 100; // KES 100
      
      // Check if already paid
      const app = await env.DB.prepare(
        'SELECT fee_paid FROM applications WHERE id = ?'
      ).bind(applicationId).first();
      
      if (app?.fee_paid) {
        return Response.json({ error: 'Fee already paid' }, { status: 400 });
      }
      
      // Initiate payment
      const payment = await mpesa.stkPush({
        phoneNumber: phone,
        amount: APPLICATION_FEE,
        accountReference: `APP-${applicationId}`,
        transactionDesc: 'Bursary Application Fee'
      });
      
      if (payment.success) {
        // Store payment reference
        await env.DB.prepare(`
          UPDATE applications 
          SET checkout_id = ?, payment_status = 'pending'
          WHERE id = ?
        `).bind(payment.CheckoutRequestID, applicationId).run();
        
        return Response.json({
          message: 'Enter PIN on your phone to complete payment',
          checkoutId: payment.CheckoutRequestID
        });
      }
    }
    
    // M-Pesa callback
    if (url.pathname === '/api/mpesa/callback' && request.method === 'POST') {
      const callback = await request.json();
      const parsed = mpesa.parseCallback(callback);
      
      if (parsed.success) {
        // Mark application as paid
        await env.DB.prepare(`
          UPDATE applications 
          SET fee_paid = TRUE,
              payment_status = 'completed',
              mpesa_receipt = ?,
              paid_at = datetime('now')
          WHERE checkout_id = ?
        `).bind(parsed.MpesaReceiptNumber, parsed.CheckoutRequestID).run();
        
        // Send confirmation email/SMS to student
        // Allow application to be submitted for review
      }
      
      return new Response('OK', { status: 200 });
    }
  }
};
```

**Database Schema Addition**:
```sql
ALTER TABLE applications ADD COLUMN checkout_id TEXT;
ALTER TABLE applications ADD COLUMN mpesa_receipt TEXT;
ALTER TABLE applications ADD COLUMN payment_status TEXT DEFAULT 'unpaid';
ALTER TABLE applications ADD COLUMN paid_at DATETIME;
```

---

### 4. For Client Management System

**Use Case**: Clients pay invoices

```javascript
// In your cm-backend Worker
import { MPesa } from './mpesa.js';

export default {
  async fetch(request, env) {
    const mpesa = new MPesa(env);
    
    // Client pays invoice
    if (url.pathname === '/api/invoices/pay' && request.method === 'POST') {
      const { invoiceId, phone } = await request.json();
      
      // Get invoice
      const invoice = await env.DB.prepare(
        'SELECT * FROM invoices WHERE id = ?'
      ).bind(invoiceId).first();
      
      if (!invoice) {
        return Response.json({ error: 'Invoice not found' }, { status: 404 });
      }
      
      if (invoice.status === 'paid') {
        return Response.json({ error: 'Already paid' }, { status: 400 });
      }
      
      // Initiate payment
      const payment = await mpesa.stkPush({
        phoneNumber: phone,
        amount: invoice.amount,
        accountReference: invoice.invoice_number,
        transactionDesc: 'Invoice Payment'
      });
      
      if (payment.success) {
        await env.DB.prepare(`
          UPDATE invoices 
          SET checkout_id = ?, status = 'pending'
          WHERE id = ?
        `).bind(payment.CheckoutRequestID, invoiceId).run();
        
        return Response.json({
          message: 'Check your phone to complete payment',
          checkoutId: payment.CheckoutRequestID
        });
      }
    }
    
    // M-Pesa callback
    if (url.pathname === '/api/mpesa/callback' && request.method === 'POST') {
      const callback = await request.json();
      const parsed = mpesa.parseCallback(callback);
      
      if (parsed.success) {
        await env.DB.prepare(`
          UPDATE invoices 
          SET status = 'paid',
              mpesa_receipt = ?,
              paid_at = datetime('now')
          WHERE checkout_id = ?
        `).bind(parsed.MpesaReceiptNumber, parsed.CheckoutRequestID).run();
        
        // Send payment confirmation email
      }
      
      return new Response('OK', { status: 200 });
    }
  }
};
```

---

## Deployment Steps

### 1. Add to Existing Worker

```bash
# Copy mpesa.js to your project
cp mpesa-integration/mpesa.js your-project/src/

# Update wrangler.toml
# Add callback URL variable
```

### 2. Set Secrets

```bash
cd your-project
wrangler secret put MPESA_CONSUMER_KEY
# Paste your key when prompted

wrangler secret put MPESA_CONSUMER_SECRET
# Paste your secret when prompted

wrangler secret put MPESA_PASSKEY
# Paste your passkey when prompted
```

### 3. Update Environment Variables

In your `wrangler.toml`:
```toml
[vars]
MPESA_ENVIRONMENT = "sandbox"
MPESA_BUSINESS_SHORT_CODE = "174379"
MPESA_CALLBACK_URL = "https://your-worker.workers.dev/api/mpesa/callback"
```

### 4. Deploy

```bash
wrangler deploy
```

---

## Frontend Integration

### HTML/JavaScript Example

```html
<button onclick="initiatePayment()">Pay Now</button>

<script>
async function initiatePayment() {
  const phone = document.getElementById('phone').value;
  const amount = 500; // KES 500
  
  try {
    const response = await fetch('/api/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: phone,
        amount: amount,
        reference: 'ORDER123',
        description: 'Service Payment'
      })
    });
    
    const result = await response.json();
    
    if (result.success) {
      alert('Check your phone to enter M-Pesa PIN');
      
      // Poll for payment status
      const checkoutId = result.CheckoutRequestID;
      checkPaymentStatus(checkoutId);
    } else {
      alert('Payment failed: ' + result.ResponseDescription);
    }
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function checkPaymentStatus(checkoutId) {
  // Poll every 5 seconds for 2 minutes
  let attempts = 0;
  const maxAttempts = 24; // 2 minutes
  
  const interval = setInterval(async () => {
    attempts++;
    
    try {
      const response = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkoutRequestID: checkoutId })
      });
      
      const result = await response.json();
      
      if (result.ResultCode === '0') {
        clearInterval(interval);
        alert('Payment successful!');
        window.location.reload();
      } else if (result.ResultCode !== '1037') {
        // Not timeout, so failed
        clearInterval(interval);
        alert('Payment failed');
      }
    } catch (error) {
      console.error('Error checking status:', error);
    }
    
    if (attempts >= maxAttempts) {
      clearInterval(interval);
      alert('Payment verification timeout. Check your email for confirmation.');
    }
  }, 5000);
}
</script>
```

---

## Testing Checklist

- [ ] Get sandbox credentials from Daraja Portal
- [ ] Set up environment variables
- [ ] Deploy Worker
- [ ] Test STK Push with sandbox phone (254708374149)
- [ ] Enter PIN 1234 on prompt
- [ ] Verify callback receives success
- [ ] Check database updated correctly
- [ ] Test failed payment (cancel prompt)
- [ ] Test transaction query
- [ ] Test with real phone numbers (small amounts)

---

## Production Checklist

- [ ] Complete Daraja KYC
- [ ] Request Go-Live approval
- [ ] Apply for Paybill with Safaricom
- [ ] Link Paybill to Co-op Bank account
- [ ] Configure auto-sweep frequency
- [ ] Get production credentials
- [ ] Update environment to 'production'
- [ ] Update callback URL to production Worker
- [ ] Test with small real transactions
- [ ] Monitor first few days closely
- [ ] Set up transaction logging/monitoring

---

## Support

For issues:
1. Check Cloudflare Workers logs: `wrangler tail`
2. Check Daraja Portal for transaction status
3. Contact Safaricom API support: apiops@safaricom.co.ke
4. Check M-Pesa statement for transaction trail

## Cost Estimate

**Monthly for 1000 transactions:**
- Transaction fees (1.5%): KES 15,000 × 0.015 = KES 225
- Paybill monthly fee: KES 0-500 (depends on agreement)
- Cloudflare Workers: Free (up to 100k requests/day)
- **Total**: ~KES 225-725/month

**Per Transaction:**
- Customer pays: KES 1000
- M-Pesa fee: ~KES 15 (1.5%)
- You receive in bank: KES 985
