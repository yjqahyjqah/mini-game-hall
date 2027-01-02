(() => {
  const audio = new window.MonoAudio();

  const viewportEl = document.getElementById("map-viewport");
  const cameraEl = document.getElementById("map-camera");
  const boardEl = document.getElementById("board");
  const minimapEl = document.getElementById("minimap");
  const minimapGridEl = document.getElementById("minimap-grid");
  const minimapViewEl = document.getElementById("minimap-view");

  const playersListEl = document.getElementById("players-list");
  const eventLogEl = document.getElementById("event-log");
  const roundPill = document.getElementById("round-pill");
  const turnPill = document.getElementById("turn-pill");
  const btnSpeed = document.getElementById("btn-speed");

  const btnCamFollow = document.getElementById("btn-cam-follow");
  const btnCamOverview = document.getElementById("btn-cam-overview");
  const btnZoomIn = document.getElementById("btn-zoom-in");
  const btnZoomOut = document.getElementById("btn-zoom-out");

  const die1El = document.getElementById("die-1");
  const die2El = document.getElementById("die-2");
  const rollBtn = document.getElementById("btn-roll");
  const hubMsgEl = document.getElementById("hub-msg");

  const menuOverlay = document.getElementById("menu-overlay");
  const actionOverlay = document.getElementById("action-overlay");
  const overOverlay = document.getElementById("over-overlay");
  const actBadge = document.getElementById("act-badge");
  const actTitle = document.getElementById("act-title");
  const actDesc = document.getElementById("act-desc");
  const btnActYes = document.getElementById("btn-act-yes");
  const btnActNo = document.getElementById("btn-act-no");
  const overTitle = document.getElementById("over-title");
  const overSub = document.getElementById("over-sub");

  // 24 perimeter tiles mapped clockwise on a 7x7 grid (row 1..7, col 1..7)
  const PERIMETER_COORDS = [
    [7, 7], [7, 6], [7, 5], [7, 4], [7, 3], [7, 2], [7, 1],
    [6, 1], [5, 1], [4, 1], [3, 1], [2, 1], [1, 1],
    [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7],
    [2, 7], [3, 7], [4, 7], [5, 7], [6, 7],
  ];

  const TILES_DEF = [
    { type: "start", icon: "🏁", name: "起点", sub: "经过 +$2000", corner: true },
    { type: "prop", icon: "🏮", name: "南门老街", group: "#f43f5e", price: 1000, rent: 320 },
    { type: "prop", icon: "🏘️", name: "青石巷", group: "#f43f5e", price: 1200, rent: 380 },
    { type: "chance", icon: "❓", name: "机会卡", sub: "随机事件" },
    { type: "prop", icon: "🏛️", name: "城西广场", group: "#f43f5e", price: 1400, rent: 440 },
    { type: "tax", icon: "💸", name: "税务局", sub: "缴税 $900", amount: 900 },
    { type: "jail", icon: "🚔", name: "探监/休整", sub: "路过安全", corner: true },
    { type: "prop", icon: "💻", name: "科创园", group: "#38bdf8", price: 1600, rent: 520 },
    { type: "prop", icon: "🏢", name: "软件大道", group: "#38bdf8", price: 1800, rent: 580 },
    { type: "fate", icon: "🎁", name: "命运卡", sub: "随机事件" },
    { type: "prop", icon: "☁️", name: "云端大厦", group: "#38bdf8", price: 2000, rent: 650 },
    { type: "prop", icon: "⚓", name: "星海码头", group: "#38bdf8", price: 2200, rent: 720 },
    { type: "park", icon: "🎡", name: "免费公园", sub: "悠闲休息", corner: true },
    { type: "prop", icon: "🏖️", name: "银滩湾", group: "#22c55e", price: 2400, rent: 800 },
    { type: "prop", icon: "🌴", name: "椰风大道", group: "#22c55e", price: 2600, rent: 860 },
    { type: "chance", icon: "❓", name: "机会卡", sub: "随机事件" },
    { type: "prop", icon: "🏡", name: "观海别墅", group: "#22c55e", price: 2800, rent: 940 },
    { type: "tax", icon: "💎", name: "豪宅税", sub: "缴税 $1200", amount: 1200 },
    { type: "gotojail", icon: "🚨", name: "进局子", sub: "暂停 1 回合", corner: true },
    { type: "prop", icon: "🏦", name: "金融街", group: "#eab308", price: 3200, rent: 1100 },
    { type: "prop", icon: "🏙️", name: "国贸中心", group: "#eab308", price: 3600, rent: 1250 },
    { type: "fate", icon: "🎁", name: "命运卡", sub: "随机事件" },
    { type: "prop", icon: "🗼", name: "天际塔", group: "#eab308", price: 4000, rent: 1450 },
    { type: "prop", icon: "👑", name: "皇冠CBD", group: "#eab308", price: 4500, rent: 1700 },
  ];

  const PLAYER_META = [
    { name: "玩家1", short: "红", color: "#ef4444" },
    { name: "玩家2", short: "蓝", color: "#3b82f6" },
    { name: "玩家3", short: "绿", color: "#22c55e" },
    { name: "玩家4", short: "黄", color: "#f59e0b" },
  ];

  const CARDS = [
    { text: "中得城市彩票，奖金 +$1500！", cash: 1500 },
    { text: "投资股票大涨，分红 +$1200！", cash: 1200 },
    { text: "收到好友红包 +$800！", cash: 800 },
    { text: "超速违章罚款 -$700。", cash: -700 },
    { text: "房屋修缮支出 -$900。", cash: -900 },
    { text: "幸运顺风车，直达起点并领工资！", moveTo: 0 },
    { text: "路遇大堵车，暂停 1 回合。", skip: 1 },
  ];

  const state = {
    phase: "menu",
    round: 1,
    turnIdx: 0,
    fastAI: false,
    busy: false,
    players: [],
    tiles: [],
    pendingResolve: null,
  };

  // Scrollable Camera State
  const cam = {
    x: 0,
    y: 0,
    scale: 1,
    autoFollow: true,
    overview: false,
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  };

  function getBoardSize() {
    return {
      w: boardEl.offsetWidth || 1280,
      h: boardEl.offsetHeight || 1280,
    };
  }

  function clampCamera(x, y, scale) {
    const vw = viewportEl.clientWidth || 600;
    const vh = viewportEl.clientHeight || 500;
    const { w, h } = getBoardSize();
    const sw = w * scale;
    const sh = h * scale;
    const padX = 90;
    const padTop = 70;
    const padBot = 120;

    let nx = x;
    let ny = y;
    if (sw <= vw) {
      nx = (vw - sw) / 2;
    } else {
      nx = Math.min(padX, Math.max(vw - sw - padX, x));
    }
    if (sh <= vh) {
      ny = (vh - sh) / 2;
    } else {
      ny = Math.min(padTop, Math.max(vh - sh - padBot, y));
    }
    return { x: nx, y: ny };
  }

  function applyCamera(instant = false) {
    cameraEl.classList.toggle("instant", instant);
    const clamped = clampCamera(cam.x, cam.y, cam.scale);
    cam.x = clamped.x;
    cam.y = clamped.y;
    cameraEl.style.transform = `translate3d(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px, 0) scale(${cam.scale.toFixed(3)})`;
    updateMinimapViewport();
    btnCamFollow.classList.toggle("active", cam.autoFollow && !cam.overview);
    btnCamOverview.classList.toggle("active", cam.overview);
  }

  function focusTile(tileIdx, instant = false) {
    const tileEl = boardEl.querySelector(`.tile[data-idx="${tileIdx}"]`);
    if (!tileEl) return;
    const vw = viewportEl.clientWidth || 600;
    const vh = viewportEl.clientHeight || 500;
    const cx = tileEl.offsetLeft + tileEl.offsetWidth / 2;
    const cy = tileEl.offsetTop + tileEl.offsetHeight / 2;
    cam.overview = false;
    if (cam.scale < 0.72) cam.scale = 1;
    // Offset slightly upward so the bottom floating dice dock never blocks the focused tile
    cam.x = vw * 0.5 - cx * cam.scale;
    cam.y = vh * 0.44 - cy * cam.scale;
    applyCamera(instant);
  }

  function setOverviewMode() {
    const vw = viewportEl.clientWidth || 600;
    const vh = viewportEl.clientHeight || 500;
    const { w, h } = getBoardSize();
    const fit = Math.min((vw - 32) / w, (vh - 110) / h, 0.95);
    cam.overview = true;
    cam.autoFollow = false;
    cam.scale = Math.max(0.28, fit);
    cam.x = (vw - w * cam.scale) / 2;
    cam.y = (vh - 76 - h * cam.scale) / 2;
    applyCamera(false);
  }

  function zoomBy(delta) {
    const vw = viewportEl.clientWidth || 600;
    const vh = viewportEl.clientHeight || 500;
    const prevScale = cam.scale;
    const nextScale = Math.max(0.35, Math.min(1.45, prevScale + delta));
    if (Math.abs(nextScale - prevScale) < 0.001) return;
    // Keep viewport center fixed while zooming
    const worldCX = (vw / 2 - cam.x) / prevScale;
    const worldCY = (vh / 2 - cam.y) / prevScale;
    cam.scale = nextScale;
    cam.overview = false;
    cam.x = vw / 2 - worldCX * nextScale;
    cam.y = vh / 2 - worldCY * nextScale;
    applyCamera(false);
  }

  function updateMinimapViewport() {
    const vw = viewportEl.clientWidth || 600;
    const vh = viewportEl.clientHeight || 500;
    const { w, h } = getBoardSize();
    const mw = minimapEl.clientWidth - 10;
    const mh = minimapEl.clientHeight - 10;
    if (mw <= 0 || mh <= 0 || w <= 0 || h <= 0) return;

    const leftRatio = Math.max(0, Math.min(1, -cam.x / (w * cam.scale)));
    const topRatio = Math.max(0, Math.min(1, -cam.y / (h * cam.scale)));
    const widthRatio = Math.min(1, vw / (w * cam.scale));
    const heightRatio = Math.min(1, vh / (h * cam.scale));

    minimapViewEl.style.left = `${5 + leftRatio * mw}px`;
    minimapViewEl.style.top = `${5 + topRatio * mh}px`;
    minimapViewEl.style.width = `${Math.max(12, Math.min(mw - leftRatio * mw, widthRatio * mw))}px`;
    minimapViewEl.style.height = `${Math.max(12, Math.min(mh - topRatio * mh, heightRatio * mh))}px`;
  }

  // Pointer drag panning on scrollable map
  viewportEl.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".dice-dock, .cam-controls, .minimap")) return;
    cam.dragging = true;
    cam.autoFollow = false;
    cam.overview = false;
    cam.startX = e.clientX;
    cam.startY = e.clientY;
    cam.origX = cam.x;
    cam.origY = cam.y;
    viewportEl.classList.add("dragging");
    viewportEl.setPointerCapture(e.pointerId);
    btnCamFollow.classList.remove("active");
    btnCamOverview.classList.remove("active");
  });

  viewportEl.addEventListener("pointermove", (e) => {
    if (!cam.dragging) return;
    cam.x = cam.origX + (e.clientX - cam.startX);
    cam.y = cam.origY + (e.clientY - cam.startY);
    applyCamera(true);
  });

  const endDrag = () => {
    if (!cam.dragging) return;
    cam.dragging = false;
    viewportEl.classList.remove("dragging");
  };
  viewportEl.addEventListener("pointerup", endDrag);
  viewportEl.addEventListener("pointercancel", endDrag);

  // Mouse wheel zoom
  viewportEl.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 0.14 : -0.14);
  }, { passive: false });

  // Mini-map click to jump camera
  minimapEl.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    const rect = minimapEl.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const { w, h } = getBoardSize();
    const vw = viewportEl.clientWidth || 600;
    const vh = viewportEl.clientHeight || 500;
    cam.autoFollow = false;
    cam.overview = false;
    if (cam.scale < 0.72) cam.scale = 1;
    cam.x = vw / 2 - rx * w * cam.scale;
    cam.y = vh / 2 - ry * h * cam.scale;
    applyCamera(false);
  });

  btnCamFollow.addEventListener("click", () => {
    cam.autoFollow = true;
    cam.overview = false;
    cam.scale = 1;
    const cur = state.players[state.turnIdx];
    focusTile(cur ? cur.pos : 0, false);
  });
  btnCamOverview.addEventListener("click", setOverviewMode);
  btnZoomIn.addEventListener("click", () => zoomBy(0.18));
  btnZoomOut.addEventListener("click", () => zoomBy(-0.18));

  window.addEventListener("resize", () => {
    if (cam.overview) setOverviewMode();
    else if (cam.autoFollow && state.players[state.turnIdx]) {
      focusTile(state.players[state.turnIdx].pos, true);
    } else {
      applyCamera(true);
    }
  });

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, state.fastAI ? Math.max(85, ms * 0.45) : ms));
  }

  function addLog(msg) {
    const d = document.createElement("div");
    d.textContent = msg;
    eventLogEl.prepend(d);
  }

  function buildBoardDOM() {
    boardEl.innerHTML = "";
    minimapGridEl.innerHTML = "";

    state.tiles.forEach((t, idx) => {
      const [r, c] = PERIMETER_COORDS[idx];
      const div = document.createElement("div");
      div.className = `tile${t.corner ? " corner" : ""}${t.type !== "prop" && !t.corner ? " special" : ""}`;
      div.style.gridRow = String(r);
      div.style.gridColumn = String(c);
      div.dataset.idx = String(idx);

      div.innerHTML = `
        ${t.group ? `<div class="tile-bar" style="background:${t.group}"></div>` : ""}
        <div class="tile-owner-tag" id="owner-tag-${idx}"></div>
        <div class="tile-icon">${t.icon}</div>
        <div class="tile-name">${t.name}</div>
        <div class="tile-meta">
          ${t.price ? `<div class="tile-price">售价 $${t.price}</div>` : `<div class="tile-rent">${t.sub || ""}</div>`}
          ${t.rent ? `<div class="tile-rent" id="rent-${idx}">过路费 $${t.rent}</div>` : ""}
          ${t.price ? `<div class="tile-houses" id="houses-${idx}"></div>` : ""}
        </div>
        <div class="tile-owner" id="owner-${idx}"></div>
        <div class="tokens" id="tokens-${idx}"></div>
      `;
      boardEl.appendChild(div);

      // Minimap cell
      const mm = document.createElement("div");
      mm.className = `mm-cell${t.corner ? " corner" : ""}`;
      mm.style.gridRow = String(r);
      mm.style.gridColumn = String(c);
      mm.id = `mm-cell-${idx}`;
      minimapGridEl.appendChild(mm);
    });

    // Decorative central city park inside 7x7 board
    const park = document.createElement("div");
    park.className = "center-park";
    park.innerHTML = `
      <div class="park-emblem">🏙️</div>
      <div class="park-title">大富翁都市</div>
      <div class="park-sub">24格环城卷轴大地图 · 按住拖拽可自由巡视全城地产</div>
    `;
    boardEl.appendChild(park);
  }

  function renderUI() {
    roundPill.textContent = `第 ${state.round} 回合`;
    const cur = state.players[state.turnIdx];
    if (cur) {
      turnPill.textContent = `${cur.name}${cur.isAI ? "(AI)" : ""} 回合`;
      turnPill.style.borderColor = cur.color;
    }

    // Highlight current player's tile
    boardEl.querySelectorAll(".tile.active-tile").forEach((el) => el.classList.remove("active-tile"));
    if (cur && !cur.bankrupt) {
      const activeTile = boardEl.querySelector(`.tile[data-idx="${cur.pos}"]`);
      if (activeTile) activeTile.classList.add("active-tile");
    }

    // Tokens, ownership, houses, dynamic rent, minimap
    state.tiles.forEach((t, idx) => {
      const tk = document.getElementById(`tokens-${idx}`);
      if (tk) tk.innerHTML = "";

      const ownEl = document.getElementById(`owner-${idx}`);
      const ownTag = document.getElementById(`owner-tag-${idx}`);
      const mmCell = document.getElementById(`mm-cell-${idx}`);
      if (mmCell) mmCell.innerHTML = "";

      const hasOwner = t.owner !== null && t.owner !== undefined;
      if (ownEl) {
        ownEl.style.background = hasOwner ? state.players[t.owner].color : "transparent";
      }
      if (ownTag) {
        if (hasOwner) {
          ownTag.textContent = `${state.players[t.owner].short}方`;
          ownTag.style.background = state.players[t.owner].color;
          ownTag.classList.add("show");
        } else {
          ownTag.classList.remove("show");
        }
      }
      if (mmCell && !t.corner) {
        mmCell.style.background = hasOwner ? state.players[t.owner].color : "rgba(148, 163, 184, 0.35)";
      }

      const hEl = document.getElementById(`houses-${idx}`);
      if (hEl) {
        hEl.textContent = t.level > 0 ? (t.level === 3 ? "🏨" : "🏠".repeat(t.level)) : "";
      }

      const rentEl = document.getElementById(`rent-${idx}`);
      if (rentEl && t.rent) {
        const curRent = Math.round(t.rent * (1 + t.level * 0.9));
        rentEl.textContent = `过路费 $${curRent}`;
      }
    });

    state.players.forEach((p, idx) => {
      if (p.bankrupt) return;
      const tk = document.getElementById(`tokens-${p.pos}`);
      if (tk) {
        const el = document.createElement("div");
        el.className = `token${idx === state.turnIdx ? " current-turn" : ""}`;
        el.style.background = p.color;
        el.textContent = p.short;
        tk.appendChild(el);
      }
      const mmCell = document.getElementById(`mm-cell-${p.pos}`);
      if (mmCell) {
        const dot = document.createElement("div");
        dot.className = "mm-dot";
        dot.style.background = p.color;
        mmCell.appendChild(dot);
      }
    });

    // Player cards (clicking a player card focuses camera on that player)
    playersListEl.innerHTML = "";
    state.players.forEach((p, idx) => {
      const propCount = state.tiles.filter((t) => t.owner === idx).length;
      const card = document.createElement("div");
      card.className = `p-card${idx === state.turnIdx ? " active" : ""}${p.bankrupt ? " bankrupt" : ""}`;
      card.title = `点击定位到 ${p.name}`;
      card.innerHTML = `
        <div class="p-info">
          <span class="seat-dot" style="background:${p.color}">${p.short}</span>
          <div>
            <strong>${p.name} ${p.isAI ? "🤖" : "👤"}</strong>
            <div style="font-size:10px;color:#94a3b8;">地产 ${propCount} 块${p.skip > 0 ? " · 休整中" : ""}</div>
          </div>
        </div>
        <div class="p-money">$${p.cash}</div>
      `;
      card.addEventListener("click", () => {
        if (!p.bankrupt) {
          cam.scale = 1;
          focusTile(p.pos, false);
        }
      });
      playersListEl.appendChild(card);
    });

    if (rollBtn) {
      rollBtn.disabled = state.busy || !cur || cur.isAI || state.phase !== "playing";
    }
  }

  function promptHuman(badge, title, desc, yesText) {
    return new Promise((resolve) => {
      actBadge.textContent = badge;
      actTitle.textContent = title;
      actDesc.textContent = desc;
      btnActYes.textContent = yesText;
      actionOverlay.classList.remove("hidden");
      state.pendingResolve = (ans) => {
        actionOverlay.classList.add("hidden");
        state.pendingResolve = null;
        resolve(ans);
      };
    });
  }
  btnActYes.addEventListener("click", () => state.pendingResolve && state.pendingResolve(true));
  btnActNo.addEventListener("click", () => state.pendingResolve && state.pendingResolve(false));

  function checkBankrupt(p) {
    if (p.cash >= 0) return false;
    p.bankrupt = true;
    state.tiles.forEach((t) => {
      if (t.owner === p.idx) {
        t.owner = null;
        t.level = 0;
      }
    });
    addLog(`💥 ${p.name} 资金耗尽宣布破产，名下地产全部充公！`);
    const alive = state.players.filter((pl) => !pl.bankrupt);
    if (alive.length <= 1) {
      state.phase = "gameover";
      const winner = alive[0] || p;
      audio.playWin();
      window.GameHallScores?.record({
        gameId: "monopoly",
        gameTitle: "🎲 经典大富翁",
        score: winner.cash,
        detail: `${winner.name} 获胜 · 共 ${state.round} 回合`,
      });
      overTitle.textContent = `🏆 ${winner.name} 成为超级大富翁！`;
      overSub.textContent = `最终现金 $${winner.cash} · 共历经 ${state.round} 回合`;
      overOverlay.classList.remove("hidden");
      return true;
    }
    return false;
  }

  async function movePlayerSteps(p, steps) {
    for (let i = 0; i < steps; i++) {
      p.pos = (p.pos + 1) % state.tiles.length;
      if (p.pos === 0) {
        p.cash += 2000;
        audio.playCash();
        addLog(`💰 ${p.name} 经过起点，领取工资 +$2000！`);
      } else {
        audio.playStep();
      }
      renderUI();
      if (cam.autoFollow && !cam.overview) focusTile(p.pos, false);
      await sleep(210);
    }
  }

  async function handleLanding(p) {
    const t = state.tiles[p.pos];
    hubMsgEl.textContent = `${p.name} 来到【${t.name}】`;
    if (cam.autoFollow && !cam.overview) focusTile(p.pos, false);

    if (t.type === "prop") {
      if (t.owner === null) {
        if (p.cash >= t.price) {
          let buy = false;
          if (p.isAI) {
            buy = p.cash - t.price >= 600 || Math.random() < 0.72;
            await sleep(360);
          } else {
            buy = await promptHuman("购买地产", `购买「${t.name}」？`, `售价 $${t.price} · 基础过路费 $${t.rent}`, `购买 (-$${t.price})`);
          }
          if (buy) {
            p.cash -= t.price;
            t.owner = p.idx;
            audio.playCash();
            addLog(`🏠 ${p.name} 花费 $${t.price} 买下【${t.name}】！`);
          }
        }
      } else if (t.owner === p.idx) {
        const upgCost = Math.round(t.price * 0.6);
        if (t.level < 3 && p.cash >= upgCost) {
          let upg = false;
          if (p.isAI) {
            upg = p.cash - upgCost >= 1000;
            await sleep(320);
          } else {
            upg = await promptHuman("升级建筑", `升级「${t.name}」？`, `当前 Lv.${t.level} → Lv.${t.level + 1}，升级费 $${upgCost}`, `盖楼 (-$${upgCost})`);
          }
          if (upg) {
            p.cash -= upgCost;
            t.level += 1;
            audio.playCash();
            addLog(`🏗️ ${p.name} 将【${t.name}】升级至 ${t.level === 3 ? "豪华酒店" : `Lv.${t.level} 别墅`}！`);
          }
        }
      } else {
        const owner = state.players[t.owner];
        if (owner && !owner.bankrupt) {
          const sameGroup = state.tiles.filter((x) => x.group === t.group);
          const monopoly = sameGroup.every((x) => x.owner === t.owner);
          const rent = Math.round(t.rent * (1 + t.level * 0.9) * (monopoly ? 1.5 : 1));
          p.cash -= rent;
          owner.cash += rent;
          audio.playPay();
          addLog(`💸 ${p.name} 踩中 ${owner.name} 的【${t.name}】，支付过路费 $${rent}！`);
        }
      }
    } else if (t.type === "tax") {
      p.cash -= t.amount;
      audio.playPay();
      addLog(`💸 ${p.name} 经过【${t.name}】，缴纳税金 $${t.amount}。`);
    } else if (t.type === "gotojail") {
      p.pos = 6;
      p.skip = 1;
      audio.playPay();
      addLog(`🚨 ${p.name} 被送入探监区，下回合暂停一次！`);
      if (cam.autoFollow && !cam.overview) focusTile(p.pos, false);
    } else if (t.type === "chance" || t.type === "fate") {
      const card = CARDS[Math.floor(Math.random() * CARDS.length)];
      addLog(`🎴 ${p.name} 抽卡：${card.text}`);
      hubMsgEl.textContent = card.text;
      if (card.cash) {
        p.cash += card.cash;
        card.cash > 0 ? audio.playCash() : audio.playPay();
      } else if (card.moveTo !== undefined) {
        p.pos = card.moveTo;
        p.cash += 2000;
        audio.playCash();
        if (cam.autoFollow && !cam.overview) focusTile(p.pos, false);
      } else if (card.skip) {
        p.skip += card.skip;
      }
    }

    renderUI();
    return checkBankrupt(p);
  }

  async function takeTurn() {
    if (state.phase !== "playing" || state.busy) return;
    state.busy = true;
    const p = state.players[state.turnIdx];
    cam.autoFollow = true;
    cam.overview = false;
    focusTile(p.pos, false);
    renderUI();

    if (p.skip > 0) {
      p.skip -= 1;
      addLog(`⏸️ ${p.name} 本回合休整跳过。`);
      hubMsgEl.textContent = `${p.name} 休整中...`;
      await sleep(550);
    } else {
      audio.playDice();
      die1El.classList.add("rolling");
      die2El.classList.add("rolling");
      for (let i = 0; i < 6; i++) {
        die1El.textContent = String(1 + Math.floor(Math.random() * 6));
        die2El.textContent = String(1 + Math.floor(Math.random() * 6));
        await sleep(65);
      }
      die1El.classList.remove("rolling");
      die2El.classList.remove("rolling");

      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      die1El.textContent = String(d1);
      die2El.textContent = String(d2);
      const total = d1 + d2;
      hubMsgEl.textContent = `${p.name} 掷出 ${d1} + ${d2} = ${total} 点！`;
      await sleep(260);
      await movePlayerSteps(p, total);
      const ended = await handleLanding(p);
      if (ended) {
        state.busy = false;
        return;
      }
    }

    // Advance turn
    let next = state.turnIdx;
    for (let k = 0; k < state.players.length; k++) {
      next = (next + 1) % state.players.length;
      if (next === 0) state.round += 1;
      if (!state.players[next].bankrupt) break;
    }
    state.turnIdx = next;
    state.busy = false;
    renderUI();

    const nextPlayer = state.players[state.turnIdx];
    if (cam.autoFollow && !cam.overview && nextPlayer) {
      focusTile(nextPlayer.pos, false);
    }
    if (state.phase === "playing" && nextPlayer && nextPlayer.isAI) {
      await sleep(520);
      takeTurn();
    }
  }

  function startNewGame() {
    audio.ensure();
    const seats = [];
    document.querySelectorAll(".seat-row").forEach((row) => {
      const idx = Number(row.dataset.seat);
      const val = row.querySelector(".seat-select").value;
      if (val !== "off") {
        seats.push({
          idx: seats.length,
          name: PLAYER_META[idx].name,
          short: PLAYER_META[idx].short,
          color: PLAYER_META[idx].color,
          isAI: val === "ai",
          cash: 8000,
          pos: 0,
          skip: 0,
          bankrupt: false,
        });
      }
    });
    if (seats.length < 2) {
      seats.push({ idx: 1, name: "玩家2", short: "蓝", color: "#3b82f6", isAI: true, cash: 8000, pos: 0, skip: 0, bankrupt: false });
    }

    state.players = seats;
    state.tiles = TILES_DEF.map((t) => ({ ...t, owner: null, level: 0 }));
    state.round = 1;
    state.turnIdx = 0;
    state.phase = "playing";
    state.busy = false;

    eventLogEl.innerHTML = "";
    menuOverlay.classList.add("hidden");
    overOverlay.classList.add("hidden");
    buildBoardDOM();
    addLog(`🎉 开局！每位玩家初始资金 $8000，拖拽地图可巡视全城！`);
    renderUI();

    cam.scale = 1;
    cam.autoFollow = true;
    cam.overview = false;
    requestAnimationFrame(() => focusTile(0, true));

    if (state.players[0].isAI) {
      setTimeout(takeTurn, 650);
    }
  }

  rollBtn.addEventListener("click", () => {
    if (!state.busy && state.phase === "playing") takeTurn();
  });
  document.getElementById("btn-start").addEventListener("click", startNewGame);
  document.getElementById("btn-replay").addEventListener("click", () => {
    overOverlay.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
  });
  document.getElementById("btn-menu").addEventListener("click", () => {
    state.phase = "menu";
    menuOverlay.classList.remove("hidden");
  });
  btnSpeed.addEventListener("click", () => {
    state.fastAI = !state.fastAI;
    btnSpeed.textContent = state.fastAI ? "AI: 极速" : "AI: 正常";
  });
  document.getElementById("btn-mute").addEventListener("click", (e) => {
    const m = audio.toggleMute();
    e.currentTarget.textContent = m ? "🔇" : "🔊";
  });
  document.getElementById("btn-fs").addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch (_) {}
  });
})();
