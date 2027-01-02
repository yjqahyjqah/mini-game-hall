(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const gameShell = document.getElementById("game-shell");
  const audio = new window.MotoAudio();

  // DOM
  const hud = document.getElementById("hud");
  const touchControls = document.getElementById("touch-controls");
  const speedValEl = document.getElementById("speed-val");
  const trackPillEl = document.getElementById("track-pill");
  const scoreValEl = document.getElementById("score-val");
  const nitroFillEl = document.getElementById("nitro-fill");
  const nitroTextEl = document.getElementById("nitro-text");
  const progressFillEl = document.getElementById("progress-fill");
  const distValEl = document.getElementById("dist-val");
  const timeValEl = document.getElementById("time-val");

  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const overOverlay = document.getElementById("over-overlay");
  const overBadgeEl = document.getElementById("over-badge");
  const overTitleEl = document.getElementById("over-title");
  const overSubEl = document.getElementById("over-sub");
  const overScoreEl = document.getElementById("over-score");
  const overBestEl = document.getElementById("over-best");
  const overDistEl = document.getElementById("over-dist");
  const overNearEl = document.getElementById("over-near");

  const btnFs = document.getElementById("btn-fs");
  const btnMenuFs = document.getElementById("btn-menu-fs");
  const btnMute = document.getElementById("btn-mute");
  const btnPause = document.getElementById("btn-pause");

  // 4 Seasonal Street Scenery Tracks
  const SEASONS = {
    spring: {
      id: "spring",
      label: "🌸 春 · 樱花大道",
      skyTop: "#60a5fa",
      skyBot: "#fbcfe8",
      sunColor: "#fff7ed",
      hillColor: "#6ee7b7",
      hillColor2: "#34d399",
      groundA: "#86efac",
      groundB: "#4ade80",
      roadA: "#475569",
      roadB: "#334155",
      rumbleA: "#f472b6",
      rumbleB: "#ffffff",
      laneColor: "#fef08a",
      propType: "sakura",
      weather: "petal",
      curveAmp: 0.95,
      grip: 1.0,
      trafficRate: 1.0,
    },
    summer: {
      id: "summer",
      label: "☀️ 夏 · 椰风海滨",
      skyTop: "#0284c7",
      skyBot: "#7dd3fc",
      sunColor: "#fde047",
      hillColor: "#0ea5e9",
      hillColor2: "#0369a1",
      groundA: "#fde68a",
      groundB: "#fcd34d",
      roadA: "#3f3f46",
      roadB: "#27272a",
      rumbleA: "#ef4444",
      rumbleB: "#ffffff",
      laneColor: "#ffffff",
      propType: "palm",
      weather: "sparkle",
      curveAmp: 1.15,
      grip: 1.0,
      trafficRate: 1.15,
    },
    autumn: {
      id: "autumn",
      label: "🍁 秋 · 枫林夕照",
      skyTop: "#7c2d12",
      skyBot: "#fdba74",
      sunColor: "#fed7aa",
      hillColor: "#b45309",
      hillColor2: "#92400e",
      groundA: "#d97706",
      groundB: "#b45309",
      roadA: "#3b3736",
      roadB: "#292524",
      rumbleA: "#f59e0b",
      rumbleB: "#fef3c7",
      laneColor: "#fde68a",
      propType: "maple",
      weather: "leaf",
      curveAmp: 1.45,
      grip: 0.95,
      trafficRate: 1.2,
    },
    winter: {
      id: "winter",
      label: "❄️ 冬 · 霓虹雪夜",
      skyTop: "#090d24",
      skyBot: "#1e3a8a",
      sunColor: "#e0f2fe",
      hillColor: "#1e293b",
      hillColor2: "#0f172a",
      groundA: "#e2e8f0",
      groundB: "#cbd5e1",
      roadA: "#1e293b",
      roadB: "#0f172a",
      rumbleA: "#38bdf8",
      rumbleB: "#f472b6",
      laneColor: "#7dd3fc",
      propType: "pine",
      weather: "snow",
      curveAmp: 1.35,
      grip: 0.82,
      trafficRate: 1.25,
    },
  };

  const TRACK_LENGTH = 3000; // meters
  const getBest = (id) => Number(localStorage.getItem(`moto_best_${id}`) || 0);
  const setBest = (id, v) => localStorage.setItem(`moto_best_${id}`, String(v));

  function refreshMenuBests() {
    Object.keys(SEASONS).forEach((k) => {
      const el = document.getElementById(`best-${k}`);
      if (el) el.textContent = getBest(k);
    });
  }
  refreshMenuBests();

  // Viewport & auto-fit
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function fitCards() {
    const availH = Math.max(220, H - 18);
    const availW = Math.max(280, W - 18);
    document.querySelectorAll(".race-card").forEach((card) => {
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

  // Controls
  const input = { left: false, right: false, brake: false, nitro: false };
  window.addEventListener("keydown", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") input.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") input.right = true;
    if (e.code === "ArrowDown" || e.code === "KeyS") input.brake = true;
    if (e.code === "Space" || e.code === "ShiftLeft") {
      if (state.phase === "playing") e.preventDefault();
      input.nitro = true;
    }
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
  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") input.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") input.right = false;
    if (e.code === "ArrowDown" || e.code === "KeyS") input.brake = false;
    if (e.code === "Space" || e.code === "ShiftLeft") input.nitro = false;
  });

  function bindTouchBtn(id, key) {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (e) => { e.preventDefault(); input[key] = true; el.classList.add("pressed"); audio.ensure(); };
    const off = (e) => { e.preventDefault(); input[key] = false; el.classList.remove("pressed"); };
    el.addEventListener("pointerdown", on);
    el.addEventListener("pointerup", off);
    el.addEventListener("pointercancel", off);
    el.addEventListener("pointerleave", off);
  }
  bindTouchBtn("touch-left", "left");
  bindTouchBtn("touch-right", "right");
  bindTouchBtn("touch-brake", "brake");
  bindTouchBtn("touch-nitro", "nitro");

  // Ambient weather particles
  const weather = Array.from({ length: 42 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.14,
    vy: 0.12 + Math.random() * 0.24,
    s: 3 + Math.random() * 4.5,
    rot: Math.random() * Math.PI * 2,
  }));

  const state = {
    phase: "menu", // menu | playing | paused | gameover
    season: SEASONS.spring,
    dist: 0,
    speed: 0, // km/h (0..320)
    playerX: 0, // -1.25 .. 1.25 (-1..1 is road)
    lean: 0,
    score: 0,
    nitro: 35,
    nitroActive: false,
    timeLeft: 45,
    nextCheckpoint: 1000,
    nearMisses: 0,
    invuln: 0,
    shake: 0,
    traffic: [],
    pickups: [],
    popups: [],
    spawnTrafficCd: 0.8,
    spawnPickupCd: 1.5,
  };

  function addPopup(text, x, y, color = "#fde047") {
    state.popups.push({ text, x, y, vy: -52, color, life: 0.95, maxLife: 0.95 });
  }

  function roadCurveAt(d) {
    const amp = state.season.curveAmp;
    return (
      Math.sin(d * 0.0085) * 0.58 * amp +
      Math.sin(d * 0.021 + 1.4) * 0.35 * amp
    );
  }

  function startRace(seasonId) {
    audio.ensure();
    state.season = SEASONS[seasonId] || SEASONS.spring;
    state.phase = "playing";
    state.dist = 0;
    state.speed = 90;
    state.playerX = 0;
    state.lean = 0;
    state.score = 0;
    state.nitro = 40;
    state.nitroActive = false;
    state.timeLeft = 45;
    state.nextCheckpoint = 1000;
    state.nearMisses = 0;
    state.invuln = 0;
    state.shake = 0;
    state.traffic = [];
    state.pickups = [];
    state.popups = [];
    state.spawnTrafficCd = 0.9;
    state.spawnPickupCd = 1.4;

    trackPillEl.textContent = state.season.label;
    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    overOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    touchControls.classList.remove("hidden");
    updateHUD();
  }

  function togglePause() {
    if (state.phase === "playing") {
      state.phase = "paused";
      audio.stopEngine();
      pauseOverlay.classList.remove("hidden");
      requestAnimationFrame(fitCards);
    } else if (state.phase === "paused") {
      state.phase = "playing";
      pauseOverlay.classList.add("hidden");
      lastTime = performance.now();
    }
  }

  function finishRace(won) {
    if (state.phase === "gameover") return;
    state.phase = "gameover";
    audio.stopEngine();
    if (won) {
      state.score += Math.round(state.timeLeft * 25);
      audio.playFinish();
    } else {
      audio.playCrash();
    }

    const total = Math.floor(state.score);
    const prev = getBest(state.season.id);
    const isRec = total > prev && total > 0;
    if (isRec) setBest(state.season.id, total);
    window.GameHallScores?.record({
      gameId: "moto-racer",
      gameTitle: "🏍️ 四季狂飙摩托",
      score: total,
      detail: `${state.season.label} · ${won ? "完赛" : `${Math.floor(state.dist)}m`} · 超车 ${state.nearMisses}`,
    });
    const best = Math.max(prev, total);
    refreshMenuBests();

    overBadgeEl.textContent = won ? (isRec ? "🏆 赛道新纪录！" : "🏁 完赛胜利") : "⏱️ 时间耗尽";
    overTitleEl.textContent = won ? "成功冲过终点线！" : "差一点就到终点！";
    overSubEl.textContent = state.season.label;
    overScoreEl.textContent = total;
    overBestEl.textContent = best;
    overDistEl.textContent = `${Math.min(TRACK_LENGTH, Math.floor(state.dist))}m`;
    overNearEl.textContent = state.nearMisses;

    overOverlay.classList.remove("hidden");
    requestAnimationFrame(fitCards);
  }

  function updateHUD() {
    speedValEl.textContent = Math.round(state.speed);
    scoreValEl.textContent = Math.floor(state.score);
    nitroFillEl.style.width = `${Math.round(state.nitro)}%`;
    nitroTextEl.textContent = state.nitroActive ? "🔥 氮气狂飙中!" : `🔥 NITRO ${Math.round(state.nitro)}%`;
    const pct = Math.min(100, (state.dist / TRACK_LENGTH) * 100);
    progressFillEl.style.width = `${pct}%`;
    distValEl.textContent = `${Math.min(TRACK_LENGTH, Math.floor(state.dist))} / ${TRACK_LENGTH}m`;
    timeValEl.textContent = `⏱️ ${state.timeLeft.toFixed(1)}s`;
    timeValEl.classList.toggle("urgent", state.timeLeft <= 8);
  }

  // Menu bindings
  document.querySelectorAll(".season-btn").forEach((b) => {
    b.addEventListener("click", () => startRace(b.dataset.season));
  });
  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-pause-restart").addEventListener("click", () => startRace(state.season.id));
  document.getElementById("btn-pause-menu").addEventListener("click", () => {
    state.phase = "menu";
    audio.stopEngine();
    pauseOverlay.classList.add("hidden");
    hud.classList.add("hidden");
    touchControls.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
    requestAnimationFrame(fitCards);
  });
  document.getElementById("btn-replay").addEventListener("click", () => startRace(state.season.id));
  document.getElementById("btn-over-menu").addEventListener("click", () => {
    state.phase = "menu";
    overOverlay.classList.add("hidden");
    hud.classList.add("hidden");
    touchControls.classList.add("hidden");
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
    // Weather
    for (const p of weather) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 1.8;
      if (p.y > 1) { p.y = -0.05; p.x = Math.random(); }
      if (p.x < 0) p.x = 1;
      if (p.x > 1) p.x = 0;
    }

    if (state.phase !== "playing") return;

    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    // Timer
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateHUD();
      finishRace(false);
      return;
    }

    // Nitro
    const wantsNitro = input.nitro && state.nitro > 4;
    if (wantsNitro && !state.nitroActive) audio.playNitro();
    state.nitroActive = wantsNitro;
    if (state.nitroActive) {
      state.nitro = Math.max(0, state.nitro - dt * 28);
    } else {
      state.nitro = Math.min(100, state.nitro + dt * 2.5);
    }

    // Speed & off-road drag
    const offRoad = Math.abs(state.playerX) > 1.02;
    const maxSpd = state.nitroActive ? 320 : offRoad ? 140 : 235;
    if (input.brake) {
      state.speed = Math.max(60, state.speed - 220 * dt);
    } else if (state.speed < maxSpd) {
      state.speed = Math.min(maxSpd, state.speed + (state.nitroActive ? 185 : 88) * dt);
    } else {
      state.speed = Math.max(maxSpd, state.speed - 140 * dt);
    }

    const metersPerSec = state.speed / 3.6;
    state.dist += metersPerSec * dt;
    state.score += metersPerSec * dt * (state.nitroActive ? 2.2 : 1.0);
    audio.updateEngine(state.speed / 320, state.nitroActive);

    // Steering + road curve centrifugal push
    const curve = roadCurveAt(state.dist);
    const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const steerPower = 1.68 * state.season.grip;
    state.playerX += steerDir * steerPower * dt;
    state.playerX -= curve * (state.speed / 240) * 0.42 * dt;
    state.playerX = Math.max(-1.32, Math.min(1.32, state.playerX));

    const targetLean = steerDir * 0.32 - curve * 0.08;
    state.lean += (targetLean - state.lean) * Math.min(1, dt * 10);

    // Checkpoint & Finish
    if (state.dist >= state.nextCheckpoint && state.nextCheckpoint < TRACK_LENGTH) {
      state.timeLeft += 18;
      state.score += 300;
      audio.playCheckpoint();
      addPopup("🏁 检查点 +18s!", W * 0.5, H * 0.38, "#4ade80");
      state.nextCheckpoint += 1000;
    }
    if (state.dist >= TRACK_LENGTH) {
      finishRace(true);
      return;
    }

    // Spawn street traffic
    state.spawnTrafficCd -= dt * state.season.trafficRate;
    if (state.spawnTrafficCd <= 0) {
      const lanes = [-0.62, 0, 0.62];
      const lane = lanes[Math.floor(Math.random() * lanes.length)];
      const colors = ["#ef4444", "#eab308", "#3b82f6", "#10b981", "#f8fafc", "#a855f7"];
      state.traffic.push({
        z: 1.0, // 1.0 = horizon, 0 = player
        lane,
        speed: 75 + Math.random() * 55,
        color: colors[Math.floor(Math.random() * colors.length)],
        passed: false,
      });
      state.spawnTrafficCd = Math.max(0.55, 1.35 - (state.speed / 320) * 0.5) + Math.random() * 0.45;
    }

    // Spawn pickups
    state.spawnPickupCd -= dt;
    if (state.spawnPickupCd <= 0) {
      const isNitro = Math.random() < 0.45;
      state.pickups.push({
        z: 1.0,
        lane: (Math.random() - 0.5) * 1.4,
        kind: isNitro ? "nitro" : "coin",
        taken: false,
      });
      state.spawnPickupCd = 1.4 + Math.random() * 1.2;
    }

    // Advance traffic
    for (let i = state.traffic.length - 1; i >= 0; i--) {
      const car = state.traffic[i];
      const relSpd = Math.max(30, state.speed - car.speed);
      car.z -= (relSpd / 280) * dt * 0.65;

      // Collision / Near miss zone near player (z in 0.04..0.11)
      if (!car.passed && car.z < 0.11 && car.z > 0.03) {
        const dx = Math.abs(car.lane - state.playerX);
        if (dx < 0.25 && state.invuln <= 0) {
          car.passed = true;
          state.speed = Math.max(70, state.speed * 0.45);
          state.invuln = 1.1;
          state.shake = 0.35;
          audio.playCrash();
          addPopup("💥 碰撞减速!", W * 0.5, H * 0.58, "#fb7185");
        } else if (dx < 0.48 && dx >= 0.25) {
          car.passed = true;
          state.nearMisses += 1;
          state.score += 120;
          state.nitro = Math.min(100, state.nitro + 22);
          audio.playNearMiss();
          addPopup("⚡ 擦肩超车 +120!", W * 0.5, H * 0.52, "#fde047");
        }
      }
      if (car.z < -0.08) state.traffic.splice(i, 1);
    }

    // Advance pickups
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pk = state.pickups[i];
      pk.z -= (state.speed / 280) * dt * 0.65;
      if (!pk.taken && pk.z < 0.11 && pk.z > 0.02 && Math.abs(pk.lane - state.playerX) < 0.32) {
        pk.taken = true;
        audio.playPickup();
        if (pk.kind === "nitro") {
          state.nitro = Math.min(100, state.nitro + 35);
          addPopup("🔥 氮气 +35%", W * 0.5, H * 0.55, "#fb923c");
        } else {
          state.score += 100;
          addPopup("🪙 +100", W * 0.5, H * 0.55, "#fde047");
        }
      }
      if (pk.z < -0.05 || pk.taken) state.pickups.splice(i, 1);
    }

    // Popups
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    updateHUD();
  }

  // Draw street-side seasonal scenery prop
  function drawSceneryProp(type, x, y, scale) {
    if (scale < 0.05) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (type === "sakura") {
      // Trunk + pink blossom canopy + lantern
      ctx.fillStyle = "#5c3a21";
      ctx.fillRect(-7, -75, 14, 75);
      ctx.fillStyle = "#f9a8d4";
      ctx.beginPath();
      ctx.arc(0, -88, 36, 0, Math.PI * 2);
      ctx.arc(-24, -74, 24, 0, Math.PI * 2);
      ctx.arc(24, -74, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f472b6";
      ctx.beginPath();
      ctx.arc(-10, -96, 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === "palm") {
      // Curved coastal palm tree
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(10, -55, 2, -105);
      ctx.stroke();
      ctx.fillStyle = "#16a34a";
      for (let a = -2.2; a <= 0.6; a += 0.65) {
        ctx.save();
        ctx.translate(2, -105);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(24, 0, 28, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (type === "maple") {
      // Autumn red-gold maple + vintage streetlamp
      ctx.fillStyle = "#451a03";
      ctx.fillRect(-6, -72, 12, 72);
      ctx.fillStyle = "#ea580c";
      ctx.beginPath();
      ctx.arc(0, -86, 34, 0, Math.PI * 2);
      ctx.arc(-22, -70, 22, 0, Math.PI * 2);
      ctx.arc(22, -70, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(10, -94, 18, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Winter snow-covered pine + neon lamppost
      ctx.fillStyle = "#334155";
      ctx.fillRect(-5, -20, 10, 20);
      ctx.fillStyle = "#0f766e";
      for (let i = 0; i < 3; i++) {
        const yy = -18 - i * 28;
        const ww = 34 - i * 8;
        ctx.beginPath();
        ctx.moveTo(0, yy - 34);
        ctx.lineTo(-ww, yy);
        ctx.lineTo(ww, yy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.moveTo(0, yy - 34);
        ctx.lineTo(-ww * 0.48, yy - 16);
        ctx.lineTo(ww * 0.48, yy - 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#0f766e";
      }
      // Neon star on top
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(0, -108, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawTrafficCar(car, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-30, -34, 60, 32, 7);
    ctx.fill();

    // Roof / windshield
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(-22, -52, 44, 22, 6);
    ctx.fill();

    // Tail lights
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-26, -24, 11, 7);
    ctx.fillRect(15, -24, 11, 7);

    // Wheels
    ctx.fillStyle = "#090d16";
    ctx.fillRect(-26, -6, 12, 8);
    ctx.fillRect(14, -6, 12, 8);
    ctx.restore();
  }

  function drawPlayerMoto(nowSec) {
    if (state.invuln > 0 && Math.floor(nowSec * 14) % 2 === 0) return;
    const baseY = H - Math.max(54, H * 0.12);
    const baseX = W * 0.5;
    const sc = Math.max(0.75, Math.min(1.15, Math.min(W, H) / 560));

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.scale(sc, sc);
    ctx.rotate(state.lean);

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 18, 28, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nitro exhaust flames
    if (state.nitroActive) {
      ctx.fillStyle = "#38bdf8";
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(-14, 12);
      ctx.lineTo(-8, 12);
      ctx.lineTo(-11, 36 + Math.sin(nowSec * 45) * 8);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8, 12);
      ctx.lineTo(14, 12);
      ctx.lineTo(11, 36 + Math.cos(nowSec * 45) * 8);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Rear tire
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.roundRect(-10, -8, 20, 30, 8);
    ctx.fill();

    // Fairing & body
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.moveTo(-18, 4);
    ctx.lineTo(18, 4);
    ctx.lineTo(12, -26);
    ctx.lineTo(-12, -26);
    ctx.closePath();
    ctx.fill();

    // Tail brake light
    ctx.fillStyle = input.brake ? "#ff2a55" : "#fca5a5";
    ctx.shadowColor = "#ef4444";
    ctx.shadowBlur = input.brake ? 18 : 6;
    ctx.fillRect(-9, -4, 18, 5);
    ctx.shadowBlur = 0;

    // Rider jacket & helmet
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(-15, -46, 30, 26, 10);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(0, -54, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-8, -58, 16, 6);

    ctx.restore();
  }

  function render(nowMs) {
    const nowSec = nowMs / 1000;
    const S = state.season;
    const horizonY = Math.round(H * 0.44);

    ctx.save();
    if (state.shake > 0) {
      const m = 10 * (state.shake / 0.35);
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, S.skyTop);
    sky.addColorStop(1, S.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizonY + 2);

    // Sun / Moon
    ctx.fillStyle = S.sunColor;
    ctx.beginPath();
    ctx.arc(W * 0.78, horizonY * 0.38, Math.min(34, H * 0.065), 0, Math.PI * 2);
    ctx.fill();

    // Parallax hills / winter skyline
    const curveShift = roadCurveAt(state.dist) * 34;
    if (S.id === "winter") {
      ctx.fillStyle = S.hillColor;
      for (let i = 0; i < 14; i++) {
        const bx = ((i * 95 - curveShift * 0.6) % (W + 120) + (W + 120)) % (W + 120) - 60;
        const bh = 42 + ((i * 37) % 72);
        ctx.fillRect(bx, horizonY - bh, 54, bh);
        ctx.fillStyle = "rgba(253, 224, 71, 0.38)";
        ctx.fillRect(bx + 10, horizonY - bh + 12, 8, 8);
        ctx.fillRect(bx + 30, horizonY - bh + 26, 8, 8);
        ctx.fillStyle = S.hillColor;
      }
    } else {
      ctx.fillStyle = S.hillColor;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      for (let x = 0; x <= W; x += 40) {
        const y = horizonY - 28 - Math.sin((x + curveShift) * 0.008) * 24 - Math.cos((x + curveShift) * 0.017) * 12;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, horizonY);
      ctx.closePath();
      ctx.fill();
    }

    // Smooth Eye-Friendly Pseudo-3D Road (zero strobing horizontal stripes!)
    const roadH = H - horizonY;
    const strips = 48;
    const curve = roadCurveAt(state.dist);

    const project = (zNorm, laneOffset) => {
      // zNorm: 0 (near bottom) -> 1 (horizon)
      const inv = 1 - zNorm; // 1 at bottom, 0 at horizon
      const persp = Math.pow(inv, 1.75);
      const y = horizonY + persp * roadH;
      const halfRoad = (W * 0.06) + persp * (W * 0.48);
      const curveOffset = Math.pow(zNorm, 2) * curve * W * 0.28;
      const centerX = W * 0.5 + curveOffset - state.playerX * halfRoad * 0.92;
      return { x: centerX + laneOffset * halfRoad, y, halfRoad, scale: 0.14 + persp * 1.15 };
    };

    // 1. Continuous smooth ground gradient (no alternating stripes)
    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    groundGrad.addColorStop(0, S.groundB);
    groundGrad.addColorStop(1, S.groundA);
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, W, roadH + 2);

    // Precompute road spine points from horizon to bottom
    const pts = [];
    for (let i = 0; i <= strips; i++) {
      pts.push(project(i / strips, 0));
    }

    // 2. Smooth continuous road shoulder / curb (solid, non-flashing)
    ctx.fillStyle = S.rumbleA;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    for (let i = strips; i >= 0; i--) {
      const p = pts[i];
      if (i === strips) ctx.moveTo(p.x - p.halfRoad * 1.07, p.y);
      else ctx.lineTo(p.x - p.halfRoad * 1.07, p.y);
    }
    for (let i = 0; i <= strips; i++) {
      const p = pts[i];
      ctx.lineTo(p.x + p.halfRoad * 1.07, p.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // 3. Smooth continuous asphalt road polygon (single depth gradient, zero banding)
    const roadGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    roadGrad.addColorStop(0, S.roadB);
    roadGrad.addColorStop(1, S.roadA);
    ctx.fillStyle = roadGrad;
    ctx.beginPath();
    for (let i = strips; i >= 0; i--) {
      const p = pts[i];
      if (i === strips) ctx.moveTo(p.x - p.halfRoad, p.y);
      else ctx.lineTo(p.x - p.halfRoad, p.y);
    }
    for (let i = 0; i <= strips; i++) {
      const p = pts[i];
      ctx.lineTo(p.x + p.halfRoad, p.y);
    }
    ctx.closePath();
    ctx.fill();

    // 4. Crisp solid outer white road edge lines
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = 2;
    [-0.96, 0.96].forEach((edge) => {
      ctx.beginPath();
      for (let i = strips; i >= 0; i--) {
        const p = pts[i];
        const ex = p.x + edge * p.halfRoad;
        if (i === strips) ctx.moveTo(ex, p.y);
        else ctx.lineTo(ex, p.y);
      }
      ctx.stroke();
    });

    // 5. Smoothly gliding dashed lane markers (world-space continuous, zero strobe)
    const dashSpacing = 28;
    const dashLen = 11;
    const firstDash = Math.floor(state.dist / dashSpacing);
    ctx.fillStyle = S.laneColor;
    ctx.globalAlpha = 0.65;
    for (let k = 0; k < 12; k++) {
      const dNear = (firstDash + k) * dashSpacing - state.dist;
      const dFar = dNear + dashLen;
      const zNear = Math.max(0.01, Math.min(0.96, dNear / 320));
      const zFar = Math.max(0.01, Math.min(0.96, dFar / 320));
      if (zFar <= zNear + 0.004) continue;
      const pn = project(zNear, 0);
      const pf = project(zFar, 0);
      [-0.33, 0.33].forEach((ln) => {
        const lx1 = pn.x + ln * pn.halfRoad;
        const lx2 = pf.x + ln * pf.halfRoad;
        const lw1 = Math.max(1.5, pn.halfRoad * 0.018);
        const lw2 = Math.max(1, pf.halfRoad * 0.018);
        ctx.beginPath();
        ctx.moveTo(lx2 - lw2, pf.y);
        ctx.lineTo(lx2 + lw2, pf.y);
        ctx.lineTo(lx1 + lw1, pn.y);
        ctx.lineTo(lx1 - lw1, pn.y);
        ctx.closePath();
        ctx.fill();
      });
    }
    ctx.globalAlpha = 1;

    // Collect depth-sorted objects (scenery + traffic + pickups)
    const drawList = [];

    // Roadside seasonal scenery spaced along road
    const propSpacing = 24;
    const firstProp = Math.floor(state.dist / propSpacing);
    for (let k = 0; k < 14; k++) {
      const worldD = (firstProp + k) * propSpacing;
      const dz = (worldD - state.dist) / 320;
      if (dz <= 0.02 || dz >= 0.98) continue;
      const pLeft = project(dz, -1.48);
      const pRight = project(dz, 1.48);
      drawList.push({ z: dz, fn: () => drawSceneryProp(S.propType, pLeft.x, pLeft.y, pLeft.scale * 0.95) });
      drawList.push({ z: dz, fn: () => drawSceneryProp(S.propType, pRight.x, pRight.y, pRight.scale * 0.95) });
    }

    // Pickups
    for (const pk of state.pickups) {
      if (pk.z <= 0.01 || pk.z >= 0.99) continue;
      const pr = project(pk.z, pk.lane);
      drawList.push({
        z: pk.z,
        fn: () => {
          ctx.save();
          ctx.translate(pr.x, pr.y - 14 * pr.scale);
          ctx.font = `${Math.round(26 * pr.scale)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(pk.kind === "nitro" ? "🔥" : "🪙", 0, 0);
          ctx.restore();
        },
      });
    }

    // Traffic cars
    for (const car of state.traffic) {
      if (car.z <= 0.01 || car.z >= 0.99) continue;
      const pr = project(car.z, car.lane);
      drawList.push({ z: car.z, fn: () => drawTrafficCar(car, pr.x, pr.y, pr.scale * 0.85) });
    }

    // Render far to near
    drawList.sort((a, b) => b.z - a.z);
    for (const item of drawList) item.fn();

    // Player motorcycle
    if (state.phase === "playing" || state.phase === "paused") {
      drawPlayerMoto(nowSec);
    }

    // Weather particles (petals, sparkles, autumn leaves, snow)
    for (const wp of weather) {
      ctx.save();
      ctx.translate(wp.x * W, wp.y * H);
      ctx.rotate(wp.rot);
      if (S.weather === "petal") {
        ctx.fillStyle = "rgba(251, 207, 232, 0.85)";
        ctx.beginPath();
        ctx.ellipse(0, 0, wp.s, wp.s * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (S.weather === "leaf") {
        ctx.fillStyle = "rgba(234, 88, 12, 0.85)";
        ctx.beginPath();
        ctx.ellipse(0, 0, wp.s * 1.15, wp.s * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (S.weather === "snow") {
        ctx.fillStyle = "rgba(248, 250, 252, 0.88)";
        ctx.beginPath();
        ctx.arc(0, 0, wp.s * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "rgba(254, 240, 138, 0.45)";
        ctx.beginPath();
        ctx.arc(0, 0, wp.s * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Popups
    for (const pop of state.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.font = '900 20px "Microsoft YaHei", sans-serif';
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,0.8)";
      ctx.strokeText(pop.text, pop.x, pop.y);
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
