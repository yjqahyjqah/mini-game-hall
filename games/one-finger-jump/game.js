(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const gameShell = document.getElementById("game-shell");
  const audio = new window.JumpAudio();

  // DOM
  const hud = document.getElementById("hud");
  const scoreValEl = document.getElementById("score-val");
  const bestValEl = document.getElementById("best-val");
  const starsValEl = document.getElementById("stars-val");
  const speedValEl = document.getElementById("speed-val");
  const feverFillEl = document.getElementById("fever-fill");
  const feverTextEl = document.getElementById("fever-text");

  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const menuBestEl = document.getElementById("menu-best");

  const overBadgeEl = document.getElementById("over-badge");
  const overTitleEl = document.getElementById("over-title");
  const overReasonEl = document.getElementById("over-reason");
  const overScoreEl = document.getElementById("over-score");
  const overBestEl = document.getElementById("over-best");
  const overStarsEl = document.getElementById("over-stars");
  const overDistEl = document.getElementById("over-dist");

  const btnStart = document.getElementById("btn-start");
  const btnReplay = document.getElementById("btn-replay");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPause = document.getElementById("btn-pause");
  const btnMute = document.getElementById("btn-mute");
  const btnFs = document.getElementById("btn-fs");
  const btnMenuFs = document.getElementById("btn-menu-fs");

  const BEST_KEY = "ofj_best_score";
  const getBest = () => Number(localStorage.getItem(BEST_KEY) || 0);
  const setBest = (v) => localStorage.setItem(BEST_KEY, String(v));
  menuBestEl.textContent = getBest();

  // Viewport
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function fitCards() {
    const availH = Math.max(220, H - 20);
    const availW = Math.max(280, W - 20);
    document.querySelectorAll(".neon-card").forEach((card) => {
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
    requestAnimationFrame(fitCards);
  }
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => {
    setTimeout(resize, 80);
    setTimeout(resize, 260);
  });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
  resize();

  // Fullscreen
  function isFs() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function syncFsUI() {
    const active = isFs();
    if (btnFs) btnFs.textContent = active ? "🗗" : "⛶";
    if (btnMenuFs) btnMenuFs.textContent = active ? "🗗 退出全屏" : "⛶ 全屏模式";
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
    syncFsUI();
  }
  document.addEventListener("fullscreenchange", syncFsUI);
  document.addEventListener("webkitfullscreenchange", syncFsUI);
  btnFs.addEventListener("click", toggleFs);
  btnMenuFs.addEventListener("click", toggleFs);

  // World constants scaled to H
  const groundY = () => Math.round(H * 0.78);
  const unitScale = () => Math.max(0.72, Math.min(1.08, Math.min(W, H) / 560));

  // Background stars & skyline
  const bgStars = Array.from({ length: 55 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.7,
    r: 0.8 + Math.random() * 1.8,
    tw: Math.random() * Math.PI * 2,
  }));
  const buildings = Array.from({ length: 18 }, (_, i) => ({
    x: i * 110,
    w: 58 + (i % 4) * 18,
    h: 70 + ((i * 47) % 150),
  }));

  const state = {
    phase: "menu", // menu | playing | paused | gameover
    score: 0,
    best: getBest(),
    stars: 0,
    starStreak: 0,
    distance: 0,
    baseSpeed: 310,
    speed: 310,
    fever: 0,
    feverTimer: 0,
    shake: 0,
    holding: false,
    holdTime: 0,

    player: {
      x: 130,
      y: 200,
      size: 34,
      vy: 0,
      jumpsLeft: 2,
      grounded: false,
      coyote: 0,
      jumpBuffer: 0,
      rot: 0,
      squashX: 1,
      squashY: 1,
      trail: [],
    },
    platforms: [],
    obstacles: [],
    collectibles: [],
    springs: [],
    particles: [],
    popups: [],
    nextSpawnX: 0,
  };

  function spawnParticles(x, y, color, count = 12, speed = 220) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 40,
        r: 2.2 + Math.random() * 3.8,
        color,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
      });
    }
  }

  function addPopup(text, x, y, color = "#fde047") {
    state.popups.push({ text, x, y, vy: -58, color, life: 0.85, maxLife: 0.85 });
  }

  function resetWorld() {
    const sc = unitScale();
    const gY = groundY();
    const pSize = Math.round(34 * sc);

    state.phase = "playing";
    state.score = 0;
    state.best = getBest();
    state.stars = 0;
    state.starStreak = 0;
    state.distance = 0;
    state.baseSpeed = Math.max(270, Math.min(360, W * 0.38));
    state.speed = state.baseSpeed;
    state.fever = 0;
    state.feverTimer = 0;
    state.shake = 0;
    state.holding = false;
    state.holdTime = 0;

    state.player = {
      x: Math.max(78, Math.min(180, W * 0.2)),
      y: gY - pSize,
      size: pSize,
      vy: 0,
      jumpsLeft: 2,
      grounded: true,
      coyote: 0,
      jumpBuffer: 0,
      rot: 0,
      squashX: 1,
      squashY: 1,
      trail: [],
    };

    state.platforms = [
      { x: -40, y: gY, w: Math.max(W * 0.95, 620), h: 22, color: "#38bdf8" },
    ];
    state.obstacles = [];
    state.collectibles = [];
    state.springs = [];
    state.particles = [];
    state.popups = [];
    state.nextSpawnX = state.platforms[0].x + state.platforms[0].w;

    while (state.nextSpawnX < W + 700) {
      generateSegment();
    }
    updateHUD();
  }

  function generateSegment() {
    const sc = unitScale();
    const gY = groundY();
    const difficulty = Math.min(1, state.distance / 900);

    const gap = (75 + Math.random() * (95 + difficulty * 75)) * sc;
    const platW = (170 + Math.random() * (220 - difficulty * 60)) * sc;
    const maxLift = Math.min(H * 0.28, 130 * sc);
    const prevPlat = state.platforms[state.platforms.length - 1];
    let targetY = gY - Math.random() * maxLift;
    if (prevPlat) {
      const delta = targetY - prevPlat.y;
      const clampStep = 95 * sc;
      if (delta < -clampStep) targetY = prevPlat.y - clampStep;
      if (delta > clampStep) targetY = Math.min(gY, prevPlat.y + clampStep);
    }
    targetY = Math.max(H * 0.38, Math.min(gY + 14, targetY));

    const px = state.nextSpawnX + gap;
    const palette = ["#38bdf8", "#a855f7", "#2dd4bf", "#f472b6"];
    const color = palette[Math.floor(Math.random() * palette.length)];

    state.platforms.push({ x: px, y: targetY, w: platW, h: 20, color });

    // Star arc over gap
    if (Math.random() < 0.72) {
      const midX = state.nextSpawnX + gap * 0.5;
      const arcY = Math.min(prevPlat ? prevPlat.y : gY, targetY) - 64 * sc;
      for (let i = -1; i <= 1; i++) {
        state.collectibles.push({
          x: midX + i * 32 * sc,
          y: arcY + Math.abs(i) * 14 * sc,
          r: 10 * sc,
          taken: false,
          phase: i * 0.6,
        });
      }
    }

    // Spring pad on platform
    let hasSpring = false;
    if (platW > 180 * sc && Math.random() < 0.22) {
      hasSpring = true;
      const sx = px + platW - 52 * sc;
      state.springs.push({
        x: sx,
        y: targetY - 12 * sc,
        w: 34 * sc,
        h: 12 * sc,
        bounce: 0,
      });
      // High bonus stars
      for (let i = 0; i < 3; i++) {
        state.collectibles.push({
          x: sx + 70 * sc + i * 36 * sc,
          y: Math.max(60, targetY - 165 * sc - i * 8),
          r: 11 * sc,
          taken: false,
          phase: i * 0.5,
        });
      }
    }

    // Spike obstacle on wider platform
    if (!hasSpring && platW > 205 * sc && state.distance > 40 && Math.random() < 0.42 + difficulty * 0.22) {
      const spW = 28 * sc;
      const spH = 26 * sc;
      const ox = px + platW * (0.42 + Math.random() * 0.26);
      state.obstacles.push({
        kind: "spike",
        x: ox,
        y: targetY - spH,
        w: spW,
        h: spH,
        smashed: false,
      });
    } else if (platW > 150 * sc && Math.random() < 0.6) {
      // Stars along platform
      const count = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i++) {
        state.collectibles.push({
          x: px + 44 * sc + i * 38 * sc,
          y: targetY - 34 * sc,
          r: 10 * sc,
          taken: false,
          phase: i * 0.5,
        });
      }
    }

    state.nextSpawnX = px + platW;
  }

  function executeJump() {
    const p = state.player;
    const sc = unitScale();
    const jumpVel = -Math.max(500, Math.min(640, H * 1.05)) * (sc < 0.85 ? 0.92 : 1);

    if (p.grounded || p.coyote > 0) {
      p.vy = jumpVel;
      p.grounded = false;
      p.coyote = 0;
      p.jumpsLeft = 1;
      p.squashX = 0.78;
      p.squashY = 1.26;
      state.holding = true;
      state.holdTime = 0;
      audio.playJump(false);
      spawnParticles(p.x + p.size * 0.5, p.y + p.size, "#38bdf8", 10, 160);
      return true;
    }
    if (p.jumpsLeft > 0) {
      p.vy = jumpVel * 0.92;
      p.jumpsLeft = 0;
      p.squashX = 0.76;
      p.squashY = 1.28;
      state.holding = true;
      state.holdTime = 0;
      audio.playJump(true);
      spawnParticles(p.x + p.size * 0.5, p.y + p.size * 0.8, "#f472b6", 14, 210);
      return true;
    }
    return false;
  }

  function triggerJumpInput() {
    if (state.phase === "menu") {
      startGame();
      return;
    }
    if (state.phase !== "playing") return;
    audio.ensure();
    if (!executeJump()) {
      state.player.jumpBuffer = 0.13;
    }
  }

  function releaseJumpInput() {
    state.holding = false;
  }

  function updateHUD() {
    const totalScore = Math.floor(state.score);
    scoreValEl.textContent = totalScore;
    bestValEl.textContent = Math.max(state.best, totalScore);
    starsValEl.textContent = state.stars;
    speedValEl.textContent = `${(state.speed / state.baseSpeed).toFixed(1)}x`;

    const pct = state.feverTimer > 0 ? Math.round((state.feverTimer / 4.2) * 100) : Math.round(state.fever);
    feverFillEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    feverTextEl.textContent = state.feverTimer > 0 ? `🔥 无敌冲刺 ${state.feverTimer.toFixed(1)}s` : `FEVER ${pct}%`;
  }

  function startGame() {
    audio.ensure();
    resetWorld();
    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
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

  function endGame(reason) {
    if (state.phase === "gameover") return;
    state.phase = "gameover";
    audio.playGameOver();

    const finalScore = Math.floor(state.score);
    const prevBest = getBest();
    const isRecord = finalScore > prevBest && finalScore > 0;
    if (isRecord) setBest(finalScore);
    window.GameHallScores?.record({
      gameId: "one-finger-jump",
      gameTitle: "⚡ 一指跳跃",
      score: finalScore,
      detail: `距离 ${Math.floor(state.distance)}m · 星芒 ${state.stars}`,
    });
    const best = Math.max(prevBest, finalScore);

    overBadgeEl.textContent = isRecord ? "🏆 新纪录！" : "挑战结束";
    overBadgeEl.className = isRecord ? "badge record" : "badge danger";
    overTitleEl.textContent = isRecord ? "节奏大师！" : "跃迁中断";
    overReasonEl.textContent = reason;
    overScoreEl.textContent = finalScore;
    overBestEl.textContent = best;
    overStarsEl.textContent = state.stars;
    overDistEl.textContent = `${Math.floor(state.distance)}m`;
    menuBestEl.textContent = best;

    gameoverOverlay.classList.remove("hidden");
    requestAnimationFrame(fitCards);
  }

  // Input listeners
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    triggerJumpInput();
  });
  window.addEventListener("pointerup", releaseJumpInput);
  window.addEventListener("pointercancel", releaseJumpInput);

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp" || e.key.toLowerCase() === "w") {
      e.preventDefault();
      if (e.repeat) return;
      if (state.phase === "gameover") {
        startGame();
      } else {
        triggerJumpInput();
      }
    } else if (e.key.toLowerCase() === "p" || e.code === "Escape") {
      if (state.phase === "playing" || state.phase === "paused") togglePause();
    } else if (e.key.toLowerCase() === "m") {
      const m = audio.toggleMute();
      btnMute.textContent = m ? "🔇" : "🔊";
    } else if (e.key.toLowerCase() === "f") {
      e.preventDefault();
      toggleFs();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp" || e.key.toLowerCase() === "w") {
      releaseJumpInput();
    }
  });

  btnStart.addEventListener("click", startGame);
  btnReplay.addEventListener("click", startGame);
  btnResume.addEventListener("click", togglePause);
  btnPauseRestart.addEventListener("click", startGame);
  btnPause.addEventListener("click", togglePause);
  btnMute.addEventListener("click", () => {
    const m = audio.toggleMute();
    btnMute.textContent = m ? "🔇" : "🔊";
  });

  // Update loop
  function update(dt) {
    if (state.phase !== "playing") return;

    const p = state.player;
    const sc = unitScale();
    const feverMult = state.feverTimer > 0 ? 1.38 : 1;
    const ramp = 1 + Math.min(0.85, state.distance / 1200);
    state.speed = state.baseSpeed * ramp * feverMult;

    const dx = state.speed * dt;
    state.distance += dx / 36;
    state.score += (dx / 18) * (state.feverTimer > 0 ? 2 : 1);

    if (state.feverTimer > 0) {
      state.feverTimer = Math.max(0, state.feverTimer - dt);
      if (state.feverTimer === 0) state.fever = 0;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    // Variable jump height while holding
    let grav = Math.max(1380, H * 2.75);
    if (state.holding && p.vy < 0 && state.holdTime < 0.16) {
      grav *= 0.56;
      state.holdTime += dt;
    }

    const prevBottom = p.y + p.size;
    p.vy += grav * dt;
    p.y += p.vy * dt;

    if (p.coyote > 0) p.coyote = Math.max(0, p.coyote - dt);
    if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

    // Move world left
    state.nextSpawnX -= dx;
    for (const pl of state.platforms) pl.x -= dx;
    for (const ob of state.obstacles) ob.x -= dx;
    for (const c of state.collectibles) c.x -= dx;
    for (const sp of state.springs) {
      sp.x -= dx;
      if (sp.bounce > 0) sp.bounce = Math.max(0, sp.bounce - dt * 5);
    }
    for (const b of buildings) {
      b.x -= dx * 0.18;
      if (b.x + b.w < -40) b.x += buildings.length * 110;
    }

    // Platform collision
    const wasGrounded = p.grounded;
    p.grounded = false;
    for (const pl of state.platforms) {
      const overlapX = p.x + p.size * 0.85 > pl.x && p.x + p.size * 0.15 < pl.x + pl.w;
      const landed = prevBottom <= pl.y + 10 && p.y + p.size >= pl.y && p.vy >= 0;
      if (overlapX && landed) {
        p.y = pl.y - p.size;
        p.vy = 0;
        p.grounded = true;
        p.jumpsLeft = 2;
        p.rot = 0;
        if (!wasGrounded) {
          p.squashX = 1.24;
          p.squashY = 0.78;
          spawnParticles(p.x + p.size * 0.5, pl.y, pl.color, 6, 110);
        }
        break;
      }
    }
    if (wasGrounded && !p.grounded && p.vy >= 0) {
      p.coyote = 0.1;
    }
    if (p.grounded && p.jumpBuffer > 0) {
      p.jumpBuffer = 0;
      executeJump();
    }

    // Rotation & squash recovery
    if (!p.grounded) {
      p.rot += dt * (p.jumpsLeft === 0 ? 11 : 5.5);
    }
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    // Trail
    p.trail.push({ x: p.x + p.size * 0.4, y: p.y + p.size * 0.5, life: 0.24 });
    if (p.trail.length > 22) p.trail.shift();
    for (let i = p.trail.length - 1; i >= 0; i--) {
      p.trail[i].x -= dx;
      p.trail[i].life -= dt;
      if (p.trail[i].life <= 0) p.trail.splice(i, 1);
    }

    // Springs
    for (const sp of state.springs) {
      const hit =
        p.x + p.size > sp.x &&
        p.x < sp.x + sp.w &&
        p.y + p.size >= sp.y - 4 &&
        p.y + p.size <= sp.y + sp.h + 14 &&
        p.vy >= -40;
      if (hit) {
        p.vy = -Math.max(700, H * 1.35);
        p.grounded = false;
        p.jumpsLeft = 1;
        sp.bounce = 1;
        state.score += 20;
        audio.playSpring();
        addPopup("🚀 弹射 +20", sp.x + sp.w * 0.5, sp.y - 16, "#2dd4bf");
        spawnParticles(sp.x + sp.w * 0.5, sp.y, "#2dd4bf", 16, 260);
      }
    }

    // Collectibles
    for (const c of state.collectibles) {
      if (c.taken) continue;
      const dist = Math.hypot(p.x + p.size * 0.5 - c.x, p.y + p.size * 0.5 - c.y);
      if (dist < p.size * 0.68 + c.r) {
        c.taken = true;
        state.stars += 1;
        state.starStreak += 1;
        const pts = state.feverTimer > 0 ? 20 : 10;
        state.score += pts;
        audio.playStar(state.starStreak);
        spawnParticles(c.x, c.y, "#fde047", 10, 180);
        if (state.feverTimer <= 0) {
          state.fever = Math.min(100, state.fever + 12.5);
          if (state.fever >= 100) {
            state.feverTimer = 4.2;
            state.shake = 0.22;
            audio.playFever();
            addPopup("🔥 FEVER 无敌冲刺!", p.x + 30, p.y - 26, "#f472b6");
          }
        }
      }
    }

    // Obstacles
    for (const ob of state.obstacles) {
      if (ob.smashed) continue;
      const pad = 6 * sc;
      const hit =
        p.x + p.size - pad > ob.x + pad &&
        p.x + pad < ob.x + ob.w - pad &&
        p.y + p.size - pad > ob.y + pad &&
        p.y + pad < ob.y + ob.h;
      if (hit) {
        if (state.feverTimer > 0) {
          ob.smashed = true;
          state.score += 30;
          state.shake = 0.14;
          audio.playSmash();
          addPopup("💥 粉碎 +30", ob.x, ob.y - 12, "#fb7185");
          spawnParticles(ob.x + ob.w * 0.5, ob.y + ob.h * 0.5, "#fb7185", 18, 300);
        } else {
          state.shake = 0.35;
          spawnParticles(p.x + p.size * 0.5, p.y + p.size * 0.5, "#f43f5e", 26, 320);
          endGame("撞上了霓虹尖刺！");
          return;
        }
      }
    }

    // Fall off bottom
    if (p.y > H + 70) {
      endGame("坠入了霓虹深渊！");
      return;
    }

    // Spawn ahead & cleanup behind
    while (state.nextSpawnX < W + 700) generateSegment();
    state.platforms = state.platforms.filter((pl) => pl.x + pl.w > -120);
    state.obstacles = state.obstacles.filter((ob) => ob.x + ob.w > -80 && !ob.smashed);
    state.collectibles = state.collectibles.filter((c) => c.x + c.r > -60 && !c.taken);
    state.springs = state.springs.filter((sp) => sp.x + sp.w > -80);

    // Particles & popups
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 420 * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    updateHUD();
  }

  function render(nowMs) {
    const t = nowMs / 1000;
    ctx.clearRect(0, 0, W, H);

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#050816");
    sky.addColorStop(0.65, "#0f172a");
    sky.addColorStop(1, "#1e1b4b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Twinkling stars
    for (const s of bgStars) {
      const alpha = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2 + s.tw));
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Parallax neon skyline
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    for (const b of buildings) {
      ctx.fillRect(b.x, H - b.h, b.w, b.h);
      ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
      ctx.fillRect(b.x + 8, H - b.h + 10, b.w - 16, 4);
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    }

    ctx.save();
    if (state.shake > 0) {
      const m = 12 * (state.shake / 0.35);
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    // Platforms
    for (const pl of state.platforms) {
      ctx.save();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      ctx.fillStyle = pl.color;
      ctx.shadowColor = pl.color;
      ctx.shadowBlur = 12;
      ctx.fillRect(pl.x, pl.y, pl.w, 5);
      ctx.restore();
    }

    // Springs
    for (const sp of state.springs) {
      ctx.save();
      const lift = sp.bounce * 8;
      ctx.fillStyle = "#2dd4bf";
      ctx.shadowColor = "#2dd4bf";
      ctx.shadowBlur = 12;
      ctx.fillRect(sp.x, sp.y - lift, sp.w, sp.h + lift * 0.5);
      ctx.restore();
    }

    // Spikes
    for (const ob of state.obstacles) {
      ctx.save();
      ctx.fillStyle = "#f43f5e";
      ctx.shadowColor = "#f43f5e";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(ob.x, ob.y + ob.h);
      ctx.lineTo(ob.x + ob.w * 0.5, ob.y);
      ctx.lineTo(ob.x + ob.w, ob.y + ob.h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Collectibles (Stars)
    for (const c of state.collectibles) {
      const bob = Math.sin(t * 5 + c.phase) * 4;
      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.rotate(t * 2.4 + c.phase);
      ctx.fillStyle = "#fde047";
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * c.r, Math.sin(a) * c.r);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * c.r * 0.42, Math.sin(a + Math.PI / 4) * c.r * 0.42);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Player trail
    const p = state.player;
    for (let i = 1; i < p.trail.length; i++) {
      const a = p.trail[i - 1];
      const b = p.trail[i];
      const ratio = i / p.trail.length;
      ctx.strokeStyle =
        state.feverTimer > 0
          ? `hsla(${(nowMs * 0.4 + i * 18) % 360}, 95%, 65%, ${ratio * 0.85})`
          : `rgba(56, 189, 248, ${ratio * 0.7})`;
      ctx.lineWidth = Math.max(2, p.size * 0.45 * ratio);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Player cube runner
    ctx.save();
    ctx.translate(p.x + p.size * 0.5, p.y + p.size * 0.5);
    ctx.rotate(p.rot);
    ctx.scale(p.squashX, p.squashY);

    const isFever = state.feverTimer > 0;
    ctx.fillStyle = isFever ? `hsl(${(nowMs * 0.35) % 360}, 95%, 62%)` : "#38bdf8";
    ctx.shadowColor = isFever ? "#f472b6" : "#38bdf8";
    ctx.shadowBlur = isFever ? 24 : 16;
    const hs = p.size * 0.5;
    ctx.beginPath();
    ctx.roundRect(-hs, -hs, p.size, p.size, 8);
    ctx.fill();

    // Cute glowing visor/eyes
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#070b18";
    ctx.fillRect(-hs * 0.1, -hs * 0.45, hs * 0.82, hs * 0.45);
    ctx.fillStyle = "#fde047";
    ctx.fillRect(hs * 0.15, -hs * 0.35, hs * 0.2, hs * 0.24);
    ctx.fillRect(hs * 0.46, -hs * 0.35, hs * 0.2, hs * 0.24);
    ctx.restore();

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
      ctx.font = '800 18px "Microsoft YaHei", sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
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
  requestAnimationFrame(loop);
})();
