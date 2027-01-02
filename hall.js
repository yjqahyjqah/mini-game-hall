(() => {
  const grid = document.getElementById("game-grid");
  const countEl = document.getElementById("game-count");
  const filterBar = document.getElementById("filter-bar");
  const fsBtn = document.getElementById("btn-hall-fs");

  const playerIdLabel = document.getElementById("player-id-label");
  const historyCountEl = document.getElementById("history-count");
  const btnPlayerId = document.getElementById("btn-player-id");
  const btnHistory = document.getElementById("btn-history");

  const playerModal = document.getElementById("player-modal");
  const inputPlayerId = document.getElementById("input-player-id");
  const btnSaveId = document.getElementById("btn-save-id");
  const btnCloseId = document.getElementById("btn-close-id");

  const historyModal = document.getElementById("history-modal");
  const historyFilter = document.getElementById("history-filter");
  const historyList = document.getElementById("history-list");
  const btnCloseHistory = document.getElementById("btn-close-history");
  const btnClearHistory = document.getElementById("btn-clear-history");

  const Scores = window.GameHallScores;
  let allGames = [];
  let activeCategory = "全部";

  function syncPlayerHeader() {
    if (!Scores) return;
    playerIdLabel.textContent = Scores.getPlayerId();
    historyCountEl.textContent = String(Scores.getHistory().length);
  }
  syncPlayerHeader();

  function getBestScore(game) {
    const fromHist = Scores ? Scores.getBestForGame(game.id) : 0;
    let fromKey = 0;
    if (game.bestKey) {
      try {
        fromKey = Number(localStorage.getItem(game.bestKey) || 0);
      } catch (_) {}
    }
    return Math.max(fromHist, fromKey);
  }

  function renderGames() {
    const list =
      activeCategory === "全部"
        ? allGames
        : allGames.filter((g) => g.category === activeCategory);

    grid.innerHTML = "";
    list.forEach((g) => {
      const best = getBestScore(g);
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

  function renderHistoryList() {
    if (!Scores) return;
    const filterId = historyFilter.value;
    const rows = Scores.getHistory(filterId);
    historyCountEl.textContent = String(Scores.getHistory().length);

    if (rows.length === 0) {
      historyList.innerHTML = `<div class="hist-empty">暂无得分记录，快去玩一局游戏吧！</div>`;
      return;
    }

    historyList.innerHTML = rows
      .map(
        (r) => `
        <div class="hist-row">
          <div class="hist-left">
            <span class="hist-title">${r.gameTitle} · <span style="color:#7dd3fc;">${r.playerId}</span></span>
            <span class="hist-meta">${r.time}${r.detail ? ` · ${r.detail}` : ""}</span>
          </div>
          <div class="hist-score">${r.score} 分</div>
        </div>
      `
      )
      .join("");
  }

  // Filter chips
  filterBar.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-chip");
    if (!btn) return;
    activeCategory = btn.dataset.cat;
    filterBar.querySelectorAll(".filter-chip").forEach((c) => {
      c.classList.toggle("active", c === btn);
    });
    renderGames();
  });

  // Player ID modal
  btnPlayerId.addEventListener("click", () => {
    inputPlayerId.value = Scores ? Scores.getPlayerId() : "";
    playerModal.classList.remove("hidden");
    setTimeout(() => inputPlayerId.focus(), 50);
  });
  btnSaveId.addEventListener("click", () => {
    if (Scores) Scores.setPlayerId(inputPlayerId.value);
    syncPlayerHeader();
    playerModal.classList.add("hidden");
  });
  btnCloseId.addEventListener("click", () => playerModal.classList.add("hidden"));

  // History modal
  btnHistory.addEventListener("click", () => {
    renderHistoryList();
    historyModal.classList.remove("hidden");
  });
  btnCloseHistory.addEventListener("click", () => historyModal.classList.add("hidden"));
  historyFilter.addEventListener("change", renderHistoryList);
  btnClearHistory.addEventListener("click", () => {
    if (confirm("确定要清空所有本地得分历史记录吗？")) {
      Scores.clearHistory();
      renderHistoryList();
      renderGames();
    }
  });

  // Fullscreen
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

  fetch(`games.json?t=${Date.now()}`, { cache: "no-store" })
    .then((r) => r.json())
    .then((data) => {
      allGames = Array.isArray(data) ? data : [];
      countEl.textContent = String(allGames.length);
      historyFilter.innerHTML =
        `<option value="">全部游戏</option>` +
        allGames.map((g) => `<option value="${g.id}">${g.emoji} ${g.title}</option>`).join("");
      renderGames();
    })
    .catch(() => {
      grid.innerHTML = `<p style="color:#f87171;">游戏列表加载失败，请刷新重试。</p>`;
    });
})();
