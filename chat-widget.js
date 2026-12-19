(function () {
  const WORKER_URL = "https://augustflow-ai-bot.YOUR-SUBDOMAIN.workers.dev/web-chat";

  const style = document.createElement("style");
  style.textContent = `
    #af-chat-btn { position:fixed; bottom:20px; right:20px; z-index:9999; width:56px; height:56px; border-radius:50%; border:none; cursor:pointer; background:linear-gradient(135deg,#06B6D4,#6366F1,#7C3AED); color:#fff; font-size:24px; box-shadow:0 8px 24px rgba(12,30,84,.35); }
    #af-chat-box { position:fixed; bottom:88px; right:20px; z-index:9999; width:340px; max-width:calc(100vw - 32px); height:440px; background:#fff; border-radius:18px; box-shadow:0 16px 40px rgba(12,30,84,.25); display:none; flex-direction:column; overflow:hidden; font-family:Inter,"Noto Sans Myanmar",sans-serif; border:1px solid #e2e8f0; }
    #af-chat-head { background:#0C1E54; color:#fff; padding:12px 16px; font-weight:700; display:flex; justify-content:space-between; align-items:center; font-size:14px; }
    #af-chat-msgs { flex:1; padding:12px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; background:#F8FAFC; font-size:13px; }
    .af-msg { padding:9px 12px; border-radius:12px; max-width:85%; line-height:1.45; white-space:pre-wrap; }
    .af-bot { background:#fff; color:#0F172A; align-self:flex-start; border:1px solid #e2e8f0; }
    .af-user { background:#1D4ED8; color:#fff; align-self:flex-end; }
    #af-chat-form { display:flex; border-top:1px solid #e2e8f0; padding:8px; gap:6px; background:#fff; }
    #af-chat-input { flex:1; border:1px solid #cbd5e1; border-radius:10px; padding:8px 10px; font-size:13px; outline:none; }
    #af-chat-send { background:#0C1E54; color:#fff; border:none; border-radius:10px; padding:0 14px; font-weight:600; cursor:pointer; font-size:13px; }
  `;
  document.head.appendChild(style);

  const btn = document.createElement("button");
  btn.id = "af-chat-btn";
  btn.innerHTML = "💬";
  document.body.appendChild(btn);

  const box = document.createElement("div");
  box.id = "af-chat-box";
  box.innerHTML = `
    <div id="af-chat-head"><span>August Flow AI</span><button id="af-chat-close" style="background:none;border:none;color:#fff;cursor:pointer;font-size:16px;">✕</button></div>
    <div id="af-chat-msgs"><div class="af-msg af-bot">မင်္ဂလာပါ! August Flow App များနှင့် AI Automation အကြောင်း မေးမြန်းနိုင်ပါတယ်။</div></div>
    <form id="af-chat-form"><input id="af-chat-input" placeholder="မေးခွန်းရေးပါ..." required /><button id="af-chat-send" type="submit">ပို့</button></form>
  `;
  document.body.appendChild(box);

  const msgs = box.querySelector("#af-chat-msgs");
  const input = box.querySelector("#af-chat-input");

  btn.onclick = () => (box.style.display = box.style.display === "flex" ? "none" : "flex");
  box.querySelector("#af-chat-close").onclick = () => (box.style.display = "none");

  function addMsg(text, cls) {
    const div = document.createElement("div");
    div.className = "af-msg " + cls;
    div.textContent = text;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
    return div;
  }

  box.querySelector("#af-chat-form").onsubmit = async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    addMsg(text, "af-user");
    input.value = "";
    const loading = addMsg("...", "af-bot");

    try {
      const res = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text })
      });
      const data = await res.json();
      loading.textContent = data.reply || "ပြန်လည်ကြိုးစားပေးပါ။";
    } catch {
      loading.textContent = "ချိတ်ဆက်မှု မအောင်မြင်ပါ။";
    }
  };
})();
