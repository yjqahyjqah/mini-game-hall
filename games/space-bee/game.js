(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const gameShell = document.getElementById("game-shell");
  const audio = new window.BeeAudio();

  // DOM
  const hud = document.getElementById("hud");
  const p1ScoreEl = document.getElementById("p1-score");
  const p1LivesEl = document.getElementById("p1-lives");
  const p2Hud = document.getElementById("p2-hud");
  const p2ScoreEl = document.getElementById("p2-score");
  const p2LivesEl = document.getElementById("p2-lives");
  const waveBadgeEl = document.getElementById("wave-badge");
  const bestValEl = document.getElementById("best-val");
  const menuBestEl = document.getElementById("menu-best");

  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const overBadgeEl = document.getElementById("over-badge");
  const overTitleEl = document.getElementById("over-title");
  const overSubEl = document.getElementById("over-sub");
  const overScoreEl = document.getElementById("over-score");
  const overBestEl = document.getElementById("over-best");
  const overWaveEl = document.getElementById("over-wave");
  const overKillsEl = document.getElementById("over-kills");

  const btnFs = document.getElementById("btn-fs");
  const btnMenuFs = document.getElementById("btn-menu-fs");
  const btnMute = document.getElementById("btn-mute");
  const btnPause = document.getElementById("btn-pause");

  const BEST_KEY = "space_bee_best";
  const getBest = () => Number(localStorage.getItem(BEST_KEY) || 0);
  const setBest = (v) => localStorage.setItem(BEST_KEY, String(v));
  menuBestEl.textContent = getBest();

  // Viewport & auto-fit
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function fitCards() {
    const availH = Math.max(220, H - 18);
    const availW = Math.max(280, W - 18);
    document.querySelectorAll(".arcade-card").forEach((card) => {
      card.style.transform = "";
      card.style.transformOrigin = "center center";
      const r = card.getBoundingClientRect();
      if (r.height > 0 && r.width > 0) {
        const s = Math.min(1, availH / r.height, availW / r.width);
        if (s < 0.99) card.style.transform = `scale(${s.toFixed(3)})`;
      }
    });
  }

  function resize() {
    const vv = window.visualViewport;
    const rect = gameShell ? gameShell.getBoundingClientRect() : null;
    W = Math.round((vv && vv.width) || (rect && rect.width) || window.innerWidth);
    H = Math.round((vv && vv.height) || (rect && rect.height) || window.innerHeight);
    if (gameShell && vv) {
      gameShell.style.width = `${W}px`;
      gameShell.style.height = `${H}px`;
    }
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Keep players inside screen
    state.players.forEach((p) => {
      p.y = H - Math.max(46, Math.min(68, H * 0.1));
      p.x = Math.max(28, Math.min(W - 28, p.x));
    });
    requestAnimationFrame(fitCards);
  }
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => {
    setTimeout(resize, 80);
    setTimeout(resize, 260);
  });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);

  // Fullscreen
  function isFs() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function syncFs() {
    const a = isFs();
    btnFs.textContent = a ? "🗗" : "⛶";
    btnMenuFs.textContent = a ? "🗗 退出全屏" : "⛶ 全屏模式";
    requestAnimationFrame(resize);
    setTimeout(resize, 120);
  }
  async function toggleFs() {
    try {
      if (!isFs()) {
        const el = gameShell || document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } catch (_) {}
    syncFs();
  }
  document.addEventListener("fullscreenchange", syncFs);
  document.addEventListener("webkitfullscreenchange", syncFs);
  btnFs.addEventListener("click", toggleFs);
  btnMenuFs.addEventListener("click", toggleFs);

  // Starfield
  const stars = Array.from({ length: 75 }, () => ({
    x: Math.random(),
    y: Math.random(),
    speed: 0.04 + Math.random() * 0.16,
    r: 0.8 + Math.random() * 1.8,
  }));

  const keys = new Set();
  const pointers = new Map(); // pointerId -> {playerIdx, x}

  const state = {
    phase: "menu", // menu | playing | paused | gameover
    mode: 1, // 1 or 2 players
    wave: 1,
    kills: 0,
    best: getBest(),
    players: [],
    bees: [],
    pBullets: [],
    eBullets: [],
    powerups: [],
    particles: [],
    popups: [],
    formOffsetX: 0,
    formDir: 1,
    diveTimer: 1.6,
    waveBannerTimer: 0,
    shake: 0,
  };

  function makePlayer(idx, x) {
    return {
      idx,
      x,
      y: H - Math.max(46, Math.min(68, H * 0.1)),
      w: 34,
      h: 32,
      color: idx === 0 ? "#38bdf8" : "#fb923c",
      lives: 3,
      score: 0,
      alive: true,
      invuln: 1.5,
      shield: false,
      weaponLevel: 1,
      weaponTimer: 0,
      fireCd: 0,
    };
  }

  function spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 260;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 3.5,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
  }

  function addPopup(text, x, y, color = "#fde047") {
    state.popups.push({ text, x, y, vy: -48, color, life: 0.9, maxLife: 0.9 });
  }

  function spawnWave(waveNum) {
    state.bees = [];
    state.eBullets = [];
    state.formOffsetX = 0;
    state.formDir = 1;
    state.waveBannerTimer = 1.6;
    state.diveTimer = Math.max(0.75, 1.8 - waveNum * 0.12);

    const cols = Math.min(10, Math.max(6, Math.floor((W - 80) / 56)));
    const rows = 4;
    const spacingX = Math.min(56, (W - 70) / cols);
    const spacingY = Math.min(44, Math.max(30, H * 0.075));
    const startX = W * 0.5 - ((cols - 1) * spacingX) * 0.5;
    const startY = Math.max(68, H * 0.14);

    // Every 3rd wave includes a Giant Queen Boss on top!
    if (waveNum % 3 === 0) {
      state.bees.push({
        kind: "boss",
        homeX: W * 0.5,
        homeY: startY,
        x: W * 0.5,
        y: -40,
        hp: 14 + waveNum * 2,
        maxHp: 14 + waveNum * 2,
        points: 800,
        r: 34,
        color: "#fde047",
        wingColor: "#f43f5e",
        mode: "formation",
        diveT: 0,
        diveStartX: 0,
        diveStartY: 0,
        diveTargetX: 0,
        fireCd: 1.0,
      });
    }

    for (let r = 0; r < rows; r++) {
      const rowCols = r === 0 ? Math.max(2, cols - 4) : cols;
      const rStartX = W * 0.5 - ((rowCols - 1) * spacingX) * 0.5;
      const yOff = waveNum % 3 === 0 ? spacingY * 1.15 : 0;
      for (let c = 0; c < rowCols; c++) {
        const tier = r === 0 ? "king" : r === 1 ? "red" : r === 2 ? "purple" : "green";
        const cfg = {
          king: { hp: 2, pts: 150, col: "#fde047", wing: "#38bdf8", r: 17 },
          red: { hp: 1, pts: 100, col: "#f43f5e", wing: "#fde047", r: 15 },
          purple: { hp: 1, pts: 70, col: "#c084fc", wing: "#60a5fa", r: 14 },
          green: { hp: 1, pts: 50, col: "#4ade80", wing: "#bef264", r: 13 },
        }[tier];

        const hx = rStartX + c * spacingX;
        const hy = startY + yOff + r * spacingY;
        state.bees.push({
          kind: tier,
          homeX: hx,
          homeY: hy,
          x: hx,
          y: hy - 180 - r * 30,
          hp: cfg.hp,
          maxHp: cfg.hp,
          points: cfg.pts,
          r: cfg.r,
          color: cfg.col,
          wingColor: cfg.wing,
          mode: "formation",
          diveT: 0,
          diveStartX: hx,
          diveStartY: hy,
          diveTargetX: hx,
          fireCd: 0.7 + Math.random() * 1.2,
        });
      }
    }
    updateHUD();
  }

  function startGame(playerCount) {
    audio.ensure();
    state.mode = playerCount;
    state.phase = "playing";
    state.wave = 1;
    state.kills = 0;
    state.best = getBest();
    state.pBullets = [];
    state.eBullets = [];
    state.powerups = [];
    state.particles = [];
    state.popups = [];
    state.shake = 0;

    if (playerCount === 1) {
      state.players = [makePlayer(0, W * 0.5)];
      p2Hud.classList.add("hidden");
    } else {
      state.players = [makePlayer(0, W * 0.35), makePlayer(1, W * 0.65)];
      p2Hud.classList.remove("hidden");
    }

    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    hud.classList.remove("hidden");

    spawnWave(1);
    updateHUD();
  }

  function totalScore() {
    return state.players.reduce((s, p) => s + p.score, 0);
  }

  function updateHUD() {
    const p1 = state.players[0];
    if (p1) {
      p1ScoreEl.textContent = p1.score;
      p1LivesEl.textContent = p1.alive ? "❤️".repeat(Math.max(0, p1.lives)) : "💀";
    }
    const p2 = state.players[1];
    if (p2) {
      p2ScoreEl.textContent = p2.score;
      p2LivesEl.textContent = p2.alive ? "🧡".repeat(Math.max(0, p2.lives)) : "💀";
    }
    waveBadgeEl.textContent = `WAVE ${state.wave}`;
    bestValEl.textContent = Math.max(state.best, totalScore());
  }

  function togglePause() {
    if (state.phase === "playing") {
      state.phase = "paused";
      pauseOverlay.classList.remove("hidden");
      requestAnimationFrame(fitCards);
    } else if (state.phase === "paused") {
      state.phase = "playing";
      pauseOverlay.classList.add("hidden");
      lastTime = performance.now();
    }
  }

  function endGame() {
    if (state.phase === "gameover") return;
    state.phase = "gameover";
    audio.playGameOver();

    const total = totalScore();
    const prev = getBest();
    const isRec = total > prev && total > 0;
    if (isRec) setBest(total);
    window.GameHallScores?.record({
      gameId: "space-bee",
      gameTitle: "🐝 经典小蜜蜂",
      score: total,
      detail: `${state.mode === 2 ? "双人合作" : "单人闯关"} · WAVE ${state.wave} · 击落 ${state.kills}`,
    });
    const best = Math.max(prev, total);

    overBadgeEl.textContent = isRec ? "🏆 新纪录！" : "任务结束";
    overBadgeEl.className = isRec ? "badge" : "badge danger";
    overTitleEl.textContent = isRec ? "银河王牌机师！" : "战机全部损毁";
    overSubEl.textContent = state.mode === 2 ? `1P: ${state.players[0].score} 分 · 2P: ${state.players[1].score} 分` : "外星蜂群攻破了防线！";
    overScoreEl.textContent = total;
    overBestEl.textContent = best;
    overWaveEl.textContent = state.wave;
    overKillsEl.textContent = state.kills;
    menuBestEl.textContent = best;

    gameoverOverlay.classList.remove("hidden");
    requestAnimationFrame(fitCards);
  }

  function firePlayer(p) {
    const spd = -Math.max(540, H * 0.95);
    const col = p.idx === 0 ? "#7dd3fc" : "#fdba74";
    if (p.weaponLevel === 1) {
      state.pBullets.push({ owner: p.idx, x: p.x, y: p.y - 18, vx: 0, vy: spd, color: col });
    } else if (p.weaponLevel === 2) {
      state.pBullets.push({ owner: p.idx, x: p.x - 10, y: p.y - 14, vx: -18, vy: spd, color: col });
      state.pBullets.push({ owner: p.idx, x: p.x + 10, y: p.y - 14, vx: 18, vy: spd, color: col });
    } else {
      state.pBullets.push({ owner: p.idx, x: p.x, y: p.y - 18, vx: 0, vy: spd, color: "#fde047" });
      state.pBullets.push({ owner: p.idx, x: p.x - 11, y: p.y - 12, vx: -95, vy: spd * 0.96, color: col });
      state.pBullets.push({ owner: p.idx, x: p.x + 11, y: p.y - 12, vx: 95, vy: spd * 0.96, color: col });
    }
    audio.playShot(p.idx === 1);
  }

  function maybeDropPowerup(x, y, guaranteed = false) {
    if (!guaranteed && Math.random() > 0.14) return;
    const pool = [
      { kind: "spread", icon: "⚡", color: "#fde047" },
      { kind: "shield", icon: "🛡️", color: "#38bdf8" },
      { kind: "bomb", icon: "💣", color: "#f43f5e" },
      { kind: "life", icon: "❤️", color: "#4ade80" },
    ];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    state.powerups.push({ x, y, vy: 125, r: 15, ...pick });
  }

  function applyPowerup(p, pw) {
    audio.playPowerup();
    if (pw.kind === "spread") {
      p.weaponLevel = Math.min(3, p.weaponLevel + 1);
      p.weaponTimer = 11;
      addPopup("⚡ 火力升级!", p.x, p.y - 24, "#fde047");
    } else if (pw.kind === "shield") {
      p.shield = true;
      addPopup("🛡️ 能量护盾!", p.x, p.y - 24, "#38bdf8");
    } else if (pw.kind === "bomb") {
      state.eBullets = [];
      state.shake = 0.3;
      audio.playExplode(true);
      addPopup("💣 全屏清场!", W * 0.5, H * 0.45, "#f43f5e");
      for (let i = state.bees.length - 1; i >= 0; i--) {
        const b = state.bees[i];
        b.hp -= 2;
        spawnParticles(b.x, b.y, b.color, 10);
        if (b.hp <= 0) {
          p.score += b.points;
          state.kills++;
          state.bees.splice(i, 1);
        }
      }
    } else if (pw.kind === "life") {
      const deadMate = state.players.find((o) => !o.alive);
      if (deadMate) {
        deadMate.alive = true;
        deadMate.lives = 2;
        deadMate.invuln = 2.5;
        deadMate.x = W * 0.5;
        addPopup("❤️ 队友复活!", deadMate.x, deadMate.y - 24, "#4ade80");
      } else {
        p.lives = Math.min(5, p.lives + 1);
        addPopup("❤️ 生命 +1", p.x, p.y - 24, "#4ade80");
      }
    }
    updateHUD();
  }

  function hitPlayer(p) {
    if (!p.alive || p.invuln > 0) return;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.2;
      audio.playHit();
      spawnParticles(p.x, p.y, "#38bdf8", 16);
      addPopup("🛡️ 护盾抵挡", p.x, p.y - 22, "#38bdf8");
      return;
    }
    p.lives -= 1;
    p.weaponLevel = 1;
    p.weaponTimer = 0;
    state.shake = 0.28;
    audio.playExplode(true);
    spawnParticles(p.x, p.y, p.color, 24);
    if (p.lives <= 0) {
      p.alive = false;
      addPopup(`${p.idx === 0 ? "1P" : "2P"} 阵亡!`, p.x, p.y - 20, "#f43f5e");
    } else {
      p.invuln = 2.2;
    }
    updateHUD();
    if (state.players.every((pl) => !pl.alive)) {
      endGame();
    }
  }

  // Controls
  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.code === "KeyP" || e.code === "Escape") {
      if (state.phase === "playing" || state.phase === "paused") togglePause();
    } else if (e.code === "KeyM") {
      const m = audio.toggleMute();
      btnMute.textContent = m ? "🔇" : "🔊";
    } else if (e.code === "KeyF") {
      e.preventDefault();
      toggleFs();
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));

  // Multi-touch & mouse drag (1P: anywhere; 2P: left half = 1P, right half = 2P)
  canvas.addEventListener("pointerdown", (e) => {
    if (state.phase !== "playing") return;
    audio.ensure();
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    let idx = 0;
    if (state.mode === 2) {
      idx = x < W * 0.5 ? 0 : 1;
    }
    pointers.set(e.pointerId, { idx, x });
  });
  canvas.addEventListener("pointermove", (e) => {
    const pt = pointers.get(e.pointerId);
    if (!pt) return;
    const rect = canvas.getBoundingClientRect();
    pt.x = e.clientX - rect.left;
  });
  function endPtr(e) { pointers.delete(e.pointerId); }
  canvas.addEventListener("pointerup", endPtr);
  canvas.addEventListener("pointercancel", endPtr);

  // Menu buttons
  document.getElementById("btn-1p").addEventListener("click", () => startGame(1));
  document.getElementById("btn-2p").addEventListener("click", () => startGame(2));
  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-pause-restart").addEventListener("click", () => startGame(state.mode));
  document.getElementById("btn-replay").addEventListener("click", () => startGame(state.mode));
  document.getElementById("btn-over-menu").addEventListener("click", () => {
    gameoverOverlay.classList.add("hidden");
    hud.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
    requestAnimationFrame(fitCards);
  });
  btnPause.addEventListener("click", togglePause);
  btnMute.addEventListener("click", () => {
    const m = audio.toggleMute();
    btnMute.textContent = m ? "🔇" : "🔊";
  });

  // Update
  function update(dt) {
    for (const s of stars) {
      s.y += s.speed * dt;
      if (s.y > 1) { s.y = 0; s.x = Math.random(); }
    }
    if (state.phase !== "playing") return;

    if (state.waveBannerTimer > 0) state.waveBannerTimer = Math.max(0, state.waveBannerTimer - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    // Move & auto-fire players
    const moveSpd = Math.max(320, W * 0.56);
    for (const p of state.players) {
      if (!p.alive) continue;
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
      if (p.weaponTimer > 0) {
        p.weaponTimer -= dt;
        if (p.weaponTimer <= 0) p.weaponLevel = 1;
      }

      let vx = 0;
      if (p.idx === 0) {
        if (keys.has("KeyA") || (state.mode === 1 && keys.has("ArrowLeft"))) vx -= 1;
        if (keys.has("KeyD") || (state.mode === 1 && keys.has("ArrowRight"))) vx += 1;
      } else {
        if (keys.has("ArrowLeft")) vx -= 1;
        if (keys.has("ArrowRight")) vx += 1;
      }
      p.x += vx * moveSpd * dt;

      // Pointer tracking
      for (const pt of pointers.values()) {
        if (pt.idx === p.idx) {
          p.x += (pt.x - p.x) * Math.min(1, dt * 18);
        }
      }
      p.x = Math.max(24, Math.min(W - 24, p.x));

      p.fireCd -= dt;
      if (p.fireCd <= 0) {
        firePlayer(p);
        p.fireCd = p.weaponLevel >= 3 ? 0.16 : 0.2;
      }
    }

    // Formation sway
    const swayLimit = Math.min(48, W * 0.08);
    state.formOffsetX += state.formDir * (38 + state.wave * 5) * dt;
    if (Math.abs(state.formOffsetX) > swayLimit) {
      state.formOffsetX = Math.sign(state.formOffsetX) * swayLimit;
      state.formDir *= -1;
    }

    // Trigger dive-bombing bees
    state.diveTimer -= dt;
    if (state.diveTimer <= 0 && state.bees.length > 0) {
      const candidates = state.bees.filter((b) => b.mode === "formation");
      if (candidates.length > 0) {
        const diveCount = Math.min(candidates.length, 1 + (state.wave >= 3 ? 1 : 0));
        const alivePlayers = state.players.filter((p) => p.alive);
        for (let i = 0; i < diveCount; i++) {
          const b = candidates[Math.floor(Math.random() * candidates.length)];
          if (b.mode !== "formation") continue;
          const targetP = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
          b.mode = "diving";
          b.diveT = 0;
          b.diveStartX = b.x;
          b.diveStartY = b.y;
          b.diveTargetX = targetP ? targetP.x : W * 0.5;
          b.fireCd = 0.35;
        }
        audio.playDive();
      }
      state.diveTimer = Math.max(0.65, 2.0 - state.wave * 0.12) + Math.random() * 0.6;
    }

    // Update bees
    for (const b of state.bees) {
      if (b.mode === "formation") {
        const tx = b.homeX + state.formOffsetX;
        b.x += (tx - b.x) * Math.min(1, dt * 6);
        b.y += (b.homeY - b.y) * Math.min(1, dt * 4);
        if (b.kind === "boss") {
          b.fireCd -= dt;
          if (b.fireCd <= 0) {
            for (const ang of [-0.35, 0, 0.35]) {
              state.eBullets.push({ x: b.x, y: b.y + 24, vx: Math.sin(ang) * 210, vy: Math.cos(ang) * 230, r: 5 });
            }
            b.fireCd = Math.max(0.9, 1.8 - state.wave * 0.08);
          }
        }
      } else if (b.mode === "diving") {
        b.diveT += dt * (0.42 + state.wave * 0.025);
        const u = b.diveT;
        b.x = b.diveStartX + (b.diveTargetX - b.diveStartX) * u + Math.sin(u * Math.PI * 3) * 52;
        b.y = b.diveStartY + (H + 60 - b.diveStartY) * u;

        b.fireCd -= dt;
        if (b.fireCd <= 0 && b.y < H * 0.72) {
          const alive = state.players.filter((p) => p.alive);
          const tp = alive[Math.floor(Math.random() * alive.length)];
          if (tp) {
            const dx = tp.x - b.x;
            const dy = tp.y - b.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            const spd = 230 + state.wave * 14;
            state.eBullets.push({ x: b.x, y: b.y + 10, vx: (dx / len) * spd, vy: (dy / len) * spd, r: 4.5 });
          }
          b.fireCd = 0.9;
        }

        if (b.y > H + 36) {
          b.y = -30;
          b.mode = "formation";
        }
      }

      // Bee vs Player collision
      for (const p of state.players) {
        if (!p.alive) continue;
        if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + 16) {
          hitPlayer(p);
          if (b.kind !== "boss") b.hp = 0;
        }
      }
    }
    state.bees = state.bees.filter((b) => b.hp > 0);

    // Player bullets
    for (let i = state.pBullets.length - 1; i >= 0; i--) {
      const bl = state.pBullets[i];
      bl.x += bl.vx * dt;
      bl.y += bl.vy * dt;
      if (bl.y < -20) {
        state.pBullets.splice(i, 1);
        continue;
      }
      for (let j = state.bees.length - 1; j >= 0; j--) {
        const b = state.bees[j];
        if (Math.hypot(bl.x - b.x, bl.y - b.y) < b.r + 7) {
          state.pBullets.splice(i, 1);
          b.hp -= 1;
          if (b.hp <= 0) {
            const owner = state.players[bl.owner] || state.players[0];
            const pts = b.mode === "diving" ? b.points * 2 : b.points;
            owner.score += pts;
            state.kills++;
            audio.playExplode(b.kind === "boss" || b.kind === "king");
            spawnParticles(b.x, b.y, b.color, b.kind === "boss" ? 36 : 14);
            if (b.mode === "diving" || b.kind === "boss") {
              addPopup(`+${pts}${b.mode === "diving" ? " 俯冲双倍!" : " BOSS!"}`, b.x, b.y, "#fde047");
            }
            maybeDropPowerup(b.x, b.y, b.kind === "boss");
            state.bees.splice(j, 1);
            updateHUD();
          } else {
            audio.playHit();
            spawnParticles(bl.x, bl.y, "#ffffff", 5);
          }
          break;
        }
      }
    }

    // Enemy bullets
    for (let i = state.eBullets.length - 1; i >= 0; i--) {
      const eb = state.eBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (eb.y > H + 20 || eb.x < -20 || eb.x > W + 20) {
        state.eBullets.splice(i, 1);
        continue;
      }
      for (const p of state.players) {
        if (p.alive && Math.hypot(eb.x - p.x, eb.y - p.y) < eb.r + 14) {
          state.eBullets.splice(i, 1);
          hitPlayer(p);
          break;
        }
      }
    }

    // Powerups
    for (let i = state.powerups.length - 1; i >= 0; i--) {
      const pw = state.powerups[i];
      pw.y += pw.vy * dt;
      if (pw.y > H + 30) {
        state.powerups.splice(i, 1);
        continue;
      }
      for (const p of state.players) {
        if (p.alive && Math.hypot(pw.x - p.x, pw.y - p.y) < pw.r + 20) {
          applyPowerup(p, pw);
          state.powerups.splice(i, 1);
          break;
        }
      }
    }

    // Particles & popups
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    // Next wave
    if (state.bees.length === 0 && state.phase === "playing") {
      state.wave += 1;
      audio.playWaveClear();
      spawnWave(state.wave);
    }
  }

  function drawShip(p, nowSec) {
    if (!p.alive) return;
    if (p.invuln > 0 && Math.floor(nowSec * 14) % 2 === 0) return;

    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.shield) {
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Engine flame
    ctx.fillStyle = nowSec * 20 % 2 > 1 ? "#fde047" : "#fb923c";
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(6, 14);
    ctx.lineTo(0, 24 + Math.sin(nowSec * 30) * 4);
    ctx.closePath();
    ctx.fill();

    // Retro fighter silhouette
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(16, 12);
    ctx.lineTo(6, 8);
    ctx.lineTo(6, 15);
    ctx.lineTo(-6, 15);
    ctx.lineTo(-6, 8);
    ctx.lineTo(-16, 12);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-3, -6, 6, 9);

    ctx.restore();
  }

  function drawBee(b, nowSec) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const flap = Math.sin(nowSec * 16 + b.homeX) * 0.28;
    const r = b.r;

    // Wings
    ctx.fillStyle = b.wingColor;
    ctx.save();
    ctx.rotate(flap);
    ctx.beginPath();
    ctx.ellipse(-r * 0.72, -r * 0.15, r * 0.58, r * 0.3, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.rotate(-flap);
    ctx.beginPath();
    ctx.ellipse(r * 0.72, -r * 0.15, r * 0.58, r * 0.3, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Body
    ctx.fillStyle = b.color;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = b.kind === "boss" ? 18 : 8;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.68, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stripes & eyes
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-r * 0.5, 2, r, r * 0.22);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-r * 0.28, -r * 0.38, r * 0.2, r * 0.22);
    ctx.fillRect(r * 0.08, -r * 0.38, r * 0.2, r * 0.22);

    // Boss HP bar
    if (b.kind === "boss") {
      const bw = 66;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(-bw * 0.5, -r - 12, bw, 6);
      ctx.fillStyle = "#f43f5e";
      ctx.fillRect(-bw * 0.5, -r - 12, bw * (b.hp / b.maxHp), 6);
    }

    ctx.restore();
  }

  function render(nowMs) {
    const nowSec = nowMs / 1000;
    ctx.fillStyle = "#050814";
    ctx.fillRect(0, 0, W, H);

    // Scrolling stars
    ctx.fillStyle = "#cbd5e1";
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + s.r * 0.28;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    if (state.shake > 0) {
      const m = 10 * (state.shake / 0.3);
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    // 2P touch split subtle divider
    if (state.phase === "playing" && state.mode === 2) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(W * 0.5, H * 0.72);
      ctx.lineTo(W * 0.5, H);
      ctx.stroke();
      ctx.restore();
    }

    for (const b of state.bees) drawBee(b, nowSec);
    for (const p of state.players) drawShip(p, nowSec);

    // Bullets
    for (const bl of state.pBullets) {
      ctx.fillStyle = bl.color;
      ctx.shadowColor = bl.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(bl.x - 2.2, bl.y - 8, 4.4, 14);
    }
    ctx.shadowBlur = 0;

    for (const eb of state.eBullets) {
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Powerups
    for (const pw of state.powerups) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(pw.x, pw.y, pw.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fill();
      ctx.strokeStyle = pw.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = "16px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pw.icon, pw.x, pw.y + 1);
      ctx.restore();
    }

    // Particles
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Popups
    for (const pop of state.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.font = '800 16px "Microsoft YaHei", sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Wave announcement
    if (state.waveBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.waveBannerTimer);
      ctx.font = '900 34px "Microsoft YaHei", sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde047";
      ctx.fillText(
        state.wave % 3 === 0 ? `⚠️ WAVE ${state.wave} · 蜂王 BOSS 来袭!` : `WAVE ${state.wave}`,
        W * 0.5,
        H * 0.45
      );
      ctx.restore();
    }

    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render(now);
    requestAnimationFrame(loop);
  }
  resize();
  requestAnimationFrame(loop);
})();
