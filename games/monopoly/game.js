(() => {
  const audio = new window.MonoAudio();

  const boardEl = document.getElementById("board");
  const playersListEl = document.getElementById("players-list");
  const eventLogEl = document.getElementById("event-log");
  const roundPill = document.getElementById("round-pill");
  const turnPill = document.getElementById("turn-pill");
  const btnSpeed = document.getElementById("btn-speed");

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
    { type: "start", name: "起点 +2000", corner: true },
    { type: "prop", name: "南门老街", group: "#f43f5e", price: 1000, rent: 320 },
    { type: "prop", name: "青石巷", group: "#f43f5e", price: 1200, rent: 380 },
    { type: "chance", name: "❓ 机会" },
    { type: "prop", name: "城西广场", group: "#f43f5e", price: 1400, rent: 440 },
    { type: "tax", name: "💸 税务局", amount: 900 },
    { type: "jail", name: "🚔 探监/休整", corner: true },
    { type: "prop", name: "科创园", group: "#38bdf8", price: 1600, rent: 520 },
    { type: "prop", name: "软件大道", group: "#38bdf8", price: 1800, rent: 580 },
    { type: "fate", name: "🎁 命运" },
    { type: "prop", name: "云端大厦", group: "#38bdf8", price: 2000, rent: 650 },
    { type: "prop", name: "星海码头", group: "#38bdf8", price: 2200, rent: 720 },
    { type: "park", name: "🎡 免费公园", corner: true },
    { type: "prop", name: "银滩湾", group: "#22c55e", price: 2400, rent: 800 },
    { type: "prop", name: "椰风大道", group: "#22c55e", price: 2600, rent: 860 },
    { type: "chance", name: "❓ 机会" },
    { type: "prop", name: "观海别墅", group: "#22c55e", price: 2800, rent: 940 },
    { type: "tax", name: "💸 豪宅税", amount: 1200 },
    { type: "gotojail", name: "🚨 进局子", corner: true },
    { type: "prop", name: "金融街", group: "#eab308", price: 3200, rent: 1100 },
    { type: "prop", name: "国贸中心", group: "#eab308", price: 3600, rent: 1250 },
    { type: "fate", name: "🎁 命运" },
    { type: "prop", name: "天际塔", group: "#eab308", price: 4000, rent: 1450 },
    { type: "prop", name: "皇冠CBD", group: "#eab308", price: 4500, rent: 1700 },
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

  let die1El, die2El, rollBtn, hubMsgEl;

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, state.fastAI ? Math.max(80, ms * 0.42) : ms));
  }

  function addLog(msg) {
    const d = document.createElement("div");
    d.textContent = msg;
    eventLogEl.prepend(d);
  }

  function buildBoardDOM() {
    boardEl.innerHTML = "";
    state.tiles.forEach((t, idx) => {
      const [r, c] = PERIMETER_COORDS[idx];
      const div = document.createElement("div");
      div.className = `tile${t.corner ? " corner" : ""}${t.type !== "prop" && !t.corner ? " special" : ""}`;
      div.style.gridRow = String(r);
      div.style.gridColumn = String(c);
      div.dataset.idx = String(idx);

      div.innerHTML = `
        ${t.group ? `<div class="tile-bar" style="background:${t.group}"></div>` : ""}
        <div class="tile-name">${t.name}</div>
        ${t.price ? `<div class="tile-price">$${t.price}</div>` : ""}
        ${t.price ? `<div class="tile-houses" id="houses-${idx}"></div>` : ""}
        <div class="tile-owner" id="owner-${idx}"></div>
        <div class="tokens" id="tokens-${idx}"></div>
      `;
      boardEl.appendChild(div);
    });

    const hub = document.createElement("div");
    hub.className = "center-hub";
    hub.innerHTML = `
      <div class="hub-title">🎲 大富翁</div>
      <div class="dice-box">
        <div id="die-1" class="die">1</div>
        <div id="die-2" class="die">6</div>
      </div>
      <button id="btn-roll" class="roll-btn">摇骰子</button>
      <div id="hub-msg" class="hub-msg">准备开始</div>
    `;
    boardEl.appendChild(hub);

    die1El = document.getElementById("die-1");
    die2El = document.getElementById("die-2");
    rollBtn = document.getElementById("btn-roll");
    hubMsgEl = document.getElementById("hub-msg");
    rollBtn.addEventListener("click", () => {
      if (!state.busy && state.phase === "playing") takeTurn();
    });
  }

  function renderUI() {
    roundPill.textContent = `第 ${state.round} 回合`;
    const cur = state.players[state.turnIdx];
    if (cur) {
      turnPill.textContent = `${cur.name}${cur.isAI ? "(AI)" : ""} 回合`;
      turnPill.style.borderColor = cur.color;
    }

    // Tokens & ownership
    state.tiles.forEach((t, idx) => {
      const tk = document.getElementById(`tokens-${idx}`);
      if (tk) tk.innerHTML = "";
      const ownEl = document.getElementById(`owner-${idx}`);
      if (ownEl) {
        ownEl.style.background = t.owner !== null && t.owner !== undefined ? state.players[t.owner].color : "transparent";
      }
      const hEl = document.getElementById(`houses-${idx}`);
      if (hEl) {
        hEl.textContent = t.level > 0 ? (t.level === 3 ? "🏨" : "🏠".repeat(t.level)) : "";
      }
    });

    state.players.forEach((p) => {
      if (p.bankrupt) return;
      const tk = document.getElementById(`tokens-${p.pos}`);
      if (tk) {
        const el = document.createElement("div");
        el.className = "token";
        el.style.background = p.color;
        el.textContent = p.short;
        tk.appendChild(el);
      }
    });

    // Player cards
    playersListEl.innerHTML = "";
    state.players.forEach((p, idx) => {
      const propCount = state.tiles.filter((t) => t.owner === idx).length;
      const card = document.createElement("div");
      card.className = `p-card${idx === state.turnIdx ? " active" : ""}${p.bankrupt ? " bankrupt" : ""}`;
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
      await sleep(160);
    }
  }

  async function handleLanding(p) {
    const t = state.tiles[p.pos];
    hubMsgEl.textContent = `${p.name} 来到【${t.name}】`;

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
    addLog(`🎉 开局！每位玩家初始资金 $8000，祝你好运！`);
    renderUI();

    if (state.players[0].isAI) {
      setTimeout(takeTurn, 600);
    }
  }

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
