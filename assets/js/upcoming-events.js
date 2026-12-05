// 近期活動：打開首頁時向報名系統（Firestore）抓最新的未來活動，取代建置時寫進頁面的版本。
// 卡片結構要跟 layouts/partials/upcoming-events.html 保持一致。抓取失敗就保留建置時的內容。
// 放在 assets/ 而不是 static/：由 Hugo 加上 fingerprint，改版後瀏覽器才不會用到舊快取。
(function () {
  const list = document.getElementById("upcoming-events-list");
  if (!list) return;

  const checkin = list.dataset.checkin || "https://checkin.lumifarm.org/";
  const url =
    "https://firestore.googleapis.com/v1/projects/lumifarm-event-checkin/databases/(default)/documents:runQuery";
  const weekday = ["日", "一", "二", "三", "四", "五", "六"];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function intField(fields, key) {
    const v = fields[key] && fields[key].integerValue;
    return v ? parseInt(v, 10) : 0;
  }

  function strField(fields, key) {
    return (fields[key] && fields[key].stringValue) || "";
  }

  function taipeiParts(iso) {
    const parts = {};
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Taipei",
      month: "numeric",
      day: "numeric",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .forEach((p) => (parts[p.type] = p.value));
    const dayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
    return {
      month: parts.month,
      day: parts.day,
      weekday: weekday[dayIndex],
      time: `${parts.hour}:${parts.minute}`,
    };
  }

  function eventCard(doc) {
    const f = doc.fields || {};
    const id = doc.name.split("/").pop();
    const when = taipeiParts(f.date.timestampValue);
    const price = intField(f, "price");
    const max = intField(f, "maxCap");
    const left = max - intField(f, "currentCount");
    const location = strField(f, "location");
    const summary = strField(f, "summary").replace(/\n/g, " ");

    const card = el("a", "event-item natural-card");
    card.href = `${checkin}#/event?id=${encodeURIComponent(id)}`;
    card.target = "_blank";
    card.rel = "noopener noreferrer";

    const date = el("div", "event-date");
    date.append(
      el("span", "event-month", `${when.month} 月`),
      el("span", "event-day", when.day),
      el("span", "event-weekday", `週${when.weekday}`)
    );

    const body = el("div", "event-body");
    body.append(el("h3", "event-title", strField(f, "title")));

    const meta = el("div", "event-meta");
    meta.append(el("span", "", `🕒 ${when.time}`));
    if (location) meta.append(el("span", "", `📍 ${location}`));
    meta.append(el("span", "", `💰 ${price > 0 ? `NT$${price}` : "免費"}`));
    meta.append(
      el("span", "", `🎟️ ${max > 0 ? (left > 0 ? `剩 ${left} 個名額` : "已額滿") : "名額不限"}`)
    );
    body.append(meta);

    if (summary) {
      const short = summary.length > 80 ? `${summary.slice(0, 80)}…` : summary;
      body.append(el("p", "event-summary", short));
    }
    body.append(el("span", "event-cta", "查看詳情並報名 →"));

    card.append(date, body);
    return card;
  }

  function emptyState() {
    const box = el("div", "events-empty natural-card");
    box.append(
      el("p", "events-empty-title", "目前沒有開放報名中的活動"),
      el("p", "", "新的工作坊與農務體驗會先公告在電子報和 Instagram，訂閱就不會錯過。")
    );
    const actions = el("div", "events-empty-actions");
    [
      ["訂閱光農電子報", "https://lumifarm.substack.com/"],
      ["追蹤 Instagram", "https://www.instagram.com/luminous.farmers.network"],
    ].forEach(([label, href]) => {
      const a = el("a", "", label);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      actions.append(a);
    });
    box.append(actions);
    return box;
  }

  const query = {
    structuredQuery: {
      from: [{ collectionId: "events" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "date" },
          op: "GREATER_THAN_OR_EQUAL",
          value: { timestampValue: new Date().toISOString() },
        },
      },
      orderBy: [{ field: { fieldPath: "date" }, direction: "ASCENDING" }],
      limit: 4,
    },
  };

  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(query),
  })
    .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
    .then((rows) => {
      const docs = rows.filter((r) => r.document).map((r) => r.document);
      list.replaceChildren(...(docs.length ? docs.map(eventCard) : [emptyState()]));
    })
    .catch(() => {});
})();
