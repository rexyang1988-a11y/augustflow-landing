// license-guard.js
(function (global) {
  "use strict";

  async function runLicenseGuard(options = {}) {
    const cfg = global.AUGUSTFLOW_CONFIG || {};
    const apiUrl = options.apiUrl || cfg.apiUrl;
    const clientId = options.clientId || cfg.clientId;
    const appCode = options.appCode || cfg.appCode;
    const warningDays = options.warningDays ?? 7;

    if (!apiUrl || !clientId || !appCode) {
      console.warn("[AugustFlow Guard] Missing apiUrl, clientId, or appCode.");
      return;
    }

    const cacheKey = `af_lic_cache_${clientId}_${appCode}`;
    let result = null;

    try {
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "VERIFY_LICENSE",
          payload: {
            client_id: clientId,
            app_code: appCode,
            domain: global.location.hostname
          }
        })
      });
      result = await res.json();
      localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: result }));
    } catch (err) {
      // Short offline fallback (up to 24h) so temporary signal drops don't lock active clients
      const cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (cached && Date.now() - cached.ts < 24 * 60 * 60 * 1000) {
        result = cached.data;
      } else {
        return;
      }
    }

    const status = String(result.status || "").toUpperCase();
    const daysLeft = typeof result.days_left === "number" ? result.days_left : null;
    const expiryDate = result.expiry_date || "";

    if (status === "EXPIRED" || status === "SUSPENDED") {
      renderLockScreen({ status, clientId, appCode, expiryDate, cfg });
      return;
    }

    if (status === "GRACE") {
      renderTopBanner(
        `⚠️ Grace Period Notice: Your license expired on ${expiryDate}. Please renew within ${result.grace_days_left ?? ""} days to avoid service lock.`,
        "#b45309",
        "#fef3c7"
      );
      return;
    }

    if (status === "TRIAL") {
      renderTopBanner(
        `Trial Mode Active — ${daysLeft !== null ? daysLeft + " days remaining" : "Expires " + expiryDate}. Contact August Flow to activate full license.`,
        "#1d4ed8",
        "#dbeafe"
      );
      return;
    }

    if (status === "ACTIVE" && daysLeft !== null && daysLeft <= warningDays) {
      renderTopBanner(
        `Renewal Reminder: Your license expires in ${daysLeft} days (${expiryDate}).`,
        "#92400e",
        "#fef9c3"
      );
    }
  }

  function renderTopBanner(text, textColor, bgColor) {
    if (document.getElementById("af-license-banner")) return;
    const bar = document.createElement("div");
    bar.id = "af-license-banner";
    bar.style.cssText = `
      position: sticky; top: 0; z-index: 9998; width: 100%;
      background: ${bgColor}; color: ${textColor};
      padding: 10px 16px; font-family: Inter, system-ui, sans-serif;
      font-size: 13px; font-weight: 600; text-align: center;
      border-bottom: 1px solid rgba(0,0,0,0.08);
    `;
    bar.textContent = text;
    document.body.prepend(bar);
  }

  function renderLockScreen({ status, clientId, appCode, expiryDate, cfg }) {
    if (document.getElementById("af-license-lock")) return;
    const overlay = document.createElement("div");
    overlay.id = "af-license-lock";
    overlay.style.cssText = `
      position: fixed; inset: 0; z-index: 99999;
      background: rgba(15, 23, 42, 0.96); color: #f8fafc;
      display: flex; align-items: center; justify-content: center;
      padding: 24px; font-family: Inter, system-ui, sans-serif;
    `;
    overlay.innerHTML = `
      <div style="max-width:440px;width:100%;background:#1e293b;border:1px solid #334155;border-radius:16px;padding:28px;text-align:center;box-shadow:0 20px 40px rgba(0,0,0,0.4);">
        <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:#7f1d1d;color:#fecaca;font-size:12px;font-weight:700;margin-bottom:14px;">
          ACCESS ${status}
        </div>
        <h2 style="margin:0 0 10px;font-size:20px;font-weight:700;">Subscription Renewal Required</h2>
        <p style="margin:0 0 18px;font-size:13px;color:#cbd5e1;line-height:1.6;">
          Access to <strong>${appCode}</strong> (${clientId}) is currently locked${expiryDate ? ` as of <strong>${expiryDate}</strong>` : ""}.
          Your data in Google Sheets/Drive remains completely safe.
        </p>
        <div style="background:#0f172a;border-radius:10px;padding:12px;font-size:12px;color:#94a3b8;margin-bottom:18px;">
          Contact August Flow Support<br/>
          <strong style="color:#e2e8f0;">${cfg.supportTelegram || "@AugustFlow_Service_bot"} · ${cfg.supportPhone || ""}</strong>
        </div>
        <button onclick="location.reload()" style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:10px 18px;font-size:13px;font-weight:600;cursor:pointer;">
          Re-check License Status
        </button>
      </div>
    `;
    document.body.appendChild(overlay);
    document.body.style.overflow = "hidden";
  }

  global.AugustFlowGuard = { run: runLicenseGuard };
})(window);
