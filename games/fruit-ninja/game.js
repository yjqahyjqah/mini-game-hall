(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const audio = new window.DojoAudio();

  // DOM elements
  const hud = document.getElementById("hud");
  const scoreValueEl = document.getElementById("score-value");
  const bestValueEl = document.getElementById("best-value");
  const modeBadgeEl = document.getElementById("mode-badge");
  const timerDisplayEl = document.getElementById("timer-display");
  const buffBannerEl = document.getElementById("buff-banner");
  const livesDisplayEl = document.getElementById("lives-display");
  const lifeMarks = Array.from(livesDisplayEl.querySelectorAll(".life-mark"));

  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");

  const gameoverBadgeEl = document.getElementById("gameover-badge");
  const gameoverTitleEl = document.getElementById("gameover-title");
  const gameoverReasonEl = document.getElementById("gameover-reason");
  const statScoreEl = document.getElementById("stat-score");
  const statBestEl = document.getElementById("stat-best");
  const statSlicedEl = document.getElementById("stat-sliced");
  const statComboEl = document.getElementById("stat-combo");

  const gameShell = document.getElementById("game-shell");
  const btnFullscreen = document.getElementById("btn-fullscreen");
  const btnMenuFullscreen = document.getElementById("btn-menu-fullscreen");
  const btnMute = document.getElementById("btn-mute");
  const btnPause = document.getElementById("btn-pause");
  const btnHome = document.getElementById("btn-home");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPauseMenu = document.getElementById("btn-pause-menu");
  const btnReplay = document.getElementById("btn-replay");
  const btnOverMenu = document.getElementById("btn-over-menu");

  const MODE_META = {
    classic: { label: "经典模式", hasLives: true, duration: 0, bombs: true },
    zen: { label: "禅模式", hasLives: false, duration: 90, bombs: false },
    arcade: { label: "狂暴模式", hasLives: false, duration: 60, bombs: true },
  };

  const FRUIT_TYPES = [
    {
      id: "watermelon",
      name: "西瓜",
      radius: 44,
      rind: "#1f6f35",
      rindStripe: "#11461f",
      innerRing: "#d8f3dc",
      flesh: "#ef233c",
      juice: "#ff3355",
      seedColor: "#1d1d1d",
      points: 1,
    },
    {
      id: "orange",
      name: "橙子",
      radius: 34,
      rind: "#f77f00",
      rindStripe: "#e36414",
      innerRing: "#fff3d6",
      flesh: "#ff9f1c",
      juice: "#ff9f1c",
      seedColor: "#fff8e7",
      points: 1,
    },
    {
      id: "kiwi",
      name: "猕猴桃",
      radius: 31,
      rind: "#7f5539",
      rindStripe: "#5c3d28",
      innerRing: "#b7e4c7",
      flesh: "#52b788",
      juice: "#74c69d",
      seedColor: "#1b1b1b",
      points: 1,
    },
    {
      id: "lemon",
      name: "柠檬",
      radius: 30,
      rind: "#facc15",
      rindStripe: "#eab308",
      innerRing: "#fef9c3",
      flesh: "#fde047",
      juice: "#fde047",
      seedColor: "#ffffff",
      points: 1,
    },
    {
      id: "apple",
      name: "红苹果",
      radius: 34,
      rind: "#c1121f",
      rindStripe: "#9b0e19",
      innerRing: "#fff3e0",
      flesh: "#fefae0",
      juice: "#ff595e",
      seedColor: "#4a2c2a",
      points: 1,
    },
    {
      id: "dragonfruit",
      name: "火龙果",
      radius: 36,
      rind: "#d9046c",
      rindStripe: "#9d024c",
      innerRing: "#ff85c0",
      flesh: "#f8f9fa",
      juice: "#ff2a85",
      seedColor: "#1a1a1a",
      points: 2,
    },
    {
      id: "golden",
      name: "黄金杨桃",
      radius: 36,
      rind: "#fbbf24",
      rindStripe: "#f59e0b",
      innerRing: "#fef08a",
      flesh: "#fde047",
      juice: "#ffd166",
      seedColor: "#fffbeb",
      points: 5,
      special: "golden",
    },
  ];

  // Viewport (use actual visual viewport / shell box so mobile browser bars never clip bottom)
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function fitOverlayCards() {
    const availH = Math.max(220, H - 20);
    const availW = Math.max(280, W - 20);
    document.querySelectorAll(".dojo-card, .modal-card").forEach((card) => {
      card.style.transform = "";
      card.style.transformOrigin = "center center";
      const rect = card.getBoundingClientRect();
      if (rect.height > 0 && rect.width > 0) {
        const scale = Math.min(1, availH / rect.height, availW / rect.width);
        if (scale < 0.99) {
          card.style.transform = `scale(${scale.toFixed(3)})`;
        }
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
    requestAnimationFrame(fitOverlayCards);
  }
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => {
    setTimeout(resize, 80);
    setTimeout(resize, 260);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", resize);
  }
  resize();

  // Best scores
  function getBest(mode) {
    return Number(localStorage.getItem(`fn_best_${mode}`) || 0);
  }
  function setBest(mode, val) {
    localStorage.setItem(`fn_best_${mode}`, String(val));
  }
  function refreshMenuBests() {
    document.getElementById("menu-best-classic").textContent = getBest("classic");
    document.getElementById("menu-best-zen").textContent = getBest("zen");
    document.getElementById("menu-best-arcade").textContent = getBest("arcade");
  }
  refreshMenuBests();

  // Game state
  const state = {
    phase: "menu", // menu | playing | paused | gameover
    mode: "classic",
    score: 0,
    best: 0,
    misses: 0,
    maxMisses: 3,
    slicedCount: 0,
    maxCombo: 0,
    timeLeft: 0,
    elapsed: 0,
    spawnTimer: 0.7,
    doubleScoreTimer: 0,
    slowMoTimer: 0,
    shakeTime: 0,
    shakePower: 0,
    flashAlpha: 0,
    flashColor: "#ffffff",

    entities: [],
    halves: [],
    particles: [],
    splatters: [],
    popups: [],
    blade: [],
    isSlicing: false,
    activePointerId: null,

    // Combo tracking
    comboCount: 0,
    comboWindow: 0,
    comboX: 0,
    comboY: 0,
  };

  function resetState(mode) {
    state.mode = mode;
    state.phase = "playing";
    state.score = 0;
    state.best = getBest(mode);
    state.misses = 0;
    state.slicedCount = 0;
    state.maxCombo = 0;
    state.timeLeft = MODE_META[mode].duration;
    state.elapsed = 0;
    state.spawnTimer = 0.55;
    state.doubleScoreTimer = 0;
    state.slowMoTimer = 0;
    state.shakeTime = 0;
    state.shakePower = 0;
    state.flashAlpha = 0;

    state.entities = [];
    state.halves = [];
    state.particles = [];
    state.splatters = [];
    state.popups = [];
    state.blade = [];
    state.isSlicing = false;
    state.activePointerId = null;
    state.comboCount = 0;
    state.comboWindow = 0;

    updateHUD();
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function updateHUD() {
    scoreValueEl.textContent = state.score;
    bestValueEl.textContent = Math.max(state.best, state.score);
    modeBadgeEl.textContent = MODE_META[state.mode].label;

    if (MODE_META[state.mode].hasLives) {
      livesDisplayEl.classList.remove("hidden");
      lifeMarks.forEach((el, idx) => {
        el.classList.toggle("lost", idx < state.misses);
      });
    } else {
      livesDisplayEl.classList.add("hidden");
    }

    if (MODE_META[state.mode].duration > 0) {
      timerDisplayEl.classList.remove("hidden");
      timerDisplayEl.textContent = formatTime(state.timeLeft);
      timerDisplayEl.classList.toggle("urgent", state.timeLeft <= 10);
    } else {
      timerDisplayEl.classList.add("hidden");
    }

    if (state.doubleScoreTimer > 0) {
      buffBannerEl.classList.remove("hidden");
      buffBannerEl.textContent = `⚡ 双倍得分 ${state.doubleScoreTimer.toFixed(1)}s`;
    } else if (state.slowMoTimer > 0) {
      buffBannerEl.classList.remove("hidden");
      buffBannerEl.textContent = `❄️ 子弹时间 ${state.slowMoTimer.toFixed(1)}s`;
    } else {
      buffBannerEl.classList.add("hidden");
    }
  }

  function startGame(mode) {
    audio.ensureContext();
    resetState(mode);
    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
  }

  function showMenu() {
    state.phase = "menu";
    refreshMenuBests();
    hud.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
    requestAnimationFrame(fitOverlayCards);
  }

  function togglePause() {
    if (state.phase === "playing") {
      state.phase = "paused";
      pauseOverlay.classList.remove("hidden");
      requestAnimationFrame(fitOverlayCards);
    } else if (state.phase === "paused") {
      state.phase = "playing";
      pauseOverlay.classList.add("hidden");
      lastTime = performance.now();
    }
  }

  function endGame(reason) {
    if (state.phase === "gameover") return;
    state.phase = "gameover";
    audio.playGameOver();

    const prevBest = getBest(state.mode);
    const isNewRecord = state.score > prevBest && state.score > 0;
    if (isNewRecord) {
      setBest(state.mode, state.score);
    }
    window.GameHallScores?.record({
      gameId: "fruit-ninja",
      gameTitle: "🍉 水果忍者",
      score: state.score,
      detail: `${MODE_META[state.mode].label} · 切果 ${state.slicedCount} · 最高连斩 ${state.maxCombo}`,
    });
    const finalBest = Math.max(prevBest, state.score);

    gameoverBadgeEl.textContent = isNewRecord ? "🏆 新纪录诞生！" : "挑战结束";
    gameoverBadgeEl.classList.toggle("new-record", isNewRecord);
    gameoverTitleEl.textContent = isNewRecord ? "刀法精湛！" : "游戏结束";
    gameoverReasonEl.textContent = reason;

    statScoreEl.textContent = state.score;
    statBestEl.textContent = finalBest;
    statSlicedEl.textContent = state.slicedCount;
    statComboEl.textContent = state.maxCombo;

    gameoverOverlay.classList.remove("hidden");
    requestAnimationFrame(fitOverlayCards);
    refreshMenuBests();
  }

  // Spawning
  function pickFruitType() {
    const roll = Math.random();
    if (roll < 0.065) {
      return FRUIT_TYPES[FRUIT_TYPES.length - 1]; // Golden
    }
    return FRUIT_TYPES[Math.floor(Math.random() * (FRUIT_TYPES.length - 1))];
  }

  function spawnEntity(isBomb = false, xOverride = null) {
    const minDim = Math.min(W, H);
    const sizeScale = Math.max(0.64, Math.min(1, minDim / 560));
    const margin = Math.max(48, W * 0.1);
    const x = xOverride !== null ? xOverride : margin + Math.random() * (W - margin * 2);
    const y = H + Math.round(44 * sizeScale);

    const targetX = W * 0.2 + Math.random() * (W * 0.6);
    const gravity = Math.max(520, H * 1.25);
    const peakHeight = H * (0.16 + Math.random() * 0.24);
    const riseDist = Math.max(H * 0.56, y - peakHeight);
    const vy = -Math.sqrt(2 * gravity * riseDist);
    const flightTime = (-vy / gravity) * 2;
    const vx = ((targetX - x) / Math.max(0.85, flightTime)) * (0.65 + Math.random() * 0.35);

    if (isBomb) {
      state.entities.push({
        kind: "bomb",
        x,
        y,
        vx,
        vy,
        gravity,
        radius: 33 * sizeScale,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 3.8,
        sliced: false,
      });
    } else {
      const ft = pickFruitType();
      state.entities.push({
        kind: "fruit",
        fruit: ft,
        x,
        y,
        vx,
        vy,
        gravity,
        radius: ft.radius * sizeScale,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 4.5,
        sliced: false,
      });
    }
  }

  function spawnWave() {
    const difficulty = Math.min(1, state.elapsed / 75);
    const minCount = state.mode === "arcade" ? 3 : 2;
    const maxCount = Math.min(7, Math.floor(minCount + 2 + difficulty * 3));
    const count = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));

    const bombChance =
      !MODE_META[state.mode].bombs
        ? 0
        : state.mode === "arcade"
          ? 0.16
          : 0.11 + difficulty * 0.14;

    let bombsInWave = 0;
    const maxBombs = state.mode === "arcade" ? 2 : 1 + (difficulty > 0.6 ? 1 : 0);

    for (let i = 0; i < count; i++) {
      const makeBomb = bombsInWave < maxBombs && Math.random() < bombChance;
      if (makeBomb) bombsInWave++;
      spawnEntity(makeBomb);
    }
  }

  // Geometry: segment-circle intersection
  function segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) {
      return Math.hypot(cx - x1, cy - y1) <= r;
    }
    let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const nearX = x1 + t * dx;
    const nearY = y1 + t * dy;
    const distSq = (cx - nearX) ** 2 + (cy - nearY) ** 2;
    return distSq <= r * r;
  }

  function addPopup(text, x, y, color = "#ffe082", scale = 1) {
    state.popups.push({
      text,
      x: Math.max(70, Math.min(W - 70, x)),
      y: Math.max(80, Math.min(H - 60, y)),
      vy: -65,
      alpha: 1,
      color,
      scale,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  function spawnJuiceBurst(x, y, color, count = 18) {
    // Wall splatter
    state.splatters.push({
      x,
      y,
      color,
      radius: 26 + Math.random() * 24,
      blobs: Array.from({ length: 7 }, () => ({
        ox: (Math.random() - 0.5) * 54,
        oy: (Math.random() - 0.5) * 54,
        r: 5 + Math.random() * 14,
      })),
      alpha: 0.45,
    });
    if (state.splatters.length > 22) state.splatters.shift();

    // Flying droplets
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 380;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        gravity: 720,
        r: 3 + Math.random() * 5.5,
        color,
        alpha: 1,
        life: 0.55 + Math.random() * 0.35,
      });
    }
  }

  function sliceFruit(entity, sliceAngle) {
    entity.sliced = true;
    const ft = entity.fruit;
    const isSpecial = ft.special === "golden";
    audio.playSlice(isSpecial);

    const mult = state.doubleScoreTimer > 0 ? 2 : 1;
    const gained = ft.points * mult;
    state.score += gained;
    state.slicedCount += 1;

    // Arcade / Golden special buffs
    if (isSpecial) {
      if (state.mode === "arcade") {
        state.doubleScoreTimer = 6.0;
        addPopup("🌟 黄金杨桃 +10 · 双倍!", entity.x, entity.y - 16, "#ffe082", 1.25);
      } else {
        state.slowMoTimer = 3.2;
        addPopup(`🌟 黄金杨桃 +${gained}`, entity.x, entity.y - 16, "#ffe082", 1.25);
      }
      state.flashAlpha = 0.25;
      state.flashColor = "#ffe082";
    } else if (gained > 1) {
      addPopup(`+${gained}`, entity.x, entity.y, "#fff3b0", 1.05);
    }

    // Combo tracking
    state.comboCount += 1;
    state.comboWindow = 0.18;
    state.comboX = entity.x;
    state.comboY = entity.y;

    // Split into 2 halves perpendicular to slice angle
    const perpX = -Math.sin(sliceAngle);
    const perpY = Math.cos(sliceAngle);
    const sepSpeed = 125;

    [-1, 1].forEach((side) => {
      state.halves.push({
        fruit: ft,
        x: entity.x + perpX * side * 8,
        y: entity.y + perpY * side * 8,
        vx: entity.vx + perpX * side * sepSpeed,
        vy: entity.vy + perpY * side * sepSpeed - 40,
        gravity: entity.gravity,
        radius: entity.radius,
        angle: sliceAngle,
        vAngle: side * (2.6 + Math.random() * 2.4),
        side,
        alpha: 1,
      });
    });

    spawnJuiceBurst(entity.x, entity.y, ft.juice, isSpecial ? 28 : 18);
    updateHUD();
  }

  function sliceBomb(entity) {
    entity.sliced = true;
    audio.playBomb();
    state.shakeTime = 0.45;
    state.shakePower = 18;
    state.flashAlpha = 0.88;
    state.flashColor = "#fff3e0";

    // Explosion sparks
    for (let i = 0; i < 42; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 160 + Math.random() * 540;
      state.particles.push({
        x: entity.x,
        y: entity.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity: 380,
        r: 3 + Math.random() * 6,
        color: i % 2 === 0 ? "#ff9f1c" : "#ff4d4d",
        alpha: 1,
        life: 0.65 + Math.random() * 0.4,
      });
    }

    if (state.mode === "arcade") {
      state.score = Math.max(0, state.score - 10);
      addPopup("💥 炸弹 -10!", entity.x, entity.y, "#ff6b6b", 1.35);
      updateHUD();
    } else {
      endGame("切中了炸弹，道场发生大爆炸！");
    }
  }

  function flushCombo() {
    if (state.comboCount >= 3) {
      const bonus = state.comboCount;
      const mult = state.doubleScoreTimer > 0 ? 2 : 1;
      state.score += bonus * mult;
      state.maxCombo = Math.max(state.maxCombo, state.comboCount);
      audio.playCombo(state.comboCount);
      state.shakeTime = 0.16;
      state.shakePower = 7;
      addPopup(
        `${state.comboCount} 连斩! +${bonus * mult}`,
        state.comboX,
        state.comboY - 30,
        "#ffd166",
        1.35
      );
      updateHUD();
    } else if (state.comboCount > state.maxCombo) {
      state.maxCombo = state.comboCount;
    }
    state.comboCount = 0;
  }

  function checkSliceSegment(x1, y1, x2, y2) {
    const speed = Math.hypot(x2 - x1, y2 - y1);
    if (speed < 4) return;
    if (speed > 26) {
      audio.playWhoosh(speed);
    }
    const sliceAngle = Math.atan2(y2 - y1, x2 - x1);

    for (let i = state.entities.length - 1; i >= 0; i--) {
      const ent = state.entities[i];
      if (ent.sliced) continue;
      if (segmentIntersectsCircle(x1, y1, x2, y2, ent.x, ent.y, ent.radius * 1.06)) {
        if (ent.kind === "bomb") {
          sliceBomb(ent);
          if (state.phase !== "playing") return;
        } else {
          sliceFruit(ent, sliceAngle);
        }
      }
    }
  }

  // Pointer controls (Mouse + Touch)
  function getPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state.phase !== "playing") return;
    audio.ensureContext();
    state.isSlicing = true;
    state.activePointerId = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    const p = getPoint(e);
    state.blade = [{ x: p.x, y: p.y, life: 0.16 }];
  });

  canvas.addEventListener("pointermove", (e) => {
    if (state.phase !== "playing" || !state.isSlicing) return;
    if (state.activePointerId !== null && e.pointerId !== state.activePointerId) return;
    const p = getPoint(e);
    const prev = state.blade[state.blade.length - 1];
    if (prev) {
      checkSliceSegment(prev.x, prev.y, p.x, p.y);
    }
    state.blade.push({ x: p.x, y: p.y, life: 0.16 });
    if (state.blade.length > 26) state.blade.shift();
  });

  function stopSlicing(e) {
    if (state.activePointerId !== null && e.pointerId !== state.activePointerId) return;
    state.isSlicing = false;
    state.activePointerId = null;
  }
  canvas.addEventListener("pointerup", stopSlicing);
  canvas.addEventListener("pointercancel", stopSlicing);

  // UI Events
  document.querySelectorAll(".mode-card").forEach((btn) => {
    btn.addEventListener("click", () => startGame(btn.dataset.mode));
  });

  // Fullscreen helpers
  function isFullscreen() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  function syncFullscreenUI() {
    const active = isFullscreen();
    if (btnFullscreen) {
      btnFullscreen.textContent = active ? "🗗" : "⛶";
      btnFullscreen.title = active ? "退出全屏 (F)" : "进入全屏 (F)";
      btnFullscreen.classList.toggle("active", active);
    }
    if (btnMenuFullscreen) {
      btnMenuFullscreen.textContent = active ? "🗗 退出全屏" : "⛶ 全屏模式";
    }
    // Re-sync canvas dimensions after fullscreen transition
    requestAnimationFrame(resize);
    setTimeout(resize, 120);
  }

  async function toggleFullscreen() {
    try {
      if (!isFullscreen()) {
        const target = gameShell || document.documentElement;
        if (target.requestFullscreen) {
          await target.requestFullscreen();
        } else if (target.webkitRequestFullscreen) {
          target.webkitRequestFullscreen();
        } else if (target.msRequestFullscreen) {
          target.msRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        } else if (document.msExitFullscreen) {
          document.msExitFullscreen();
        }
      }
    } catch (_) {
      // Ignore user-gesture or unsupported browser rejections
    }
    syncFullscreenUI();
  }

  document.addEventListener("fullscreenchange", syncFullscreenUI);
  document.addEventListener("webkitfullscreenchange", syncFullscreenUI);
  if (btnFullscreen) btnFullscreen.addEventListener("click", toggleFullscreen);
  if (btnMenuFullscreen) btnMenuFullscreen.addEventListener("click", toggleFullscreen);

  btnMute.addEventListener("click", () => {
    const muted = audio.toggleMute();
    btnMute.textContent = muted ? "🔇" : "🔊";
  });
  btnPause.addEventListener("click", togglePause);
  btnHome.addEventListener("click", showMenu);
  btnResume.addEventListener("click", togglePause);
  btnPauseRestart.addEventListener("click", () => startGame(state.mode));
  btnPauseMenu.addEventListener("click", showMenu);
  btnReplay.addEventListener("click", () => startGame(state.mode));
  btnOverMenu.addEventListener("click", showMenu);

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      if (state.phase === "playing" || state.phase === "paused") {
        e.preventDefault();
        togglePause();
      }
    } else if (e.key.toLowerCase() === "f") {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key.toLowerCase() === "m") {
      const muted = audio.toggleMute();
      btnMute.textContent = muted ? "🔇" : "🔊";
    } else if (e.key.toLowerCase() === "r" && state.phase === "gameover") {
      startGame(state.mode);
    }
  });

  // Drawing helpers
  function drawFruitBody(ft, radius, halfSide = 0) {
    ctx.save();
    if (halfSide !== 0) {
      ctx.beginPath();
      if (halfSide < 0) {
        ctx.rect(-radius * 1.4, -radius * 1.4, radius * 2.8, radius * 1.4);
      } else {
        ctx.rect(-radius * 1.4, 0, radius * 2.8, radius * 1.4);
      }
      ctx.clip();
    }

    // Outer rind
    ctx.beginPath();
    if (ft.id === "lemon") {
      ctx.ellipse(0, 0, radius * 1.18, radius * 0.88, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
    }
    ctx.fillStyle = ft.rind;
    ctx.fill();

    // Inner pith ring (shown strongly when halved, subtle when whole)
    if (halfSide !== 0) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
      ctx.fillStyle = ft.innerRing;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
      ctx.fillStyle = ft.flesh;
      ctx.fill();

      // Seeds / segments
      ctx.fillStyle = ft.seedColor;
      if (ft.id === "orange" || ft.id === "lemon") {
        ctx.strokeStyle = ft.innerRing;
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * radius * 0.75, Math.sin(a) * radius * 0.75);
          ctx.stroke();
        }
      } else {
        const seedCount = ft.id === "dragonfruit" ? 14 : 8;
        for (let i = 0; i < seedCount; i++) {
          const a = (i * Math.PI * 2) / seedCount + 0.2;
          const dist = radius * (ft.id === "kiwi" ? 0.36 : 0.48);
          ctx.beginPath();
          ctx.ellipse(
            Math.cos(a) * dist,
            Math.sin(a) * dist,
            2.6,
            1.6,
            a,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
    } else {
      // Whole fruit detailing
      if (ft.id === "watermelon") {
        ctx.strokeStyle = ft.rindStripe;
        ctx.lineWidth = 4;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.arc(i * 11, 0, radius * 0.9, -1.1, 1.1);
          ctx.stroke();
        }
      } else if (ft.id === "golden") {
        // Starburst glow
        ctx.strokeStyle = "#fffbeb";
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * radius * 0.78, Math.sin(a) * radius * 0.78);
          ctx.stroke();
        }
      } else if (ft.id === "apple") {
        // Stem + leaf
        ctx.strokeStyle = "#5c3a21";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.85);
        ctx.quadraticCurveTo(4, -radius * 1.18, 9, -radius * 1.24);
        ctx.stroke();

        ctx.fillStyle = "#52b788";
        ctx.beginPath();
        ctx.ellipse(-7, -radius * 1.02, 9, 4.5, -0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gloss highlight
      ctx.beginPath();
      ctx.ellipse(-radius * 0.3, -radius * 0.32, radius * 0.32, radius * 0.16, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBomb(ent, nowSec) {
    ctx.save();
    ctx.translate(ent.x, ent.y);
    ctx.rotate(ent.angle);

    const r = ent.radius;
    // Danger aura
    const pulse = 0.55 + 0.45 * Math.sin(nowSec * 14);
    ctx.beginPath();
    ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(230, 57, 70, ${0.14 + pulse * 0.16})`;
    ctx.fill();

    // Sphere
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 4, 0, 0, r);
    grad.addColorStop(0, "#4b5563");
    grad.addColorStop(0.55, "#1f2937");
    grad.addColorStop(1, "#090d16");
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Red X warning emblem
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(10, 10);
    ctx.moveTo(10, -10);
    ctx.lineTo(-10, 10);
    ctx.stroke();

    // Fuse cap + rope
    ctx.fillStyle = "#6b7280";
    ctx.fillRect(-7, -r - 4, 14, 7);
    ctx.strokeStyle = "#d4a373";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, -r - 4);
    ctx.quadraticCurveTo(10, -r - 18, 18, -r - 14);
    ctx.stroke();

    // Animated spark
    ctx.beginPath();
    ctx.arc(19, -r - 14, 4 + pulse * 4.5, 0, Math.PI * 2);
    ctx.fillStyle = pulse > 0.5 ? "#fde047" : "#fb923c";
    ctx.fill();

    ctx.restore();
  }

  function drawBlade() {
    if (state.blade.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let i = 1; i < state.blade.length; i++) {
      const p0 = state.blade[i - 1];
      const p1 = state.blade[i];
      const ratio = i / state.blade.length;
      const width = Math.max(1.5, ratio * 14 * (p1.life / 0.16));

      ctx.strokeStyle = `rgba(255, 245, 210, ${Math.min(1, ratio * 0.95)})`;
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 14;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Main update & render loop
  let lastTime = performance.now();

  function update(dt) {
    if (state.phase !== "playing") return;

    const timeScale = state.slowMoTimer > 0 ? 0.52 : 1;
    const simDt = dt * timeScale;

    state.elapsed += dt;
    if (state.doubleScoreTimer > 0) {
      state.doubleScoreTimer = Math.max(0, state.doubleScoreTimer - dt);
    }
    if (state.slowMoTimer > 0) {
      state.slowMoTimer = Math.max(0, state.slowMoTimer - dt);
    }
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }
    if (state.flashAlpha > 0) {
      state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.9);
    }

    // Timer for Zen / Arcade
    if (MODE_META[state.mode].duration > 0) {
      state.timeLeft -= dt;
      updateHUD();
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        updateHUD();
        endGame("时间到！干得漂亮！");
        return;
      }
    } else if (state.doubleScoreTimer > 0 || state.slowMoTimer > 0) {
      updateHUD();
    }

    // Combo window
    if (state.comboWindow > 0) {
      state.comboWindow -= dt;
      if (state.comboWindow <= 0) {
        flushCombo();
      }
    }

    // Spawn waves
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnWave();
      const difficulty = Math.min(1, state.elapsed / 70);
      const baseInterval = state.mode === "arcade" ? 1.25 : 1.75;
      state.spawnTimer = Math.max(0.72, baseInterval - difficulty * 0.65) + Math.random() * 0.35;
    }

    // Entities
    for (let i = state.entities.length - 1; i >= 0; i--) {
      const ent = state.entities[i];
      ent.x += ent.vx * simDt;
      ent.y += ent.vy * simDt;
      ent.vy += ent.gravity * simDt;
      ent.angle += ent.vAngle * simDt;

      if (ent.sliced) {
        state.entities.splice(i, 1);
        continue;
      }
      if (ent.y > H + 90 && ent.vy > 0) {
        state.entities.splice(i, 1);
        if (ent.kind === "fruit" && MODE_META[state.mode].hasLives) {
          state.misses += 1;
          audio.playMiss();
          addPopup("漏切 ✕", ent.x, H - 55, "#ff6b6b", 1.05);
          updateHUD();
          if (state.misses >= state.maxMisses) {
            endGame("累计漏切 3 个水果，修行还需继续！");
            return;
          }
        }
      }
    }

    // Halves
    for (let i = state.halves.length - 1; i >= 0; i--) {
      const h = state.halves[i];
      h.x += h.vx * simDt;
      h.y += h.vy * simDt;
      h.vy += h.gravity * simDt;
      h.angle += h.vAngle * simDt;
      if (h.y > H + 110) {
        state.halves.splice(i, 1);
      }
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * simDt;
      p.y += p.vy * simDt;
      p.vy += p.gravity * simDt;
      p.life -= dt;
      p.alpha = Math.max(0, p.life * 1.4);
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // Wall splatters fade gently
    for (let i = state.splatters.length - 1; i >= 0; i--) {
      state.splatters[i].alpha -= dt * 0.035;
      if (state.splatters[i].alpha <= 0.01) state.splatters.splice(i, 1);
    }

    // Popups
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      pop.alpha = Math.max(0, pop.life / pop.maxLife);
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    // Blade decay
    for (let i = state.blade.length - 1; i >= 0; i--) {
      state.blade[i].life -= dt;
      if (state.blade[i].life <= 0) state.blade.splice(i, 1);
    }
  }

  function render(nowMs) {
    ctx.clearRect(0, 0, W, H);
    const nowSec = nowMs / 1000;

    ctx.save();
    if (state.shakeTime > 0) {
      const mag = state.shakePower * (state.shakeTime / 0.45);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Splatters on dojo wall
    for (const s of state.splatters) {
      ctx.save();
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      for (const b of s.blobs) {
        ctx.beginPath();
        ctx.arc(s.x + b.ox, s.y + b.oy, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Sliced halves
    for (const h of state.halves) {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);
      drawFruitBody(h.fruit, h.radius, h.side);
      ctx.restore();
    }

    // Whole fruits & bombs
    for (const ent of state.entities) {
      if (ent.kind === "bomb") {
        drawBomb(ent, nowSec);
      } else {
        ctx.save();
        ctx.translate(ent.x, ent.y);
        ctx.rotate(ent.angle);
        drawFruitBody(ent.fruit, ent.radius, 0);
        ctx.restore();
      }
    }

    // Juice & spark particles
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Blade trail
    drawBlade();

    // Floating popups
    for (const pop of state.popups) {
      ctx.save();
      ctx.globalAlpha = pop.alpha;
      ctx.font = `900 ${Math.round(28 * pop.scale)}px "Microsoft YaHei", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(24, 12, 5, 0.85)";
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    ctx.restore();

    // Screen flash
    if (state.flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = state.flashAlpha;
      ctx.fillStyle = state.flashColor;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render(now);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
