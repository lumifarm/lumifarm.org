# 光農合作社群官網（www.lumifarm.org）

回覆一律使用**繁體中文**。

## 相關網站

| 網站 | 網址 | Repo / 技術 |
|---|---|---|
| 官網（本 repo） | https://www.lumifarm.org | `lumifarm/lumifarm.org`，Hugo + Blowfish 佈景主題（`themes/blowfish` 是 git submodule） |
| 活動報名系統 | https://checkin.lumifarm.org | `lumifarm/lumifarm-event-checkin`，純前端 + Firebase，Cloudflare Pages（專案 `lumifarm-event-checkin`）。**存有身分證字號，資安上刻意和官網分開，不要合併** |
| 食農新日常（遊戲） | https://game.lumifarm.org | `lumifarm/lumifarm-coop-game`，純前端，Cloudflare Pages（專案 `lumifarm-coop-game`）。不用登入、不碰報名系統的資料庫 |
| 電子報 | https://lumifarm.substack.com | Substack |

## 部署

- 推到 `main` 就會由 Cloudflare Pages（專案 `lumifarm-org`）自動建置上線，約 1 分鐘。使用者同意直接推 `main`。
- 正式環境是 **Hugo 0.141.0**（本機是較新的版本），所以：
  - 用 `site.Data`，不要用 `hugo.Data`；不要用 `try`。
  - 圖片處理用 `.Resize` 輸出 JPEG，不要轉 WebP。
- `public/` 已列入 `.gitignore`（Cloudflare 會自己建置），不要再 commit。本機建置請輸出到 scratchpad：`hugo --gc --minify -d <scratchpad>/build`。
- 驗證正式站要用背景指令輪詢，不要用 `sleep`。

## 上稿

使用者說「上稿」或丟來文章／照片時，照 `.claude/skills/publish-post/SKILL.md` 的流程做。
後台 `/admin`（Decap CMS）先保留，當作 Claude 額度用完時的備用上稿管道。

## 內容規則

- **本 repo 是公開的**。不公開的內容規則放在本機的 `CLAUDE.local.md`（不進 git），動內容前必讀。不要把那些規則抄進這個檔或 skill。
- 創辦人是林奕衡。
- 光農合作社群是「行動社群」，不要寫成「非營利組織」。成立於 2024 年 3 月，據點桃園市中壢區，實踐基地是樸爪農園。
- 不放任何個資（身分證字號、電話、住址等）。
- 組織與創辦人的事實集中在 `data/org.yaml`，結構化資料（JSON-LD）從這裡產生。事實有變動改這個檔，不要在模板裡寫死。

## AEO（讓 AI 找得到我們）相關檔案

- `layouts/partials/schema.html`：JSON-LD。首頁輸出 Organization + Person，`/about/` 輸出 AboutPage，有 `faq` front matter 的頁面輸出 FAQPage，`posts` 與 `events` 的內頁輸出 Article（圖片取 front matter 的 `image`，沒有就用內文第一張），其他頁面輸出 WebPage／CollectionPage；首頁以外都有 BreadcrumbList。Google 在 2026 年 5 月停用 FAQ 複合式搜尋結果，FAQPage 只留給其他搜尋引擎與 AI 參考。
- `content/faq.md`：常見問題，`faq` front matter 同時產生頁面和 FAQPage。
- `content/posts/2026-04-05-test.md`（什麼是趨合農法）：官網搜尋與 AI 流量的主力，網址不要改。開頭的定義、實踐段落與常見問題是光農自己寫的，中間譯自 Agenda Götsch 的 What is Syntropic Farming?（對方同意註明出處即可翻譯轉載，出處標示不可移除），不要改寫譯文；常見問題寫在內文，不要改用 `faq` front matter（會讓它不再是 Article）。
- `static/llms.txt`：給 AI 的網站摘要。新增重要頁面時記得更新。
- `static/_redirects`：舊網址的 301 轉址。文章改網址時寫在這裡，不要用 front matter 的 `aliases`（Hugo 的轉址頁帶 noindex，Search Console 會回報）。
- `static/robots.txt`：放行 AI 搜尋即時抓取的爬蟲，擋掉收集訓練資料的爬蟲。不要隨意改。
- `content/sitemap.md`：網站地圖頁，由 `layouts/shortcodes/site_map.html` 自動列出頁面。
- `content/privacy.md`：隱私權與個資保護，官網、報名系統與遊戲共用（報名系統的資料維護、孩童報名、聯絡我們，以及遊戲的意見回饋都連到這頁）。報名系統改變個資的蒐集或使用方式時要一起更新，並修改頁面上的「最後更新」日期。
- `content/footprints.md`（光農足跡）：里程碑手動維護，活動紀錄由 `layouts/shortcodes/event_list.html` 從 `content/events` 自動列出。依內容規則不寫營收金額。
- 農場從開墾到現在的照片在 `data/farm_journey.yaml`，由 `layouts/shortcodes/farm_journey.html` 產生：光農足跡放全部，首頁（中英文）只放 `home: true` 的四張。
- `content/get-involved.md`（參與光農）：所有參與方式的總入口，入口在頁尾與網站地圖。
- **活動獨立頁**（`/events/<日期-代碼>/`）：`.github/workflows/sync-events.yml` 每小時執行 `scripts/sync-events.mjs`，把報名系統的公開活動資訊存進 `data/checkin_events.json`，有變動才提交到 `main`。**不要手動改這個檔**，要改活動內容請到報名系統改。`content/events/_content.gotmpl` 從它產生頁面，版面在 `layouts/events/checkin.html`，JSON-LD 是 Event。
  - 辦過的活動從報名系統刪除後仍保留；還沒辦就刪除的視為取消，一起移除。網址（`slug`）第一次同步時決定，之後不變。
  - 標題或摘要含樹木溝通相關字詞的歸在 `tree-talk` 系列：不顯示費用、只放摘要，不出現在活動月曆與光農足跡，只列在 `/tree-talk/`。
  - 名額與「已結束」由 `assets/js/event-state.js` 在瀏覽器判斷。
- `content/farm-visit.md`（桃園中壢農場體驗，`/farm-visit/`）：給在地搜尋的入口頁。地點只寫到中壢區，不寫團體價格。
- `content/partner.md`（合作與邀約，`/partner/`）：給學校、社區、企業團體與媒體的頁面，首頁分流卡片與參與光農都連到這裡。不寫價格。
- `content/game.md`（食農新日常遊戲介紹，`/game/`）：主選單「學習資源 → 遊玩遊戲」連到這頁，再連到 game.lumifarm.org。遊戲關卡或功能有變動時一起更新，`faq` front matter 會產生 FAQPage。插圖放在 `static/images/game/`（從遊戲 repo 複製）。
- `content/tree-talk.md`（樹木溝通，`/tree-talk/`）：**獨立的課程系列，和光農主軸（趨合農法、食農教育、合作經濟）分開呈現**，不要放進參與光農、常見問題、光農足跡的里程碑或光農的計畫書；首頁的「近期活動」可以出現樹木溝通場次（由報名系統自動帶入）。入口只有首頁導覽按鈕、頁尾、網站地圖和 `llms.txt`。日程、地點在 `data/tree_talk.yaml`，由 `layouts/shortcodes/tree_schedule.html` 產生總覽圖與日程表；費用先不公開，場地談定才寫名稱。辦完新場次就更新「辦過的活動」。定位為自然體驗，不寫療效；回饋只放統計數字；不放有人臉的照片。帶領者稱「引導師」，不稱「老師」。
- `content/shop.md`（光農小舖，`/shop/`）：樸爪農園手作的預購與市集擺攤紀錄，在主選單「一起參與」。品項（`channel: frozen` 是網路預購、`stall` 是擺攤限定，不能混在同一張表單）、價格、過敏原、運費（只有全家冷凍店到店）、付款選項、下一次擺攤（`upcoming`）、參加過的市集都在 `data/shop.yaml`，改這個檔就好；頁面與 JSON-LD（Product + Offer、擺攤 Event）都從這裡產生。照片放在 `static/images/shop/`，**不放有人臉的照片**。
  - 預購表單（`layouts/shortcodes/preorder_form.html` + `assets/js/preorder.js`）經報名系統 repo 的寄信中繼站（`worker/mailer.js`，kind `preorder`，要通過 Turnstile）寄到信箱，不存資料庫。改表單欄位時記得同步更新 `content/privacy.md`。

## 英文版（/en/）

- 中文是預設語言，網址不變。英文版有 6 頁：首頁、關於我們、參與光農、食農新日常、常見問題、支持我們，檔名是同名加 `.en.md`。**改這 6 頁的中文時，英文要一起改**。其他頁面只有中文，英文頁連過去時註明 in Chinese。
- 右上角的中英文切換（`layouts/partials/header/components/lang-switch.html`）：有英文版的頁面切到同一頁，沒有的切到英文首頁。
- 介面文字在 `i18n/zh-TW.yaml` 與 `i18n/en.yaml`；近期活動卡片的文字在 `assets/js/upcoming-events.js` 另有一份，要一致。
- 資料：`data/highlights_en.yaml` 對應 `highlights.yaml`，`data/org.yaml` 的 `en` 區塊給英文版 JSON-LD 用。英文選單與頁尾在 `hugo.toml` 的 `languages.en`。
- 固定譯名：光農合作社群 Luminous Farmers' Network（不是 Farmer's）、樸爪農園 Puzhua Farm、林奕衡 Lin Yi-Heng、行動社群 food-and-farming community（不寫 non-profit）、趨合農法 syntropic farming、社區食聯網 community food network、食農新日常 A New Everyday of Food & Farming。沒有官方英文名的單位，英文後面附中文原名。

## 樣式

- 自然色系變數（`--color-soil`、`--color-leaf` 等）與 `.natural-card` 定義在 `assets/css/custom.css`。
- Tailwind 的 `.prose` 會自己設定文字顏色，要改文字色得直接選到 `.prose`。
- 圖片不想被點擊放大時加 `nozoom` class。
- 首頁由滿版色塊分段：每段包在 `.lf-band`（米白），變化有 `--leaf` 深綠、`--sun` 暖黃、`--paper` 淺木色，相鄰兩段不要同色。首屏農場照上只放地點標籤，不疊文字。首頁用的活動照放 `static/images/home/`，寬 800px 以內的 JPEG。
- 首頁的光農電子報在建置時抓 Substack RSS（`layouts/shortcodes/substack_latest.html`），瀏覽器端再用 `assets/js/newsletter.js` 經 `functions/api/newsletter.js` 更新一次（Substack 不允許瀏覽器跨站讀取）。兩邊的卡片 HTML 要一致。
- 首頁首屏下方是**分流卡片**（`#paths`）：依「第一次認識、參加活動、學農法、學校社區企業、買手作、支持」六種訪客分路，每張一到三個連結。首頁只放精華，本季作物、完整回饋與創辦人介紹在「關於我們」。首屏的「下一場活動」（`layouts/shortcodes/next_event.html`）和近期活動共用 `layouts/partials/upcoming-data.html`。
- 手機底部固定的「活動報名」按鈕在 `layouts/partials/extend-footer.html`，往下滑才出現；有預購表單的頁面不顯示。首頁的小舖用精簡卡片（`shop_products brief`），電子報只放標題與訂閱按鈕。
- 首頁的成果數字、參加者回饋、本季作物、合作夥伴與媒體報導都在 `data/highlights.yaml`。
- 首頁的近期活動在建置時從報名系統的 Firestore 抓取（`layouts/partials/upcoming-events.html`），瀏覽器端再用 `assets/js/upcoming-events.js` 更新一次。

- 頁尾最下方的「光農網站列」（官網・活動報名・食農新日常遊戲・光農電子報・隱私權與個資保護・聯絡我們）在 `layouts/partials/extend-footer.html`。報名系統（`index.html`）和遊戲（`shared/suite.js`）各有一份相同的，改連結時三邊一起改。官網自己的頁面放在 `hugo.toml` 的 `menu.footer`，不要和網站列重複。

- 導覽列分三組下拉選單（認識光農、一起參與、學習資源；樹木溝通不放導覽列），項目在 `hugo.toml` 的 `menu.main`，版面覆寫在 `layouts/partials/header/components/`。字體大小切換（標準／大／特大）改 `html` 的字級，所以新樣式的文字一律用 `rem`，不要用 `px`。行為都在 `assets/js/site-prefs.js`。

## 流量統計

- Cloudflare Web Analytics（不用 Cookie），後台網站選「lumifarm.org」，用「主機」篩選三個網站。官網與遊戲由 Cloudflare 對整個網域自動加入；報名系統用 `Cache-Control: no-transform` 擋掉自動加入，改由自己的 `js/analytics.js` 只在公開頁面載入。不使用 Google Analytics。

## 資安

- `static/_headers`：Cloudflare Pages 回應標頭（HSTS、防嵌入等）。同一個標頭不要在兩條規則重複設定，Cloudflare 會用逗號合併成無效值。
- `functions/api/auth.js`、`callback.js`：後台 GitHub 登入。權杖只能傳給 `https://www.lumifarm.org`，並且要驗證 state，不要放寬。
- `static/admin/index.html`：Decap CMS 固定版本並加 SRI。升級時版本號和 integrity 要一起更新。

## Commit

- 訊息用中文寫一行重點，例如「新增文章：冬季修剪工作坊紀錄」。
