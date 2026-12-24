// 光農電子報：打開首頁時向 /api/newsletter 拿最新文章，取代建置時寫進頁面的版本，
// 這樣在 Substack 發文後不必等官網重新部署。抓取失敗就保留原本的內容。
// 卡片結構要跟 layouts/shortcodes/substack_latest.html 保持一致。
(function () {
  const list = document.getElementById("newsletter-list");
  if (!list) return;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const isEn = document.documentElement.lang === "en";

  function dateText(iso) {
    if (isEn) {
      const d = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Taipei", year: "numeric", month: "short", day: "numeric" });
      return `📅 ${d.format(new Date(iso))}`;
    }
    const p = {};
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Taipei",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date(iso))
      .forEach((x) => (p[x.type] = x.value));
    return `📅 ${p.year} 年 ${p.month} 月 ${p.day} 日`;
  }

  function card(post) {
    const a = el("a", "lf-news-card natural-card");
    a.href = post.link;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    if (post.image) {
      const img = el("img", "nozoom");
      img.alt = "";
      img.decoding = "async";
      img.src = post.image.replace("f_auto,", "w_800,c_limit,f_auto,");
      a.append(img);
    }
    const body = el("div", "lf-news-body");
    body.append(el("div", "lf-news-date", dateText(post.date)), el("h3", "", post.title));
    const d = post.description || "";
    if (d) body.append(el("p", "", d.length > 80 ? `${d.slice(0, 80)}…` : d));
    a.append(body);
    return a;
  }

  fetch("/api/newsletter")
    .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
    .then(({ posts }) => {
      const now = [...list.querySelectorAll("a.lf-news-card")].map((a) => a.href).join();
      // 已經是最新的就不重畫，避免圖片閃一下
      if (posts.length && posts.map((p) => p.link).join() !== now) list.replaceChildren(...posts.map(card));
    })
    .catch(() => {});
})();
