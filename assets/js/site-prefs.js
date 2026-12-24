// 全站共用：導覽列下拉選單、手機選單、字體大小切換。
(() => {
  const root = document.documentElement;

  // ---- 字體大小：md（標準）、lg、xl，存在訪客自己的瀏覽器 ----
  const sizeButtons = document.querySelectorAll(".lf-font-size button");
  const showSize = () => {
    const cur = root.dataset.fontSize || "md";
    sizeButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fontSize === cur)));
  };
  sizeButtons.forEach((b) =>
    b.addEventListener("click", () => {
      const size = b.dataset.fontSize;
      if (size === "md") delete root.dataset.fontSize;
      else root.dataset.fontSize = size;
      try {
        localStorage.setItem("lf-font-size", size);
      } catch (e) {
        // 瀏覽器不允許儲存時，這一頁仍然有效
      }
      showSize();
    })
  );
  showSize();

  // ---- 桌機下拉選單 ----
  const groups = [...document.querySelectorAll(".lf-nav-group")];
  const setOpen = (group, open) => {
    group.classList.toggle("is-open", open);
    group.querySelector(".lf-nav-title").setAttribute("aria-expanded", String(open));
  };
  const closeAll = (except) => groups.forEach((g) => g !== except && setOpen(g, false));
  groups.forEach((group) => {
    const title = group.querySelector(".lf-nav-title");
    title.addEventListener("click", () => {
      closeAll(group);
      setOpen(group, !group.classList.contains("is-open"));
    });
    group.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") closeAll(group);
    });
    group.addEventListener("focusout", (e) => {
      if (!group.contains(e.relatedTarget)) setOpen(group, false);
    });
    group.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      setOpen(group, false);
      title.focus();
    });
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".lf-nav-group") || e.target.closest(".lf-nav-panel a")) closeAll();
  });

  // ---- 手機選單：鍵盤可操作；點了同一頁的連結（例如創辦人段落）要自動關起來 ----
  const toggle = document.getElementById("mobile-menu-toggle");
  if (toggle) {
    document.querySelectorAll('label[for="mobile-menu-toggle"]').forEach((label) =>
      label.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        toggle.checked = !toggle.checked;
      })
    );
    document.querySelectorAll(".lf-mnav a").forEach((a) => a.addEventListener("click", () => (toggle.checked = false)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") toggle.checked = false;
    });
  }

  // ---- 手機底部的固定報名按鈕：第一個畫面已經有報名按鈕，往下滑才出現 ----
  const bar = document.querySelector(".lf-cta-bar");
  if (bar) {
    const update = () => bar.classList.toggle("is-shown", window.scrollY > window.innerHeight * 0.7);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }
})();
