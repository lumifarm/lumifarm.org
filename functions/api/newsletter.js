// 首頁「光農電子報」用：讀 Substack 的 RSS，回傳最新幾篇的標題、日期、摘要與圖片。
// Substack 不允許瀏覽器跨網站直接讀 RSS，所以由這支在伺服器端代讀。
// 只讀公開資料，來源網址寫死、不接受任何參數，不會被拿去代抓別的網站。
const FEED = "https://lumifarm.substack.com/feed";
const COUNT = 3;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole;
    const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });
}

function field(item, tag) {
  const m = item.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))</${tag}>`));
  return m ? decode(m[1] ?? m[2] ?? "").trim() : "";
}

export function parseFeed(xml, count = COUNT) {
  const posts = [];
  const items = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while (posts.length < count && (m = items.exec(xml))) {
    // 內文很長而且可能含有相同標籤，先切掉再取欄位
    const item = m[1].replace(/<content:encoded>[\s\S]*$/, "");
    const image = decode((item.match(/<enclosure[^>]*\burl="([^"]*)"/) || [])[1] || "");
    const date = new Date(field(item, "pubDate"));
    const post = {
      title: field(item, "title"),
      link: field(item, "link"),
      description: field(item, "description"),
      date: Number.isNaN(date.getTime()) ? "" : date.toISOString(),
      image: image.startsWith("https://substackcdn.com/") ? image : "",
    };
    if (post.title && post.date && post.link.startsWith("https://lumifarm.substack.com/")) posts.push(post);
  }
  return posts;
}

function json(body, status, cache) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function onRequestGet() {
  try {
    const res = await fetch(FEED, {
      headers: { Accept: "application/rss+xml, application/xml" },
      // Cloudflare 端保留 10 分鐘，訪客再多也不會一直去敲 Substack；失敗的回應不保留
      cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 600, "300-599": 0 } },
    });
    if (!res.ok) return json({ error: "feed", status: res.status }, 502, "no-store");
    const posts = parseFeed(await res.text());
    if (!posts.length) return json({ error: "empty" }, 502, "no-store");
    return json({ posts }, 200, "public, max-age=300");
  } catch {
    return json({ error: "fetch" }, 502, "no-store");
  }
}
