(() => {
  const audio = new window.BjAudio();

  const roundPill = document.getElementById("round-pill");
  const statusBanner = document.getElementById("status-banner");
  const dealerPtsEl = document.getElementById("dealer-pts");
  const dealerCardsEl = document.getElementById("dealer-cards");
  const seatsGridEl = document.getElementById("seats-grid");

  const betControls = document.getElementById("bet-controls");
  const playControls = document.getElementById("play-controls");
  const nextControls = document.getElementById("next-controls");
  const betWhoEl = document.getElementById("bet-who");
  const playWhoEl = document.getElementById("play-who");
  const btnHit = document.getElementById("btn-hit");
  const btnStand = document.getElementById("btn-stand");
  const btnDouble = document.getElementById("btn-double");
  const menuOverlay = document.getElementById("menu-overlay");

  const SUITS = [
    { sym: "♠", red: false },
    { sym: "♥", red: true },
    { sym: "♦", red: true },
    { sym: "♣", red: false },
  ];
  const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

  const state = {
    phase: "menu", // menu | betting | playing | dealer | settled
    round: 1,
    deck: [],
    dealer: { cards: [], hideHole: true },
    players: [],
    activeIdx: 0,
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function buildShoe() {
    const shoe = [];
    for (let d = 0; d < 6; d++) {
      for (const s of SUITS) {
        for (const r of RANKS) {
          shoe.push({ rank: r, suit: s.sym, red: s.red });
        }
      }
    }
    for (let i = shoe.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
    }
    state.deck = shoe;
  }

  function drawCard() {
    if (state.deck.length < 30) buildShoe();
    audio.playCard();
    return state.deck.pop();
  }

  function handValue(cards) {
    let total = 0;
    let aces = 0;
    for (const c of cards) {
      if (c.rank === "A") {
        aces++;
        total += 11;
      } else if (["K", "Q", "J"].includes(c.rank)) {
        total += 10;
      } else {
        total += Number(c.rank);
      }
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    return total;
  }

  function cardHTML(c, hidden = false) {
    if (hidden) return `<div class="card back"></div>`;
    return `
      <div class="card${c.red ? " red" : ""}">
        <div class="card-top">${c.rank}</div>
        <div class="card-mid">${c.suit}</div>
        <div class="card-bot">${c.rank}${c.suit}</div>
      </div>
    `;
  }

  function render() {
    roundPill.textContent = `第 ${state.round} 局`;

    // Dealer
    const visibleDealer = state.dealer.hideHole ? state.dealer.cards.slice(0, 1) : state.dealer.cards;
    dealerPtsEl.textContent =
      state.dealer.cards.length === 0
        ? "0 点"
        : `${handValue(visibleDealer)} 点${state.dealer.hideHole ? " + ?" : ""}`;
    dealerCardsEl.innerHTML = state.dealer.cards
      .map((c, idx) => cardHTML(c, state.dealer.hideHole && idx === 1))
      .join("");

    // Seats
    seatsGridEl.innerHTML = "";
    state.players.forEach((p, idx) => {
      const val = handValue(p.cards);
      const isAct = (state.phase === "betting" || state.phase === "playing") && idx === state.activeIdx;
      const div = document.createElement("div");
      div.className = `seat-card${isAct ? " active" : ""}`;
      div.innerHTML = `
        <div class="seat-top">
          <strong>${p.name} ${p.isAI ? "🤖" : "👤"}</strong>
          <span class="seat-chips">💰 $${p.chips}</span>
        </div>
        <div class="seat-bet">下注：$${p.bet} · <strong>${p.cards.length ? val + " 点" : "-"}</strong></div>
        <div class="cards-row">${p.cards.map((c) => cardHTML(c, false)).join("")}</div>
        <div class="seat-result ${p.resClass || ""}">${p.resText || ""}</div>
      `;
      seatsGridEl.appendChild(div);
    });

    // Controls
    betControls.classList.add("hidden");
    playControls.classList.add("hidden");
    nextControls.classList.add("hidden");

    const cur = state.players[state.activeIdx];
    if (state.phase === "betting" && cur && !cur.isAI) {
      betControls.classList.remove("hidden");
      betWhoEl.textContent = `${cur.name} 请下注 (余额 $${cur.chips})：`;
    } else if (state.phase === "playing" && cur && !cur.isAI) {
      playControls.classList.remove("hidden");
      playWhoEl.textContent = `${cur.name} 操作 (${handValue(cur.cards)}点)：`;
      btnDouble.disabled = cur.cards.length !== 2 || cur.chips < cur.bet;
    } else if (state.phase === "settled") {
      nextControls.classList.remove("hidden");
    }
  }

  async function startRound() {
    state.phase = "betting";
    state.dealer = { cards: [], hideHole: true };
    state.players.forEach((p) => {
      if (p.chips < 25) {
        p.chips += 500;
        p.resText = "🎁 领取救济筹码 +$500";
        p.resClass = "push";
      } else {
        p.resText = "";
        p.resClass = "";
      }
      p.cards = [];
      p.bet = 0;
      p.done = false;
    });
    state.activeIdx = 0;
    statusBanner.textContent = "下注阶段";
    render();
    await processBettingTurn();
  }

  async function processBettingTurn() {
    while (state.activeIdx < state.players.length) {
      const p = state.players[state.activeIdx];
      render();
      if (p.isAI) {
        await sleep(320);
        const choices = [25, 50, 100].filter((v) => v <= p.chips);
        const amt = choices.length ? choices[Math.floor(Math.random() * choices.length)] : p.chips;
        placeBet(amt);
        return;
      } else {
        return; // Wait for human click
      }
    }
    await dealInitialCards();
  }

  function placeBet(amount) {
    const p = state.players[state.activeIdx];
    if (!p || state.phase !== "betting") return;
    const actual = Math.max(1, Math.min(amount, p.chips));
    p.chips -= actual;
    p.bet = actual;
    audio.playChip();
    state.activeIdx += 1;
    render();
    if (state.activeIdx >= state.players.length) {
      dealInitialCards();
    } else {
      processBettingTurn();
    }
  }

  async function dealInitialCards() {
    state.phase = "playing";
    statusBanner.textContent = "发牌中...";
    for (let r = 0; r < 2; r++) {
      for (const p of state.players) {
        p.cards.push(drawCard());
        render();
        await sleep(140);
      }
      state.dealer.cards.push(drawCard());
      render();
      await sleep(140);
    }

    // Check immediate Blackjacks
    for (const p of state.players) {
      if (handValue(p.cards) === 21) {
        p.done = true;
        p.resText = "✨ Blackjack 21点!";
        p.resClass = "win";
      }
    }

    state.activeIdx = 0;
    advancePlayTurn();
  }

  async function advancePlayTurn() {
    while (state.activeIdx < state.players.length && state.players[state.activeIdx].done) {
      state.activeIdx += 1;
    }
    if (state.activeIdx >= state.players.length) {
      await runDealerAndSettle();
      return;
    }
    const p = state.players[state.activeIdx];
    statusBanner.textContent = `轮到 ${p.name} 行动`;
    render();

    if (p.isAI) {
      await sleep(480);
      const val = handValue(p.cards);
      const dealerUp = handValue(state.dealer.cards.slice(0, 1));
      if (p.cards.length === 2 && val >= 10 && val <= 11 && p.chips >= p.bet && Math.random() < 0.6) {
        await playerDouble();
      } else if (val < 17 && !(val >= 13 && dealerUp <= 6 && Math.random() < 0.5)) {
        await playerHit();
      } else {
        playerStand();
      }
    }
  }

  async function playerHit() {
    const p = state.players[state.activeIdx];
    if (!p || state.phase !== "playing") return;
    p.cards.push(drawCard());
    const val = handValue(p.cards);
    if (val > 21) {
      p.done = true;
      p.resText = `💥 爆牌 (${val}点)`;
      p.resClass = "lose";
      audio.playBust();
      render();
      await sleep(300);
      state.activeIdx += 1;
      advancePlayTurn();
    } else if (val === 21) {
      p.done = true;
      render();
      await sleep(240);
      state.activeIdx += 1;
      advancePlayTurn();
    } else {
      render();
      if (p.isAI) advancePlayTurn();
    }
  }

  function playerStand() {
    const p = state.players[state.activeIdx];
    if (!p || state.phase !== "playing") return;
    p.done = true;
    state.activeIdx += 1;
    advancePlayTurn();
  }

  async function playerDouble() {
    const p = state.players[state.activeIdx];
    if (!p || state.phase !== "playing" || p.cards.length !== 2 || p.chips < p.bet) return;
    p.chips -= p.bet;
    p.bet *= 2;
    audio.playChip();
    p.cards.push(drawCard());
    const val = handValue(p.cards);
    p.done = true;
    if (val > 21) {
      p.resText = `💥 双倍爆牌 (${val}点)`;
      p.resClass = "lose";
      audio.playBust();
    }
    render();
    await sleep(350);
    state.activeIdx += 1;
    advancePlayTurn();
  }

  async function runDealerAndSettle() {
    state.phase = "dealer";
    state.dealer.hideHole = false;
    statusBanner.textContent = "庄家亮牌中...";
    render();
    await sleep(500);

    const anyAlive = state.players.some((p) => handValue(p.cards) <= 21);
    while (anyAlive && handValue(state.dealer.cards) < 17) {
      state.dealer.cards.push(drawCard());
      render();
      await sleep(450);
    }

    const dVal = handValue(state.dealer.cards);
    const dBJ = state.dealer.cards.length === 2 && dVal === 21;
    let anyWin = false;

    for (const p of state.players) {
      const pVal = handValue(p.cards);
      const pBJ = p.cards.length === 2 && pVal === 21;
      if (pVal > 21) {
        p.resText = `💥 爆牌 -$${p.bet}`;
        p.resClass = "lose";
      } else if (pBJ && !dBJ) {
        const win = Math.round(p.bet * 2.5);
        p.chips += win;
        p.resText = `👑 黑杰克 +$${Math.round(p.bet * 1.5)}`;
        p.resClass = "win";
        anyWin = true;
      } else if (dVal > 21 || pVal > dVal) {
        p.chips += p.bet * 2;
        p.resText = `🎉 胜出 +$${p.bet}`;
        p.resClass = "win";
        anyWin = true;
      } else if (pVal === dVal && pBJ === dBJ) {
        p.chips += p.bet;
        p.resText = "🤝 平局退注";
        p.resClass = "push";
      } else {
        p.resText = `😢 惜败 -$${p.bet}`;
        p.resClass = "lose";
      }
    }

    if (anyWin) audio.playWin();
    const lead = state.players.find((pl) => !pl.isAI) || state.players[0];
    if (lead) {
      window.GameHallScores?.record({
        gameId: "blackjack",
        gameTitle: "🃏 经典 21 点",
        score: lead.chips,
        detail: `第 ${state.round} 局 · ${lead.resText || "结算"}`,
      });
    }
    state.phase = "settled";
    statusBanner.textContent = dVal > 21 ? `庄家爆牌 (${dVal}点) · 本局结算完成` : `庄家 ${dVal} 点 · 本局结算完成`;
    render();
  }

  function startTable() {
    audio.ensure();
    buildShoe();
    const list = [];
    document.querySelectorAll(".seat-row").forEach((row) => {
      const idx = Number(row.dataset.seat);
      const val = row.querySelector(".seat-select").value;
      if (val !== "off") {
        list.push({
          name: `玩家 ${idx + 1}`,
          isAI: val === "ai",
          chips: 1000,
          bet: 0,
          cards: [],
          done: false,
          resText: "",
          resClass: "",
        });
      }
    });
    if (list.length === 0) {
      list.push({ name: "玩家 1", isAI: false, chips: 1000, bet: 0, cards: [], done: false, resText: "", resClass: "" });
    }
    state.players = list;
    state.round = 1;
    menuOverlay.classList.add("hidden");
    startRound();
  }

  // Events
  document.getElementById("btn-start").addEventListener("click", startTable);
  document.getElementById("btn-menu").addEventListener("click", () => {
    menuOverlay.classList.remove("hidden");
  });
  document.querySelectorAll(".chip-btn[data-bet]").forEach((b) => {
    b.addEventListener("click", () => placeBet(Number(b.dataset.bet)));
  });
  document.getElementById("btn-allin").addEventListener("click", () => {
    const cur = state.players[state.activeIdx];
    if (cur) placeBet(cur.chips);
  });
  btnHit.addEventListener("click", playerHit);
  btnStand.addEventListener("click", playerStand);
  btnDouble.addEventListener("click", playerDouble);
  document.getElementById("btn-next-round").addEventListener("click", () => {
    state.round += 1;
    startRound();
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
