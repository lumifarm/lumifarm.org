// 活動獨立頁與活動清單：官網只在活動資料變動時重新建置，所以「即將舉辦／已結束」要在瀏覽器判斷。
// 系統沒有結束時間，以開始後 6 小時當作結束。
(function () {
  const ended = (el) => Date.now() > Date.parse(el.dataset.eventStart) + 6 * 3600e3;

  document.querySelectorAll("[data-event-list]").forEach((list) => {
    const items = [...list.querySelectorAll("[data-event-start]")];
    items.forEach((el) => (el.hidden = ended(el)));
    const empty = list.querySelector("[data-empty]");
    if (empty) empty.hidden = items.some((el) => !el.hidden);
  });

  const page = document.querySelector(".lf-event");
  if (!page) return;
  const past = ended(page);
  page.querySelectorAll("[data-when]").forEach((el) => {
    el.hidden = (el.dataset.when === "past") !== past || el.hasAttribute("data-seats");
  });
  if (past) return;

  const seats = page.querySelector("[data-seats]");
  const url =
    "https://firestore.googleapis.com/v1/projects/lumifarm-event-checkin/databases/(default)/documents/events/" +
    encodeURIComponent(page.dataset.eventId) +
    "?mask.fieldPaths=maxCap&mask.fieldPaths=currentCount";
  fetch(url)
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then(({ fields = {} }) => {
      const n = (k) => parseInt((fields[k] && fields[k].integerValue) || "0", 10);
      const max = n("maxCap");
      const left = max - n("currentCount");
      seats.querySelector("dd").textContent = !max ? "名額不限" : left > 0 ? `剩 ${left} 個名額` : "已額滿";
      seats.hidden = false;
    })
    .catch(() => {}); // 讀不到就不顯示名額
})();
