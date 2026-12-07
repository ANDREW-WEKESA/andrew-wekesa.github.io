# M-Pesa STK Push Integration

A reusable M-Pesa Daraja API implementation for Cloudflare Workers that works with Co-op Bank auto-sweep.

## Features
- STK Push (Lipa Na M-Pesa Online)
- Payment verification
- Callback handling
- Environment-based configuration
- Error handling and logging

## Setup Requirements

### 1. Safaricom Daraja Portal
1. Register at https://developer.safaricom.co.ke
2. Create an app to get:
   - Consumer Key
   - Consumer Secret
3. Go Live to get production credentials

### 2. M-Pesa Paybill Setup
1. Apply for Paybill with Safaricom (KES 5,000-10,000 fee)
2. Get:
   - Paybill Number (Business Short Code)
   - Passkey (from Daraja Portal)

### 3. Co-op Bank Auto-Sweep
1. Link your Co-op Bank account to the Paybill
2. Configure auto-sweep frequency (instant/daily/weekly)
3. Set sweep amount threshold if needed

## Environment Variables

Add these to your Cloudflare Workers secrets:

```bash
# Daraja API Credentials (Sandbox for testing)
MPESA_CONSUMER_KEY=your_consumer_key
MPESA_CONSUMER_SECRET=your_consumer_secret

# Production Credentials (after going live)
MPESA_BUSINESS_SHORT_CODE=174379  # Your Paybill number
MPESA_PASSKEY=your_passkey
MPESA_ENVIRONMENT=sandbox  # or 'production'

# Callback URLs
MPESA_CALLBACK_URL=https://your-worker.workers.dev/mpesa/callback
```

## Installation

### For existing Cloudflare Workers project:

1. Copy `mpesa.js` to your project
2. Import and use:

```javascript
import { MPesa } from './mpesa.js';

export default {
  async fetch(request, env) {
    const mpesa = new MPesa(env);
    
    // Initiate STK Push
    const result = await mpesa.stkPush({
      phoneNumber: '254712345678',
      amount: 100,
      accountReference: 'INV001',
      transactionDesc: 'Payment for services'
    });
    
    return Response.json(result);
  }
};
```

## Usage Examples

### 1. Basic STK Push

```javascript
const mpesa = new MPesa(env);

const payment = await mpesa.stkPush({
  phoneNumber: '254712345678',  // Customer phone (254 format)
  amount: 500,                  // Amount in KES
  accountReference: 'ORDER123', // Your internal reference
  transactionDesc: 'Service Payment'
});

if (payment.success) {
  console.log('CheckoutRequestID:', payment.CheckoutRequestID);
  // Store CheckoutRequestID to verify payment later
}
```

### 2. Query Payment Status

```javascript
const status = await mpesa.queryTransaction('ws_CO_123456789');

if (status.success && status.ResultCode === '0') {
  console.log('Payment successful!');
  console.log('M-Pesa Receipt:', status.MpesaReceiptNumber);
  console.log('Amount:', status.TransactionAmount);
}
```

### 3. Handle Callback

```javascript
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    
    if (url.pathname === '/mpesa/callback' && request.method === 'POST') {
      const callback = await request.json();
      
      if (callback.Body.stkCallback.ResultCode === 0) {
        // Payment successful
        const checkoutRequestID = callback.Body.stkCallback.CheckoutRequestID;
        const amount = callback.Body.stkCallback.CallbackMetadata.Item
          .find(item => item.Name === 'Amount').Value;
        
        // Update your database, send confirmation email, etc.
        console.log(`Payment of KES ${amount} successful`);
      }
      
      return new Response('OK', { status: 200 });
    }
  }
};
```

## Integration with Your Projects

### FundiPro (Artisan Booking)
```javascript
// When customer books a service
const booking = await mpesa.stkPush({
  phoneNumber: customer.phone,
  amount: service.price,
  accountReference: `BOOKING-${bookingId}`,
  transactionDesc: `${artisan.name} - ${service.name}`
});
```

### HMS (Hospital Management)
```javascript
// Patient billing
const payment = await mpesa.stkPush({
  phoneNumber: patient.phone,
  amount: invoice.total,
  accountReference: `INV-${invoice.id}`,
  transactionDesc: `Hospital Bill - ${patient.name}`
});
```

### SmartBursary (NG-CDF Bursary)
```javascript
// Application fee payment
const payment = await mpesa.stkPush({
  phoneNumber: applicant.phone,
  amount: 100,  // Application fee
  accountReference: `APP-${applicationId}`,
  transactionDesc: 'Bursary Application Fee'
});
```

## Testing

### Sandbox Test Credentials (provided by Safaricom):
- Shortcode: 174379
- Passkey: Available on Daraja Portal
- Test Phone: 254708374149

### Test Flow:
1. Use sandbox credentials in env
2. Trigger STK Push with test phone number
3. Enter PIN: 1234 (sandbox)
4. Check callback or query status

## Going to Production

1. **Complete Daraja KYC**: Submit business documents
2. **Go Live Request**: Request production credentials
3. **Update Environment Variables**: Switch to production credentials
4. **Set MPESA_ENVIRONMENT**: Change from 'sandbox' to 'production'
5. **Configure Callbacks**: Ensure your Worker is accessible publicly
6. **Test Small Amounts**: Start with small transactions

## Money Flow

```
Customer Phone
    ↓ (enters PIN)
Your M-Pesa Paybill Float
    ↓ (auto-sweep configured)
Co-op Bank Account
```

## Error Handling

The integration handles common errors:
- Invalid phone numbers
- Insufficient funds
- Cancelled by user
- Network timeouts
- Invalid credentials

Check `result.success` and `result.ResponseDescription` for details.

## Security Notes

1. **Never expose credentials**: Use Cloudflare Workers secrets
2. **Validate callbacks**: Verify callback source IP if possible
3. **Log transactions**: Keep audit trail of all payment attempts
4. **Handle duplicates**: Check CheckoutRequestID before processing
5. **Secure endpoints**: Add authentication to callback URLs

## Support

- Daraja Portal: https://developer.safaricom.co.ke
- Safaricom Support: apiops@safaricom.co.ke
- Documentation: https://developer.safaricom.co.ke/Documentation

## Cost Breakdown

- Paybill Setup: KES 5,000-10,000 (one-time)
- Transaction Fee: 1-2% per transaction
- Withdrawal to Bank: Free (auto-sweep)
- Monthly Paybill Fee: ~KES 0 (depends on agreement)
