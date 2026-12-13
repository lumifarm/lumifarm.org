// 光農小舖預購表單（layouts/shortcodes/preorder_form.html）。
//
// 送出時經光農的寄信中繼站（Cloudflare Worker，程式在 lumifarm-event-checkin 的 worker/mailer.js）
// 寄到 info@lumifarm.org：中繼站只接受從 www.lumifarm.org 送來、通過 Cloudflare Turnstile
// 防機器人驗證的預購，收件人和主旨開頭由中繼站寫死。訂單不存進任何資料庫。
(function () {
  const form = document.getElementById("preorder-form");
  if (!form) return;

  const MAILER_URL = "https://lumifarm-mailer.fancy-sea-a155.workers.dev/send";
  // Cloudflare 後台 Turnstile 小工具的「網站金鑰」，本來就是公開的（和報名系統、遊戲共用）
  const TURNSTILE_SITE_KEY = "0x4AAAAAAGhPPXta19kEXTtB";
  const TURNSTILE_ACTION = "preorder";
  const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__lumifarmPreorderTurnstile";
  const MAX_QTY = 50;

  const ERROR_REASONS = {
    bot_check_failed: "防機器人驗證沒有通過，請重新驗證後再送一次。",
    bad_reply_to: "Email 格式不正確，請再確認一次。",
    bad_kind: "寄信服務不接受這個網址送出的預購。",
    forbidden_origin: "寄信服務不接受這個網址送出的預購。",
    server_not_configured: "預購服務還沒設定好，請改寫信到 info@lumifarm.org。",
    send_failed: "寄信服務暫時無法寄出，請稍後再試，或寫信到 info@lumifarm.org。",
  };

  const $ = (id) => document.getElementById(id);
  const items = Array.from(form.querySelectorAll(".preorder-item"));
  const goodsEl = $("preorder-goods");
  const totalEl = $("preorder-total");
  const shippingFee = Number(form.dataset.shipping) || 0;
  const shippingMethod = form.dataset.method;
  const shippingNote = form.dataset.shippingNote;
  const statusEl = $("preorder-status");
  const submitBtn = $("preorder-submit");

  // ---------- 數量與預估金額
  function qtyOf(item) {
    const n = Math.floor(Number(item.querySelector("input").value));
    return Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_QTY) : 0;
  }

  function priceOf(item, qty) {
    const price = Number(item.dataset.price);
    const tierQty = Number(item.dataset.tierQty);
    const tierPrice = Number(item.dataset.tierPrice);
    // 買滿 tierQty 個，每個都算優惠價
    return qty * (tierQty > 0 && tierPrice > 0 && qty >= tierQty ? tierPrice : price);
  }

  function chosen() {
    return items
      .map((item) => ({ item, qty: qtyOf(item) }))
      .filter((x) => x.qty > 0)
      .map(({ item, qty }) => ({ name: item.dataset.name, qty, amount: priceOf(item, qty) }));
  }

  function updateTotal() {
    const goods = chosen().reduce((sum, x) => sum + x.amount, 0);
    goodsEl.textContent = String(goods);
    totalEl.textContent = String(goods ? goods + shippingFee : 0);
  }
  items.forEach((item) => item.querySelector("input").addEventListener("input", updateTotal));
  updateTotal();

  // ---------- 防機器人驗證：捲到表單附近才載入 Cloudflare 的程式
  let widgetId = null;
  let turnstileLoading = false;

  function loadTurnstile() {
    if (turnstileLoading) return;
    turnstileLoading = true;
    window.__lumifarmPreorderTurnstile = () => {
      widgetId = window.turnstile.render($("preorder-turnstile"), {
        sitekey: TURNSTILE_SITE_KEY,
        action: TURNSTILE_ACTION,
        language: "zh-tw",
        theme: "light",
      });
    };
    const s = document.createElement("script");
    s.src = SCRIPT_URL;
    s.async = true;
    s.onerror = () => {
      turnstileLoading = false;
      setStatus("防機器人驗證載入失敗，請重新整理頁面，或寫信到 info@lumifarm.org。", true);
    };
    document.head.appendChild(s);
  }

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        loadTurnstile();
      }
    }, { rootMargin: "400px" });
    io.observe(form);
  } else {
    loadTurnstile();
  }
  form.addEventListener("focusin", loadTurnstile, { once: true });

  function turnstileToken() {
    if (widgetId === null || !window.turnstile) return "";
    return window.turnstile.getResponse(widgetId) || "";
  }

  // ---------- 送出
  function setStatus(msg, isError) {
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", !!isError);
    statusEl.classList.toggle("is-ok", !isError && !!msg);
  }

  const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const list = chosen();
    const name = $("po-name").value.trim();
    const email = $("po-email").value.trim();
    const phone = $("po-phone").value.trim();
    const store = $("po-store").value.trim();
    const payment = $("po-payment").value;
    const note = $("po-note").value.trim();

    if (!list.length) return setStatus("請至少選一樣商品的數量。", true);
    if (!name) return setStatus("請填寫取件人姓名。", true);
    if (phone.replace(/\D/g, "").length < 9) return setStatus("請填寫取件人手機，到貨通知會用到。", true);
    if (!isEmail(email)) return setStatus("請填寫正確的 Email，我們會回信確認訂單。", true);
    if (!store) return setStatus("請填寫取貨的全家門市。", true);
    if (!payment) return setStatus("請選擇付款方式。", true);
    const token = turnstileToken();
    if (!token) return setStatus("請先完成下方的「驗證您是人類」。", true);

    const goods = list.reduce((sum, x) => sum + x.amount, 0);
    const total = goods + shippingFee;
    const lines = [
      "【預購品項】",
      ...list.map((x) => `${x.name} × ${x.qty}（${x.amount} 元）`),
      `商品小計：${goods} 元`,
      `運費：${shippingFee} 元（${shippingMethod}${shippingNote ? `，${shippingNote}` : ""}）`,
      `合計：${total} 元`,
      "",
      `取件人姓名：${name}`,
      `Email：${email}`,
      `取件人手機：${phone}`,
      `取貨門市：${store}（${shippingMethod}）`,
      `付款方式：${payment}`,
      `備註：${note || "（無）"}`,
      "",
      `送出時間：${new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })}`,
    ];

    submitBtn.disabled = true;
    setStatus("送出中…", false);
    let res;
    try {
      res = await fetch(MAILER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "preorder",
          subject: `${name}｜${list.length} 項・${total} 元`,
          reply_to: email,
          lines,
          turnstile_token: token,
        }),
      });
    } catch (err) {
      res = null;
    }
    submitBtn.disabled = false;
    if (window.turnstile && widgetId !== null) window.turnstile.reset(widgetId); // 驗證碼只能用一次

    if (res && res.ok) {
      form.reset();
      updateTotal();
      setStatus(`已收到你的預購（含運費共 ${total} 元）！我們會寄信到 ${email} 確認訂單和付款方式，收到款項後再安排製作與寄送。`, false);
      return;
    }
    let data = {};
    try {
      data = res ? await res.json() : {};
    } catch (err) {}
    setStatus(
      res
        ? ERROR_REASONS[data.error] || `送出失敗（${res.status}），請稍後再試，或寫信到 info@lumifarm.org。`
        : "連不到預購服務，請確認網路連線後再試。",
      true
    );
  });
})();
