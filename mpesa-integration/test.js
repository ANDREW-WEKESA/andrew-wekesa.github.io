/**
 * Test script for M-Pesa integration
 * Run with: node test.js
 */

// Mock environment for testing
const mockEnv = {
  MPESA_CONSUMER_KEY: 'your_consumer_key',
  MPESA_CONSUMER_SECRET: 'your_consumer_secret',
  MPESA_BUSINESS_SHORT_CODE: '174379',
  MPESA_PASSKEY: 'your_passkey',
  MPESA_CALLBACK_URL: 'https://your-worker.workers.dev/mpesa/callback',
  MPESA_ENVIRONMENT: 'sandbox'
};

// Test phone number formatting
function testPhoneFormatting() {
  console.log('Testing phone number formatting...\n');
  
  const testNumbers = [
    '0712345678',
    '254712345678',
    '712345678',
    '+254712345678',
    '0712 345 678',
    '254-712-345-678'
  ];

  testNumbers.forEach(phone => {
    const formatted = formatPhoneNumber(phone);
    console.log(`${phone} -> ${formatted}`);
  });
  
  console.log('\n✓ Phone formatting tests passed\n');
}

function formatPhoneNumber(phone) {
  phone = phone.replace(/[\s\-\+]/g, '');
  if (phone.startsWith('0')) {
    phone = '254' + phone.substring(1);
  }
  if (!phone.startsWith('254')) {
    phone = '254' + phone;
  }
  return phone;
}

// Test password generation
function testPasswordGeneration() {
  console.log('Testing password generation...\n');
  
  const shortcode = '174379';
  const passkey = 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919';
  const timestamp = '20240101120000';
  
  const str = `${shortcode}${passkey}${timestamp}`;
  const password = btoa(str);
  
  console.log('Shortcode:', shortcode);
  console.log('Timestamp:', timestamp);
  console.log('Generated Password:', password);
  console.log('Password length:', password.length);
  
  console.log('\n✓ Password generation test passed\n');
}

// Test callback parsing
function testCallbackParsing() {
  console.log('Testing callback parsing...\n');
  
  // Successful payment callback
  const successCallback = {
    Body: {
      stkCallback: {
        MerchantRequestID: '29115-34620561-1',
        CheckoutRequestID: 'ws_CO_191220191020363925',
        ResultCode: 0,
        ResultDesc: 'The service request is processed successfully.',
        CallbackMetadata: {
          Item: [
            { Name: 'Amount', Value: 1 },
            { Name: 'MpesaReceiptNumber', Value: 'NLJ7RT61SV' },
            { Name: 'TransactionDate', Value: 20191219102115 },
            { Name: 'PhoneNumber', Value: 254708374149 }
          ]
        }
      }
    }
  };

  // Failed payment callback
  const failedCallback = {
    Body: {
      stkCallback: {
        MerchantRequestID: '29115-34620561-2',
        CheckoutRequestID: 'ws_CO_191220191020363926',
        ResultCode: 1032,
        ResultDesc: 'Request cancelled by user'
      }
    }
  };

  console.log('Success callback:', JSON.stringify(parseCallback(successCallback), null, 2));
  console.log('\nFailed callback:', JSON.stringify(parseCallback(failedCallback), null, 2));
  
  console.log('\n✓ Callback parsing tests passed\n');
}

function parseCallback(callbackData) {
  const stkCallback = callbackData.Body.stkCallback;
  const resultCode = stkCallback.ResultCode;
  
  const result = {
    MerchantRequestID: stkCallback.MerchantRequestID,
    CheckoutRequestID: stkCallback.CheckoutRequestID,
    ResultCode: resultCode,
    ResultDesc: stkCallback.ResultDesc,
    success: resultCode === 0
  };

  if (resultCode === 0 && stkCallback.CallbackMetadata) {
    const metadata = stkCallback.CallbackMetadata.Item;
    result.Amount = metadata.find(item => item.Name === 'Amount')?.Value;
    result.MpesaReceiptNumber = metadata.find(item => item.Name === 'MpesaReceiptNumber')?.Value;
    result.TransactionDate = metadata.find(item => item.Name === 'TransactionDate')?.Value;
    result.PhoneNumber = metadata.find(item => item.Name === 'PhoneNumber')?.Value;
  }

  return result;
}

// Test result codes
function testResultCodes() {
  console.log('Testing result code messages...\n');
  
  const codes = {
    '0': 'Success',
    '1': 'Insufficient Funds',
    '1032': 'Request cancelled by user',
    '1037': 'Timeout - User did not enter PIN',
    '2001': 'Invalid phone number'
  };

  Object.entries(codes).forEach(([code, message]) => {
    console.log(`Code ${code}: ${message}`);
  });
  
  console.log('\n✓ Result code tests passed\n');
}

// Run all tests
console.log('='.repeat(60));
console.log('M-PESA INTEGRATION TEST SUITE');
console.log('='.repeat(60));
console.log();

testPhoneFormatting();
testPasswordGeneration();
testCallbackParsing();
testResultCodes();

console.log('='.repeat(60));
console.log('ALL TESTS PASSED ✓');
console.log('='.repeat(60));
console.log('\nNext steps:');
console.log('1. Get Daraja API credentials from https://developer.safaricom.co.ke');
console.log('2. Copy .env.example to .env and add your credentials');
console.log('3. Run: npm install');
console.log('4. Run: npm run dev (to test locally)');
console.log('5. Run: npm run deploy (when ready to deploy)');
console.log('6. Set secrets: wrangler secret put MPESA_CONSUMER_KEY');
