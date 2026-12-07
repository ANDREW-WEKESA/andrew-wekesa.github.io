/**
 * M-Pesa Daraja API Integration for Cloudflare Workers
 * Compatible with Co-op Bank auto-sweep
 */

export class MPesa {
  constructor(env) {
    this.env = env;
    this.environment = env.MPESA_ENVIRONMENT || 'sandbox';
    
    // API Base URLs
    this.baseURL = this.environment === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke';
    
    // Credentials
    this.consumerKey = env.MPESA_CONSUMER_KEY;
    this.consumerSecret = env.MPESA_CONSUMER_SECRET;
    this.businessShortCode = env.MPESA_BUSINESS_SHORT_CODE || '174379'; // Default sandbox
    this.passkey = env.MPESA_PASSKEY;
    this.callbackURL = env.MPESA_CALLBACK_URL;
  }

  /**
   * Get OAuth access token
   */
  async getAccessToken() {
    try {
      const auth = btoa(`${this.consumerKey}:${this.consumerSecret}`);
      
      const response = await fetch(
        `${this.baseURL}/oauth/v1/generate?grant_type=client_credentials`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Basic ${auth}`
          }
        }
      );

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(`OAuth failed: ${data.errorMessage || 'Unknown error'}`);
      }

      return data.access_token;
    } catch (error) {
      console.error('Error getting access token:', error);
      throw error;
    }
  }

  /**
   * Generate password for STK Push
   */
  generatePassword(timestamp) {
    const str = `${this.businessShortCode}${this.passkey}${timestamp}`;
    return btoa(str);
  }

  /**
   * Format phone number to 254XXXXXXXXX
   */
  formatPhoneNumber(phone) {
    // Remove any spaces, hyphens, or plus signs
    phone = phone.replace(/[\s\-\+]/g, '');
    
    // If starts with 0, replace with 254
    if (phone.startsWith('0')) {
      phone = '254' + phone.substring(1);
    }
    
    // If doesn't start with 254, prepend it
    if (!phone.startsWith('254')) {
      phone = '254' + phone;
    }
    
    return phone;
  }

  /**
   * Initiate STK Push (Lipa Na M-Pesa Online)
   * 
   * @param {Object} options
   * @param {string} options.phoneNumber - Customer phone number (0712345678 or 254712345678)
   * @param {number} options.amount - Amount in KES
   * @param {string} options.accountReference - Your internal reference (e.g., invoice number)
   * @param {string} options.transactionDesc - Description of the transaction
   * @returns {Object} Response with CheckoutRequestID if successful
   */
  async stkPush({ phoneNumber, amount, accountReference, transactionDesc }) {
    try {
      // Validate inputs
      if (!phoneNumber || !amount || !accountReference) {
        throw new Error('Missing required fields: phoneNumber, amount, accountReference');
      }

      // Format phone number
      const formattedPhone = this.formatPhoneNumber(phoneNumber);
      
      // Validate phone number format
      if (!/^254[17]\d{8}$/.test(formattedPhone)) {
        throw new Error('Invalid phone number format. Must be 254XXXXXXXXX');
      }

      // Get access token
      const accessToken = await this.getAccessToken();
      
      // Generate timestamp (YYYYMMDDHHmmss)
      const timestamp = new Date().toISOString()
        .replace(/[-:T.]/g, '')
        .substring(0, 14);
      
      // Generate password
      const password = this.generatePassword(timestamp);

      // STK Push request payload
      const payload = {
        BusinessShortCode: this.businessShortCode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.round(amount), // Ensure integer
        PartyA: formattedPhone, // Customer phone
        PartyB: this.businessShortCode, // Your paybill
        PhoneNumber: formattedPhone,
        CallBackURL: this.callbackURL,
        AccountReference: accountReference.substring(0, 12), // Max 12 chars
        TransactionDesc: transactionDesc.substring(0, 13) // Max 13 chars
      };

      const response = await fetch(
        `${this.baseURL}/mpesa/stkpush/v1/processrequest`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        }
      );

      const data = await response.json();

      // Check if request was successful
      if (data.ResponseCode === '0') {
        return {
          success: true,
          CheckoutRequestID: data.CheckoutRequestID,
          MerchantRequestID: data.MerchantRequestID,
          ResponseCode: data.ResponseCode,
          ResponseDescription: data.ResponseDescription,
          CustomerMessage: data.CustomerMessage
        };
      } else {
        return {
          success: false,
          ResponseCode: data.ResponseCode,
          ResponseDescription: data.ResponseDescription || data.errorMessage,
          CustomerMessage: data.CustomerMessage
        };
      }
    } catch (error) {
      console.error('STK Push error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Query STK Push transaction status
   * 
   * @param {string} checkoutRequestID - The CheckoutRequestID from stkPush response
   * @returns {Object} Transaction status
   */
  async queryTransaction(checkoutRequestID) {
    try {
      const accessToken = await this.getAccessToken();
      
      // Generate timestamp
      const timestamp = new Date().toISOString()
        .replace(/[-:T.]/g, '')
        .substring(0, 14);
      
      // Generate password
      const password = this.generatePassword(timestamp);

      const payload = {
        BusinessShortCode: this.businessShortCode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestID
      };

      const response = await fetch(
        `${this.baseURL}/mpesa/stkpushquery/v1/query`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        }
      );

      const data = await response.json();

      return {
        success: data.ResponseCode === '0',
        ResultCode: data.ResultCode,
        ResultDesc: data.ResultDesc,
        MerchantRequestID: data.MerchantRequestID,
        CheckoutRequestID: data.CheckoutRequestID,
        ResponseCode: data.ResponseCode,
        ResponseDescription: data.ResponseDescription
      };
    } catch (error) {
      console.error('Query transaction error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Parse callback data from M-Pesa
   * Call this in your callback endpoint
   * 
   * @param {Object} callbackData - The JSON body from M-Pesa callback
   * @returns {Object} Parsed payment details
   */
  parseCallback(callbackData) {
    try {
      const stkCallback = callbackData.Body.stkCallback;
      const resultCode = stkCallback.ResultCode;
      
      // Base response
      const result = {
        MerchantRequestID: stkCallback.MerchantRequestID,
        CheckoutRequestID: stkCallback.CheckoutRequestID,
        ResultCode: resultCode,
        ResultDesc: stkCallback.ResultDesc,
        success: resultCode === 0
      };

      // If successful, extract payment metadata
      if (resultCode === 0 && stkCallback.CallbackMetadata) {
        const metadata = stkCallback.CallbackMetadata.Item;
        
        result.Amount = metadata.find(item => item.Name === 'Amount')?.Value;
        result.MpesaReceiptNumber = metadata.find(item => item.Name === 'MpesaReceiptNumber')?.Value;
        result.TransactionDate = metadata.find(item => item.Name === 'TransactionDate')?.Value;
        result.PhoneNumber = metadata.find(item => item.Name === 'PhoneNumber')?.Value;
      }

      return result;
    } catch (error) {
      console.error('Error parsing callback:', error);
      return {
        success: false,
        error: 'Failed to parse callback data'
      };
    }
  }

  /**
   * Common result codes and their meanings
   */
  static getResultCodeMessage(code) {
    const codes = {
      '0': 'Success',
      '1': 'Insufficient Funds',
      '1032': 'Request cancelled by user',
      '1037': 'Timeout - User did not enter PIN',
      '2001': 'Invalid phone number',
      '1': 'Balance insufficient',
      '1019': 'Transaction expired',
      '1001': 'Unable to lock subscriber, a transaction is already in process'
    };

    return codes[code.toString()] || 'Unknown error';
  }
}

/**
 * Example Worker Implementation
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const mpesa = new MPesa(env);

    // Handle STK Push request
    if (url.pathname === '/pay' && request.method === 'POST') {
      try {
        const body = await request.json();
        
        const result = await mpesa.stkPush({
          phoneNumber: body.phone,
          amount: body.amount,
          accountReference: body.reference || 'ORDER',
          transactionDesc: body.description || 'Payment'
        });

        return Response.json(result);
      } catch (error) {
        return Response.json({
          success: false,
          error: error.message
        }, { status: 400 });
      }
    }

    // Handle M-Pesa callback
    if (url.pathname === '/mpesa/callback' && request.method === 'POST') {
      try {
        const callback = await request.json();
        const parsed = mpesa.parseCallback(callback);

        if (parsed.success) {
          // Payment successful - update your database
          console.log('Payment received:', {
            amount: parsed.Amount,
            receipt: parsed.MpesaReceiptNumber,
            phone: parsed.PhoneNumber,
            checkoutID: parsed.CheckoutRequestID
          });

          // TODO: Update your database here
          // await env.DB.prepare(
          //   'UPDATE orders SET status = ?, mpesa_receipt = ? WHERE checkout_id = ?'
          // ).bind('paid', parsed.MpesaReceiptNumber, parsed.CheckoutRequestID).run();
        } else {
          console.log('Payment failed:', parsed.ResultDesc);
        }

        return new Response('OK', { status: 200 });
      } catch (error) {
        console.error('Callback error:', error);
        return new Response('Error', { status: 500 });
      }
    }

    // Handle transaction query
    if (url.pathname === '/query' && request.method === 'POST') {
      try {
        const body = await request.json();
        const result = await mpesa.queryTransaction(body.checkoutRequestID);
        return Response.json(result);
      } catch (error) {
        return Response.json({
          success: false,
          error: error.message
        }, { status: 400 });
      }
    }

    return Response.json({
      message: 'M-Pesa Integration API',
      endpoints: {
        'POST /pay': 'Initiate STK Push',
        'POST /query': 'Query transaction status',
        'POST /mpesa/callback': 'M-Pesa callback handler'
      }
    });
  }
};
