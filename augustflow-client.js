// augustflow-client.js — Level 3 Central License & Digital Contract Client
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

    clearSession() {
      sessionStorage.removeItem(this.sessionTokenKey);
    }

    /**
     * Core request wrapper
     * Direct Google Apps Script Web App uses text/plain to avoid CORS preflight.
     */
    async request(action, payload = {}, opts = {}) {
      const url = this.getApiUrl();
      const token = opts.overrideToken !== undefined
        ? opts.overrideToken
        : (opts.publicRequest ? "" : this.getSessionToken());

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

    // --- Level 3 Security & Client-Only Actions ---

    /** Verify Admin Master Password against Apps Script Properties */
    async verifyAdmin(masterPassword) {
      const res = await this.request("VERIFY_ADMIN", {}, { overrideToken: masterPassword });
      if (res.authorized) {
        this.setSessionToken(masterPassword);
      }
      return res;
    }

    /** Fetch strictly 1 client contract using contract_id + secret_token (No admin session needed) */
    async getClientContract({ contract_id, secret_token }) {
      return this.request(
        "GET_CLIENT_CONTRACT",
        { contract_id, secret_token },
        { publicRequest: true }
      );
    }

    // --- Core Backend Actions ---

    /** 1. VERIFY_LICENSE */
    async verifyLicense({ client_id, app_code, domain = global.location?.hostname || "" }) {
      return this.request("VERIFY_LICENSE", { client_id, app_code, domain }, { publicRequest: true });
    }

    /** 2. UPSERT_LICENSE (Manual Trial / Custom Date / Status / Category / Installment Fields) */
    async upsertLicense({
      client_id,
      client_name,
      app_code,
      category = "Services",
      app_domain = "",
      status,
      start_date,
      expiry_date,
      grace_days,
      alert_days_csv,
      contract_id = "",
      total_contract_ks,
      amount_paid,
      next_payment_due_date,
      payment_ref,
      notes = ""
    }) {
      const payload = {
        client_id,
        client_name,
        app_code,
        category,
        app_domain,
        status,
        start_date,
        expiry_date,
        grace_days: Number(grace_days),
        alert_days_csv,
        contract_id,
        notes
      };
      if (total_contract_ks !== undefined && total_contract_ks !== "") payload.total_contract_ks = Number(total_contract_ks);
      if (amount_paid !== undefined && amount_paid !== "") payload.amount_paid = Number(amount_paid);
      if (next_payment_due_date !== undefined) payload.next_payment_due_date = next_payment_due_date;
      if (payment_ref !== undefined) payload.payment_ref = payment_ref;

      return this.request("UPSERT_LICENSE", payload);
    }

    /** 3. ACTIVATE_PAID_LICENSE */
    async activatePaidLicense({
      client_id,
      app_code,
      amount_paid,
      total_contract_ks,
      is_installment_addon = false,
      next_payment_due_date = "",
      start_date,
      expiry_date,
      contract_id,
      payment_ref = ""
    }) {
      return this.request("ACTIVATE_PAID_LICENSE", {
        client_id,
        app_code,
        amount_paid: Number(amount_paid),
        total_contract_ks: total_contract_ks !== undefined && total_contract_ks !== "" ? Number(total_contract_ks) : undefined,
        is_installment_addon: Boolean(is_installment_addon),
        next_payment_due_date,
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
      category = "Services",
      monthly_fee_ks = 0,
      billing_plan = "10 Months - 2 Months Free",
      setup_fee_ks = 0,
      setup_fee_mode = "WAIVED",
      total_amount_ks = 0,
      fee_ks,
      scope,
      start_date,
      expiry_date,
      grace_days,
      renewal_terms,
      contract_hash,
      contract_text
    }) {
      const finalTotal = Number(total_amount_ks || fee_ks || 0);
      return this.request("CREATE_DIGITAL_CONTRACT", {
        contract_id,
        client_id,
        client_name,
        app_code,
        category,
        monthly_fee_ks: Number(monthly_fee_ks || 0),
        billing_plan,
        setup_fee_ks: Number(setup_fee_ks || 0),
        setup_fee_mode,
        total_amount_ks: finalTotal,
        fee_ks: finalTotal,
        currency: "Ks",
        scope,
        start_date,
        expiry_date,
        grace_days: Number(grace_days),
        renewal_terms,
        contract_hash,
        contract_text
      });
    }

    /** 5. SIGN_DIGITAL_CONTRACT (Works via Client Secret Token OR Admin Session) */
    async signDigitalContract({
      contract_id,
      secret_token = "",
      signer_name,
      signer_role,
      signer_email = "",
      consent_accepted,
      signature_type = "PAD",
      signature_data,
      contract_hash,
      signed_at
    }) {
      return this.request(
        "SIGN_DIGITAL_CONTRACT",
        {
          contract_id,
          secret_token,
          signer_name,
          signer_role,
          signer_email,
          consent_accepted: Boolean(consent_accepted),
          signature_type,
          signature_data,
          contract_hash,
          signed_at
        },
        { publicRequest: Boolean(secret_token) }
      );
    }

    /** Fetch all licenses & contracts (Admin-only) */
    async fetchDashboardData() {
      return this.request("LIST_DASHBOARD_DATA", {});
    }

    // --- Shared Utilities (DD-MM-YYYY, Ks, SHA-256) ---

    static formatDateDDMMYYYY(dateInput) {
      if (!dateInput) return "";
      if (typeof dateInput === "string" && /^\d{2}-\d{2}-\d{4}$/.test(dateInput)) return dateInput;
      const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
      if (Number.isNaN(d.getTime())) return "";
      const dd = String(d.getDate()).padStart(2, "0");
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const yyyy = d.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    }

    static parseDDMMYYYY(str) {
      if (!str || !/^\d{2}-\d{2}-\d{4}$/.test(String(str).trim())) return null;
      const [dd, mm, yyyy] = String(str).trim().split("-").map(Number);
      return new Date(yyyy, mm - 1, dd, 23, 59, 59);
    }

    static toISODateInput(ddmmyyyy) {
      if (!ddmmyyyy || !/^\d{2}-\d{2}-\d{4}$/.test(String(ddmmyyyy).trim())) return "";
      const [dd, mm, yyyy] = String(ddmmyyyy).trim().split("-");
      return `${yyyy}-${mm}-${dd}`;
    }

    static fromISODateInput(iso) {
      if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso).trim())) return "";
      const [yyyy, mm, dd] = String(iso).trim().split("-");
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

    static buildClientSignUrl(contractId, secretToken) {
      const base = `${global.location.origin}${global.location.pathname}`;
      return `${base}?sign=${encodeURIComponent(contractId)}&t=${encodeURIComponent(secretToken)}`;
    }
  }

  global.AugustFlowClient = AugustFlowClient;
})(window);
