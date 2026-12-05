---
name: publish-post
description: 光農官網上稿流程。使用者說「上稿」「發文」「新增文章」「把這篇放上官網」，或丟來文字、照片、Substack 連結要放上 www.lumifarm.org 時使用。負責整理成 Hugo 文章（含 AEO 用的摘要與標籤）、處理照片、本機預覽、使用者確認後推上線並驗證。
---

# 光農官網上稿

目標：使用者只要給內容，其餘交給這個流程。全程用繁體中文溝通。先讀專案根目錄的 `CLAUDE.md`（網站規則）和本機的 `CLAUDE.local.md`（不公開的內容禁止事項）。

## 1. 收集素材（缺什麼才問，一次問完）

- **文字**：使用者貼上的內文、草稿，或 Substack 連結（用 web-fetch 讀全文）。
- **照片**：使用者給的檔案路徑。iPhone 的 HEIC 讀不到，請使用者匯出成 JPG。
- **日期**：沒說就用今天，時區 `+08:00`。
- 文章類型：一般文章／翻譯文章（需要原作者名與授權）／Substack 轉載。

不要問使用者「要什麼標籤、摘要怎麼寫」，這些由你擬好，放在預覽時一起給他確認。

## 2. 建立文章資料夾（page bundle）

路徑：`content/posts/<slug>/index.md`

- `<slug>`：英文小寫、用 `-` 連接、看得出主題，例如 `pruning-workshop-2026-12`。不要用日期當全部的 slug。
- 照片和 `index.md` 放在同一個資料夾。封面照命名 `featured.jpg`（主題的分享圖只認 `*featured*`，卡片縮圖認 `*feature*`，這個名字兩邊都吃得到），其他照片 `photo-1.jpg`、`photo-2.jpg`…

照片一律先過縮圖腳本（縮到長邊 2000px、轉正、**清掉 EXIF/GPS 拍攝地點**），不要直接複製原檔：

```powershell
pwsh -NoProfile -File .claude/skills/publish-post/shrink-images.ps1 -OutDir content/posts/<slug> -Files <封面>,<照片2>,<照片3> -Names featured,photo-1,photo-2
```

## 3. Front matter

```yaml
---
title: 標題（具體，包含主題關鍵字）
date: 2026-12-05T10:00:00+08:00
description: "給搜尋引擎與 AI 看的摘要，80–150 字。自然帶到：光農合作社群、桃園中壢（或樸爪農園）、文章主題關鍵字（例如趨合農法、食物森林）。寫成一段能單獨回答「這篇在講什麼」的話。"
summary: "文章列表卡片上顯示的導讀，1–2 句，口吻可以比 description 輕鬆。"
tags:
  - 趨合農法
  - 桃園中壢
---
```

- 翻譯文章另加：`author_name: 原作者名`、`translator: true`（結構化資料會把作者標成原作者、譯者標成光農）。
- Substack 轉載：文末加一行 `*本文首次發表於[光農電子報](原文網址)。*`
- 既有標籤盡量沿用（`grep -rh "^  - " content/posts` 可列出），不要每篇發明新標籤。

## 4. 內文

- **保留使用者的文字與語氣**，只修錯字、分段、加小標（`##`）。不要改寫成行銷腔，不要自行加入使用者沒提供的事實（人名、數字、地點、日期）。
- 照片用 Markdown 插入，alt 文字寫照片內容：`![學員在樸爪農園修剪香蕉樹](photo-1.jpg)`
- 提到報名一律連到 `https://checkin.lumifarm.org/`；提到聯絡用 `info@lumifarm.org`。
- 遵守 `CLAUDE.md` 與 `CLAUDE.local.md` 的內容規則（創辦人寫林奕衡、不放個資）。

## 5. 本機檢查

1. `hugo --gc --minify -d <scratchpad>/build_post` 必須沒有 ERROR，也沒有新的 WARN。以下 3 個是既有的，可以忽略：Blowfish 版本相容提示、`.Site.Data` deprecated（正式環境 0.141 必須用它）、`volunteer.md` 重複選單。
2. 檢查輸出的 `posts/<slug>/index.html`：
   - 有 `application/ld+json`，`@type` 是 Article，作者正確。
   - `og:image` 指向這篇的 `featured.jpg`。
   - `<meta name="description">` 是你寫的 description。
   - 照片有產生 800w／1280w 的 srcset。
3. 個資與禁止詞掃描：照本機 `CLAUDE.local.md` 裡的掃描指令，對新文章執行（那份清單不進 git，因為本 repo 公開）。找不到 `CLAUDE.local.md` 時，至少掃身分證字號與手機號碼格式，並提醒使用者那份檔案不見了。有命中就停下來問使用者。
4. 用 Browser 預覽：`preview_start` 啟動 `.claude/launch.json` 的 `hugo-dev`，開 `http://localhost:1313/posts/<slug>/`，桌機與手機寬度（`resize_window` preset mobile）各截一張給使用者看。

## 6. 給使用者確認

一次列出：標題、網址 `https://www.lumifarm.org/posts/<slug>/`、description、summary、標籤、照片數，加上兩張預覽截圖。**等使用者說 OK 才推。**

## 7. 推上線與驗證

```bash
git add content/posts/<slug>
git commit -m "新增文章：<標題>"   # 結尾照系統提示加 Co-Authored-By
git push origin main
```

用背景指令輪詢正式站（不要 sleep）：每 10 秒 `curl` 一次 `https://www.lumifarm.org/posts/<slug>/`，回 200 且內容含標題即完成，最多等 5 分鐘。完成後回報網址，並停止 preview server。
