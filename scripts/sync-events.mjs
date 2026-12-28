// 把報名系統（Firestore）的公開活動資訊存成 data/checkin_events.json，給官網產生活動獨立頁。
// 由 .github/workflows/sync-events.yml 每小時執行；也可以手動跑：node scripts/sync-events.mjs
// 規則：
//   - 只存下面列出的公開欄位，不碰會員、報名票券。名額不存檔（由瀏覽器即時讀取）。
//   - 活動從報名系統刪除後，已經辦過的留著存檔；還沒辦就刪除的視為取消，一起移除。
//   - 抓取失敗或回傳空清單時不寫檔，避免把存檔清掉。
import { readFile, writeFile } from "node:fs/promises";

const API = "https://firestore.googleapis.com/v1/projects/lumifarm-event-checkin/databases/(default)/documents/events";
const FILE = new URL("../data/checkin_events.json", import.meta.url);
// 樹木溝通是獨立系列，和農法活動分開呈現，官網也不顯示它的費用
const TREE = /樹木溝通|樹靈傳承|樹之歌|觸碰花草|靈魂種在土地|家絡/;

const str = (v) => (v?.stringValue ?? "").replace(/\r\n?/g, "\n").trim();
const num = (v) => Number(v?.integerValue ?? v?.doubleValue ?? 0) || 0;

// 說明文字裡若誤放電話、會議連結或 Email，不帶到官網（光農自己的信箱除外）
export function clean(text) {
  return text
    .replace(/https?:\/\/(?:meet\.google\.com|[\w.-]*zoom\.us|teams\.microsoft\.com)\/\S*/gi, "（連結請見報名通知）")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (m) => (/@lumifarm\.org$/i.test(m) ? m : "（請見報名系統）"))
    .replace(/(?<!\d)(?:\+?886[-\s]?|0)9\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/g, "（請見報名系統）")
    .replace(/(?<!\d)\(?0[2-8]\)?[-\s]?\d{3,4}[-\s]?\d{4}(?!\d)/g, "（請見報名系統）");
}

export function toRecord(doc) {
  const f = doc.fields ?? {};
  const title = clean(str(f.title));
  const summary = clean(str(f.summary));
  const tree = TREE.test(title + summary);
  const record = {
    id: doc.name.split("/").pop(),
    title,
    date: f.date?.timestampValue ?? "",
    location: clean(str(f.location)),
    summary,
    // 樹木溝通只放摘要，完整說明留在報名系統
    description: tree ? "" : clean(str(f.description)),
    series: tree ? "tree-talk" : "",
  };
  if (!tree) record.price = num(f.price);
  return record;
}

export function merge(saved, fetchedRaw, now = new Date()) {
  const old = new Map(saved.map((e) => [e.id, e]));
  // slug 第一次看到活動時決定，之後改期也不變，網址才不會失效；updated 只在內容有變動時更新
  const fetched = fetchedRaw.map((e) => {
    const prev = old.get(e.id);
    const taipei = new Date(Date.parse(e.date) + 8 * 3600e3).toISOString().slice(0, 10);
    const next = { slug: prev?.slug ?? `${taipei}-${e.id.slice(0, 6).toLowerCase()}`, ...e };
    const same = prev && JSON.stringify({ ...prev, updated: 0 }) === JSON.stringify({ ...next, updated: 0 });
    return { ...next, updated: same ? prev.updated : now.toISOString().slice(0, 19) + "Z" };
  });
  const ids = new Set(fetched.map((e) => e.id));
  const archived = saved.filter((e) => !ids.has(e.id) && new Date(e.date) < now);
  return [...archived, ...fetched].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

async function fetchAll() {
  const docs = [];
  let token = "";
  do {
    const res = await fetch(`${API}?pageSize=100${token && `&pageToken=${encodeURIComponent(token)}`}`);
    if (!res.ok) throw new Error(`讀取報名系統失敗：HTTP ${res.status}`);
    const body = await res.json();
    docs.push(...(body.documents ?? []));
    token = body.nextPageToken ?? "";
  } while (token);
  return docs.map(toRecord).filter((e) => /^[\w-]+$/.test(e.id) && e.title && !Number.isNaN(Date.parse(e.date)));
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const saved = JSON.parse(await readFile(FILE, "utf8").catch(() => "[]"));
  const fetched = await fetchAll();
  if (!fetched.length) {
    console.log("報名系統沒有回傳活動，保留原本的存檔。");
  } else {
    const next = JSON.stringify(merge(saved, fetched), null, 2) + "\n";
    if (next === JSON.stringify(saved, null, 2) + "\n") console.log("沒有變動。");
    else {
      await writeFile(FILE, next);
      console.log(`已更新，共 ${JSON.parse(next).length} 場。`);
    }
  }
}
