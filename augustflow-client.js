// augustflow-client.js
(function (global) {
  "use strict";

  class AugustFlowClient {
    constructor(options = {}) {
      const cfg = global.AUGUSTFLOW_CONFIG || {};
      this.apiUrl = options.apiUrl || cfg.apiUrl || "";
      this.useAuthHeader = options.useAuthHeader ?? cfg.useAuthHeader ?? false;
      this.sessionTokenKey = options.sessionTokenKey || "af_admin_session_token";
    }

    getApiUrl() {
      const url = this.apiUrl || (global.AUGUSTFLOW_CONFIG && global.AUGUSTFLOW_CONFIG.apiUrl);
      if (!url) {
        throw new Error("AUGUSTFLOW_CONFIG.apiUrl is not configured.");
      }
      return url;
    }

    setSessionToken(token) {
      if (token) sessionStorage.setItem(this.sessionTokenKey, token);
      else sessionStorage.removeItem(this.sessionTokenKey);
    }

    getSessionToken() {
      return sessionStorage.getItem(this.sessionTokenKey) || "";
    }

    /**
     * Core request wrapper
     * Note: Direct Google Apps Script Web App requires text/plain to avoid CORS preflight.
     * Session token is safely attached in payload (and header when proxied via Cloudflare Worker).
     */
    async request(action, payload = {}) {
      const url = this.getApiUrl();
      const token = this.getSessionToken();

      const bodyData = {
        action,
        session_token: token || undefined,
        payload
      };

      const headers = {
        "Content-Type": this.useAuthHeader ? "application/json" : "text/plain;charset=utf-8"
      };

      if (this.useAuthHeader && token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      let response;
      try {
        response = await fetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify(bodyData),
          redirect: "follow"
        });
      } catch (networkErr) {
        throw new Error(`Network error (${action}): ${networkErr.message}`);
      }

      const rawText = await response.text();
      let data;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(`Invalid JSON response from server (${response.status})`);
      }

      if (!response.ok || data.ok === false || data.success === false || data.error) {
        throw new Error(data.error || data.message || `API Error (${action})`);
      }

      return data;
    }

    // --- 5 Required Backend Actions ---

    /** 1. VERIFY_LICENSE */
    async verifyLicense({ client_id, app_code, domain = global.location?.hostname || "" }) {
      return this.request("VERIFY_LICENSE", { client_id, app_code, domain });
    }

    /** 2. UPSERT_LICENSE (Manual Trial / Custom Date / Status update) */
    async upsertLicense({
      client_id,
      client_name,
      app_code,
      status,
      start_date,
      expiry_date,
      grace_days,
      alert_days_csv,
      notes = ""
    }) {
      return this.request("UPSERT_LICENSE", {
        client_id,
        client_name,
        app_code,
        status,
        start_date,
        expiry_date,
        grace_days: Number(grace_days),
        alert_days_csv,
        notes
      });
    }

    /** 3. ACTIVATE_PAID_LICENSE */
    async activatePaidLicense({
      client_id,
      app_code,
      amount_paid,
      start_date,
      expiry_date,
      contract_id,
      payment_ref = ""
    }) {
      return this.request("ACTIVATE_PAID_LICENSE", {
        client_id,
        app_code,
        amount_paid: Number(amount_paid),
        currency: "Ks",
        start_date,
        expiry_date,
        contract_id,
        payment_ref
      });
    }

    /** 4. CREATE_DIGITAL_CONTRACT */
    async createDigitalContract({
      contract_id,
      client_id,
      client_name,
      app_code,
      scope,
      fee_ks,
      start_date,
      expiry_date,
      grace_days,
      renewal_terms,
      contract_hash,
      contract_text
    }) {
      return this.request("CREATE_DIGITAL_CONTRACT", {
        contract_id,
        client_id,
        client_name,
        app_code,
        scope,
        fee_ks: Number(fee_ks),
        currency: "Ks",
        start_date,
        expiry_date,
        grace_days: Number(grace_days),
        renewal_terms,
        contract_hash,
        contract_text
      });
    }

    /** 5. SIGN_DIGITAL_CONTRACT */
    async signDigitalContract({
      contract_id,
      signer_name,
      signer_role,
      signer_email,
      consent_accepted,
      signature_type,
      signature_data,
      contract_hash,
      signed_at
    }) {
      return this.request("SIGN_DIGITAL_CONTRACT", {
        contract_id,
        signer_name,
        signer_role,
        signer_email,
        consent_accepted: Boolean(consent_accepted),
        signature_type,
        signature_data,
        contract_hash,
        signed_at
      });
    }

    /** Optional helper if your GAS backend exposes LIST_DASHBOARD_DATA */
    async fetchDashboardData() {
      return this.request("LIST_DASHBOARD_DATA", {});
    }

    // --- Shared Utilities (DD-MM-YYYY, Ks, SHA-256) ---

    static formatDateDDMMYYYY(dateInput) {
      if (!dateInput) return "";
      if (/^\d{2}-\d{2}-\d{4}$/.test(dateInput)) return dateInput;
      const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
      if (Number.isNaN(d.getTime())) return "";
      const dd = String(d.getDate()).padStart(2, "0");
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const yyyy = d.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    }

    static parseDDMMYYYY(str) {
      if (!str || !/^\d{2}-\d{2}-\d{4}$/.test(str)) return null;
      const [dd, mm, yyyy] = str.split("-").map(Number);
      return new Date(yyyy, mm - 1, dd, 23, 59, 59);
    }

    static toISODateInput(ddmmyyyy) {
      if (!ddmmyyyy || !/^\d{2}-\d{2}-\d{4}$/.test(ddmmyyyy)) return "";
      const [dd, mm, yyyy] = ddmmyyyy.split("-");
      return `${yyyy}-${mm}-${dd}`;
    }

    static fromISODateInput(iso) {
      if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
      const [yyyy, mm, dd] = iso.split("-");
      return `${dd}-${mm}-${yyyy}`;
    }

    static formatKs(amount) {
      const n = Number(amount || 0);
      return `${n.toLocaleString("en-US")} Ks`;
    }

    static calcDaysLeft(expiryDDMMYYYY) {
      const exp = AugustFlowClient.parseDDMMYYYY(expiryDDMMYYYY);
      if (!exp) return null;
      const now = new Date();
      const diffMs = exp.getTime() - now.getTime();
      return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    }

    static async sha256Hex(text) {
      const encoder = new TextEncoder();
      const data = encoder.encode(text);
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  }

  global.AugustFlowClient = AugustFlowClient;
})(window);
