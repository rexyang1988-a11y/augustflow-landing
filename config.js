// config.js
window.AUGUSTFLOW_CONFIG = {
  apiUrl: "https://script.google.com/macros/s/YOUR_DEPLOYED_SCRIPT_ID/exec",
  // Cloudflare Worker Proxy မှတစ်ဆင့် ခေါ်မှသာ true ထားပါ (Direct GAS Web App ဆို false ထားပါ)
  useAuthHeader: false,
  supportPhone: "09-XXX-XXX-XXX",
  supportTelegram: "@AugustFlow_Service_bot",
  defaultGraceDays: 7,
  defaultAlertDaysCsv: "30,14,7,3,1"
};
