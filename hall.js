(() => {
  const grid = document.getElementById("game-grid");
  const countEl = document.getElementById("game-count");
  const filterBar = document.getElementById("filter-bar");
  const fsBtn = document.getElementById("btn-hall-fs");

  let allGames = [];
  let activeCategory = "全部";

  function getBestScore(key) {
    if (!key) return 0;
    try {
      return Number(localStorage.getItem(key) || 0);
    } catch (_) {
      return 0;
    }
  }

  function renderGames() {
    const list =
      activeCategory === "全部"
        ? allGames
        : allGames.filter((g) => g.category === activeCategory);

    grid.innerHTML = "";
    list.forEach((g) => {
      const best = getBestScore(g.bestKey);
      const card = document.createElement("a");
      card.className = "game-card";
      card.href = g.path;
      card.style.setProperty("--card-accent", g.accent || "#38bdf8");

      const tagsHtml = (g.tags || [])
        .map((t) => `<span class="tag">${t}</span>`)
        .join("");

      card.innerHTML = `
        <div class="card-top">
          <div class="card-icon">${g.emoji || "🎮"}</div>
          <span class="card-num">#${g.number}</span>
        </div>
        <div class="card-title-row">
          <h2 class="card-title">${g.title}</h2>
          <span class="card-cat">${g.category}</span>
        </div>
        <p class="card-desc">${g.desc}</p>
        <div class="card-tags">${tagsHtml}</div>
        <div class="card-footer">
          <span class="card-best">${best > 0 ? `🏆 最高分：${best}` : "✨ 尚未挑战"}</span>
          <span class="play-pill">立即开玩 →</span>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  filterBar.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-chip");
    if (!btn) return;
    activeCategory = btn.dataset.cat;
    filterBar.querySelectorAll(".filter-chip").forEach((c) => {
      c.classList.toggle("active", c === btn);
    });
    renderGames();
  });

  if (fsBtn) {
    fsBtn.addEventListener("click", async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
          fsBtn.textContent = "🗗 退出全屏";
        } else {
          await document.exitFullscreen();
          fsBtn.textContent = "⛶ 全屏";
        }
      } catch (_) {}
    });
    document.addEventListener("fullscreenchange", () => {
      fsBtn.textContent = document.fullscreenElement ? "🗗 退出全屏" : "⛶ 全屏";
    });
  }

  fetch("games.json?v=5")
    .then((r) => r.json())
    .then((data) => {
      allGames = Array.isArray(data) ? data : [];
      countEl.textContent = String(allGames.length);
      renderGames();
    })
    .catch(() => {
      grid.innerHTML = `<p style="color:#f87171;">游戏列表加载失败，请刷新重试。</p>`;
    });
})();
