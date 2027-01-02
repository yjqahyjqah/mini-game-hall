(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const shell = document.getElementById("game-shell");

  const hudLevel = document.getElementById("hud-level");
  const hudScore = document.getElementById("hud-score");
  const hudBest = document.getElementById("hud-best");
  const hudLives = document.getElementById("hud-lives");
  const buffBar = document.getElementById("buff-bar");

  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const overOverlay = document.getElementById("over-overlay");
  const overBadge = document.getElementById("over-badge");
  const overTitle = document.getElementById("over-title");
  const overScore = document.getElementById("over-score");
  const overBest = document.getElementById("over-best");
  const overLevel = document.getElementById("over-level");

  const btnMute = document.getElementById("btn-mute");
  const btnPause = document.getElementById("btn-pause");
  const btnFs = document.getElementById("btn-fs");
  const btnMenuFs = document.getElementById("btn-menu-fs");

  // Synthesized Web Audio SFX
  let audioCtx = null;
  let muted = false;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }
  function beep(freq, dur = 0.08, type = "triangle", vol = 0.14) {
    if (muted || !audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (_) {}
  }

  const BEST_KEY = "brick_breaker_best";
  const getBest = () => Number(localStorage.getItem(BEST_KEY) || 0);
  const setBest = (v) => localStorage.setItem(BEST_KEY, String(v));

  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let fieldX = 0, fieldW = 600, fieldTop = 62;

  function resize() {
    const vv = window.visualViewport;
    W = Math.round((vv && vv.width) || window.innerWidth);
    H = Math.round((vv && vv.height) || window.innerHeight);
    shell.style.width = `${W}px`;
    shell.style.height = `${H}px`;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fieldW = Math.min(W - 20, Math.max(320, Math.min(760, H * 0.92)));
    fieldX = Math.round((W - fieldW) / 2);
    fieldTop = Math.max(58, Math.round(H * 0.085));
    if (state.paddle) {
      state.paddle.y = H - Math.max(36, Math.round(H * 0.075));
      state.paddle.x = Math.max(fieldX + state.paddle.w / 2, Math.min(fieldX + fieldW - state.paddle.w / 2, state.paddle.x));
    }
  }

  const ROW_COLORS = ["#f43f5e", "#fb923c", "#facc15", "#4ade80", "#38bdf8", "#818cf8", "#e879f9"];

  // 6 distinct handcrafted level patterns (1=1HP, 2=2HP armored, 3=3HP gold, 9=indestructible steel)
  const LEVEL_MAPS = [
    [
      "1111111111",
      "1111111111",
      "2222222222",
      "1111111111",
      "1111111111",
    ],
    [
      "....22....",
      "...2112...",
      "..213312..",
      ".21111112.",
      "..211112..",
      "...2112...",
      "....22....",
    ],
    [
      "..1....1..",
      "...1..1...",
      "..222222..",
      ".22122122.",
      "2222222222",
      "2.222222.2",
      "2.2....2.2",
    ],
    [
      "3333..3333",
      "2222..2222",
      "1111..1111",
      "1111221111",
      "2222..2222",
      "99..11..99",
    ],
    [
      "2121331212",
      "1212222121",
      "2191111912",
      "1212332121",
      "2121221212",
      "1111111111",
    ],
    [
      "3333333333",
      "2..2222..2",
      "2.9.33.9.2",
      "2..2222..2",
      "1111111111",
      "2211111122",
    ],
  ];

  const POWER_TYPES = [
    { kind: "multi", label: "🔵×3", color: "#38bdf8" },
    { kind: "wide",  label: "🟢宽", color: "#4ade80" },
    { kind: "fire",  label: "🔥火", color: "#fb923c" },
    { kind: "laser", label: "⚡炮", color: "#a855f7" },
    { kind: "life",  label: "❤️+1", color: "#f43f5e" },
  ];

  const state = {
    phase: "menu", // menu | playing | paused | over
    level: 1,
    score: 0,
    lives: 3,
    combo: 0,
    paddle: { x: 300, y: 500, baseW: 112, w: 112, h: 14 },
    balls: [],
    bricks: [],
    powerups: [],
    lasers: [],
    particles: [],
    popups: [],
    buffs: { wide: 0, fire: 0, laser: 0 },
    laserCd: 0,
    keys: { left: false, right: false },
  };

  function baseBallSpeed() {
    return Math.min(620, 360 + (state.level - 1) * 32) * Math.max(0.85, Math.min(1.15, H / 720));
  }

  function resetPaddleAndBall() {
    state.paddle.baseW = Math.max(84, Math.min(124, fieldW * 0.2));
    state.paddle.w = state.buffs.wide > 0 ? state.paddle.baseW * 1.48 : state.paddle.baseW;
    state.paddle.x = fieldX + fieldW / 2;
    state.paddle.y = H - Math.max(36, Math.round(H * 0.075));
    state.balls = [{
      x: state.paddle.x,
      y: state.paddle.y - 16,
      vx: 0,
      vy: 0,
      r: 8,
      stuck: true,
      trail: [],
    }];
  }

  function launchStuckBalls() {
    const spd = baseBallSpeed();
    for (const b of state.balls) {
      if (b.stuck) {
        b.stuck = false;
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
        b.vx = Math.cos(ang) * spd;
        b.vy = Math.sin(ang) * spd;
        beep(520, 0.09, "sine", 0.14);
      }
    }
  }

  function buildLevel(lvl) {
    state.bricks = [];
    state.powerups = [];
    state.lasers = [];
    const map = LEVEL_MAPS[(lvl - 1) % LEVEL_MAPS.length];
    const rows = map.length;
    const cols = map[0].length;
    const pad = 6;
    const bw = (fieldW - pad * (cols + 1)) / cols;
    const bh = Math.max(18, Math.min(28, (H * 0.34) / rows));
    const topY = fieldTop + 26;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = map[r][c];
        if (ch === ".") continue;
        const code = Number(ch);
        const steel = code === 9;
        const extraHp = lvl > LEVEL_MAPS.length ? 1 : 0;
        const hp = steel ? 999 : code + extraHp;
        state.bricks.push({
          x: fieldX + pad + c * (bw + pad),
          y: topY + r * (bh + pad),
          w: bw,
          h: bh,
          hp,
          maxHp: hp,
          steel,
          color: steel ? "#64748b" : ROW_COLORS[r % ROW_COLORS.length],
        });
      }
    }
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 190;
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        color, life: 0.45 + Math.random() * 0.25, maxLife: 0.7, r: 2.5 + Math.random() * 2.5,
      });
    }
  }

  function addPopup(text, x, y, color = "#fde047") {
    state.popups.push({ text, x, y, vy: -48, color, life: 0.85, maxLife: 0.85 });
  }

  function updateHUD() {
    hudLevel.textContent = String(state.level);
    hudScore.textContent = String(state.score);
    hudBest.textContent = String(Math.max(getBest(), state.score));
    hudLives.textContent = "❤️".repeat(Math.max(0, state.lives));

    const chips = [];
    if (state.buffs.wide > 0) chips.push(`🟢 宽挡板 ${Math.ceil(state.buffs.wide)}s`);
    if (state.buffs.fire > 0) chips.push(`🔥 穿透火球 ${Math.ceil(state.buffs.fire)}s`);
    if (state.buffs.laser > 0) chips.push(`⚡ 激光双炮 ${Math.ceil(state.buffs.laser)}s`);
    buffBar.innerHTML = chips.map((c) => `<span class="buff-chip">${c}</span>`).join("");
  }

  function startGame() {
    ensureAudio();
    state.phase = "playing";
    state.level = 1;
    state.score = 0;
    state.lives = 3;
    state.combo = 0;
    state.buffs = { wide: 0, fire: 0, laser: 0 };
    state.particles = [];
    state.popups = [];
    buildLevel(1);
    resetPaddleAndBall();
    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    overOverlay.classList.add("hidden");
    updateHUD();
  }

  function endGame() {
    state.phase = "over";
    const prev = getBest();
    const isRec = state.score > prev && state.score > 0;
    if (isRec) setBest(state.score);
    window.GameHallScores?.record({
      gameId: "brick-breaker",
      gameTitle: "🧱 霓虹打砖块",
      score: state.score,
      detail: `到达第 ${state.level} 关`,
    });
    overBadge.textContent = isRec ? "🏆 新纪录！" : "GAME OVER";
    overTitle.textContent = isRec ? "打破个人最高纪录！" : "再接再厉！";
    overScore.textContent = String(state.score);
    overBest.textContent = String(Math.max(prev, state.score));
    overLevel.textContent = String(state.level);
    overOverlay.classList.remove("hidden");
    beep(180, 0.35, "sawtooth", 0.14);
  }

  function hitBrick(b, idx, isFire) {
    if (b.steel) {
      if (isFire) {
        state.bricks.splice(idx, 1);
        state.score += 50;
        spawnParticles(b.x + b.w / 2, b.y + b.h / 2, "#94a3b8", 12);
        beep(680, 0.08, "square", 0.1);
      } else {
        beep(220, 0.06, "square", 0.09);
      }
      return;
    }
    b.hp -= isFire ? 2 : 1;
    state.combo += 1;
    const mult = Math.min(5, 1 + Math.floor(state.combo / 5));
    if (b.hp <= 0) {
      const pts = 20 * mult;
      state.score += pts;
      spawnParticles(b.x + b.w / 2, b.y + b.h / 2, b.color, 12);
      if (mult >= 2) addPopup(`+${pts} (${mult}x)`, b.x + b.w / 2, b.y, "#fde047");
      beep(380 + Math.min(500, state.combo * 28), 0.07, "triangle", 0.13);
      // 18% chance to drop a power-up
      if (Math.random() < 0.18) {
        const pt = POWER_TYPES[Math.floor(Math.random() * POWER_TYPES.length)];
        state.powerups.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vy: 155, ...pt });
      }
      state.bricks.splice(idx, 1);
    } else {
      state.score += 10;
      spawnParticles(b.x + b.w / 2, b.y + b.h / 2, "#ffffff", 5);
      beep(300, 0.06, "triangle", 0.1);
    }
  }

  function applyPowerup(pu) {
    beep(740, 0.12, "sine", 0.15);
    if (pu.kind === "multi") {
      const extras = [];
      for (const b of state.balls) {
        if (b.stuck) continue;
        const spd = Math.hypot(b.vx, b.vy) || baseBallSpeed();
        const baseA = Math.atan2(b.vy, b.vx);
        for (const dA of [-0.32, 0.32]) {
          extras.push({ x: b.x, y: b.y, vx: Math.cos(baseA + dA) * spd, vy: Math.sin(baseA + dA) * spd, r: b.r, stuck: false, trail: [] });
        }
        if (state.balls.length + extras.length >= 9) break;
      }
      state.balls.push(...extras);
      addPopup("🔵 多球分裂!", pu.x, pu.y, "#38bdf8");
    } else if (pu.kind === "wide") {
      state.buffs.wide = 12;
      state.paddle.w = state.paddle.baseW * 1.48;
      addPopup("🟢 挡板加宽!", pu.x, pu.y, "#4ade80");
    } else if (pu.kind === "fire") {
      state.buffs.fire = 8;
      addPopup("🔥 穿透火球!", pu.x, pu.y, "#fb923c");
    } else if (pu.kind === "laser") {
      state.buffs.laser = 9;
      addPopup("⚡ 激光双炮!", pu.x, pu.y, "#c084fc");
    } else if (pu.kind === "life") {
      state.lives = Math.min(5, state.lives + 1);
      addPopup("❤️ 生命 +1!", pu.x, pu.y, "#fb7185");
    }
  }

  function update(dt) {
    if (state.phase !== "playing") return;

    // Buff timers
    if (state.buffs.wide > 0) {
      state.buffs.wide = Math.max(0, state.buffs.wide - dt);
      if (state.buffs.wide === 0) state.paddle.w = state.paddle.baseW;
    }
    if (state.buffs.fire > 0) state.buffs.fire = Math.max(0, state.buffs.fire - dt);
    if (state.buffs.laser > 0) {
      state.buffs.laser = Math.max(0, state.buffs.laser - dt);
      state.laserCd -= dt;
      if (state.laserCd <= 0) {
        state.laserCd = 0.34;
        state.lasers.push(
          { x: state.paddle.x - state.paddle.w * 0.38, y: state.paddle.y - 10, vy: -640 },
          { x: state.paddle.x + state.paddle.w * 0.38, y: state.paddle.y - 10, vy: -640 }
        );
        beep(880, 0.04, "square", 0.06);
      }
    }

    // Keyboard paddle control
    const pSpd = Math.max(460, fieldW * 0.95);
    if (state.keys.left) state.paddle.x -= pSpd * dt;
    if (state.keys.right) state.paddle.x += pSpd * dt;
    state.paddle.x = Math.max(fieldX + state.paddle.w / 2, Math.min(fieldX + fieldW - state.paddle.w / 2, state.paddle.x));

    // Lasers
    for (let i = state.lasers.length - 1; i >= 0; i--) {
      const l = state.lasers[i];
      l.y += l.vy * dt;
      let hit = false;
      for (let j = state.bricks.length - 1; j >= 0; j--) {
        const b = state.bricks[j];
        if (l.x >= b.x && l.x <= b.x + b.w && l.y >= b.y && l.y <= b.y + b.h) {
          hitBrick(b, j, false);
          hit = true;
          break;
        }
      }
      if (hit || l.y < fieldTop) state.lasers.splice(i, 1);
    }

    // Power-ups
    for (let i = state.powerups.length - 1; i >= 0; i--) {
      const pu = state.powerups[i];
      pu.y += pu.vy * dt;
      const p = state.paddle;
      if (pu.y >= p.y - 12 && pu.y <= p.y + p.h + 10 && Math.abs(pu.x - p.x) <= p.w / 2 + 16) {
        applyPowerup(pu);
        state.powerups.splice(i, 1);
      } else if (pu.y > H + 24) {
        state.powerups.splice(i, 1);
      }
    }

    // Balls
    const isFire = state.buffs.fire > 0;
    for (let bi = state.balls.length - 1; bi >= 0; bi--) {
      const ball = state.balls[bi];
      if (ball.stuck) {
        ball.x = state.paddle.x;
        ball.y = state.paddle.y - ball.r - 4;
        continue;
      }

      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 8) ball.trail.shift();

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      // Wall bounce
      if (ball.x - ball.r < fieldX) { ball.x = fieldX + ball.r; ball.vx = Math.abs(ball.vx); beep(280, 0.04, "sine", 0.08); }
      if (ball.x + ball.r > fieldX + fieldW) { ball.x = fieldX + fieldW - ball.r; ball.vx = -Math.abs(ball.vx); beep(280, 0.04, "sine", 0.08); }
      if (ball.y - ball.r < fieldTop) { ball.y = fieldTop + ball.r; ball.vy = Math.abs(ball.vy); beep(320, 0.04, "sine", 0.08); }

      // Paddle bounce
      const p = state.paddle;
      if (
        ball.vy > 0 &&
        ball.y + ball.r >= p.y &&
        ball.y - ball.r <= p.y + p.h &&
        ball.x + ball.r >= p.x - p.w / 2 &&
        ball.x - ball.r <= p.x + p.w / 2
      ) {
        const rel = Math.max(-1, Math.min(1, (ball.x - p.x) / (p.w / 2)));
        const spd = Math.hypot(ball.vx, ball.vy);
        const angle = -Math.PI / 2 + rel * 1.12;
        ball.vx = Math.cos(angle) * spd;
        ball.vy = Math.sin(angle) * spd;
        ball.y = p.y - ball.r - 0.5;
        state.combo = 0;
        beep(440, 0.07, "triangle", 0.14);
      }

      // Brick collision
      for (let j = state.bricks.length - 1; j >= 0; j--) {
        const b = state.bricks[j];
        const cx = Math.max(b.x, Math.min(ball.x, b.x + b.w));
        const cy = Math.max(b.y, Math.min(ball.y, b.y + b.h));
        const dx = ball.x - cx;
        const dy = ball.y - cy;
        if (dx * dx + dy * dy <= ball.r * ball.r) {
          if (!isFire) {
            if (Math.abs(dx) > Math.abs(dy)) ball.vx = -ball.vx;
            else ball.vy = -ball.vy;
          }
          hitBrick(b, j, isFire);
          break;
        }
      }

      if (ball.y - ball.r > H + 12) {
        state.balls.splice(bi, 1);
      }
    }

    // Check lost all balls
    if (state.balls.length === 0) {
      state.lives -= 1;
      state.combo = 0;
      state.buffs = { wide: 0, fire: 0, laser: 0 };
      beep(190, 0.25, "sawtooth", 0.12);
      if (state.lives <= 0) {
        updateHUD();
        endGame();
        return;
      }
      resetPaddleAndBall();
    }

    // Check level cleared (no breakable bricks remaining)
    const remaining = state.bricks.filter((b) => !b.steel).length;
    if (remaining === 0) {
      state.level += 1;
      state.score += 300;
      addPopup(`🎉 第 ${state.level} 关! +300`, fieldX + fieldW / 2, H * 0.45, "#4ade80");
      beep(660, 0.15, "sine", 0.16);
      setTimeout(() => beep(880, 0.2, "sine", 0.16), 140);
      buildLevel(state.level);
      resetPaddleAndBall();
    }

    // Particles & popups
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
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

  function render() {
    ctx.clearRect(0, 0, W, H);

    // Arena frame
    ctx.fillStyle = "rgba(10, 17, 36, 0.72)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(fieldX, fieldTop, fieldW, H - fieldTop - 10, 14);
    ctx.fill();
    ctx.stroke();

    // Bricks
    for (const b of state.bricks) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 5);
      ctx.fill();

      // Highlight top bevel
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, Math.max(3, b.h * 0.25));

      if (b.steel) {
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
      } else if (b.hp > 1) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(b.hp), b.x + b.w / 2, b.y + b.h / 2 + 1);
      }
    }

    // Power-ups
    for (const pu of state.powerups) {
      ctx.fillStyle = pu.color;
      ctx.beginPath();
      ctx.roundRect(pu.x - 24, pu.y - 11, 48, 22, 11);
      ctx.fill();
      ctx.fillStyle = "#0b1120";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pu.label, pu.x, pu.y + 1);
    }

    // Lasers
    ctx.fillStyle = "#e879f9";
    for (const l of state.lasers) {
      ctx.fillRect(l.x - 2, l.y - 10, 4, 16);
    }

    // Paddle
    const p = state.paddle;
    const pGrad = ctx.createLinearGradient(p.x - p.w / 2, p.y, p.x + p.w / 2, p.y);
    pGrad.addColorStop(0, "#0284c7");
    pGrad.addColorStop(0.5, "#38bdf8");
    pGrad.addColorStop(1, "#0284c7");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.roundRect(p.x - p.w / 2, p.y, p.w, p.h, 7);
    ctx.fill();
    if (state.buffs.laser > 0) {
      ctx.fillStyle = "#c084fc";
      ctx.fillRect(p.x - p.w * 0.4, p.y - 5, 6, 6);
      ctx.fillRect(p.x + p.w * 0.4 - 6, p.y - 5, 6, 6);
    }

    // Balls + trails
    const isFire = state.buffs.fire > 0;
    for (const ball of state.balls) {
      for (let i = 0; i < ball.trail.length; i++) {
        const t = ball.trail[i];
        const a = ((i + 1) / ball.trail.length) * 0.35;
        ctx.fillStyle = isFire ? `rgba(251,146,60,${a})` : `rgba(56,189,248,${a})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, ball.r * ((i + 1) / ball.trail.length), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = isFire ? "#fb923c" : "#f8fafc";
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();

      if (ball.stuck && state.phase === "playing") {
        ctx.fillStyle = "rgba(226, 232, 240, 0.8)";
        ctx.font = "600 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("点击屏幕或按空格发球", fieldX + fieldW / 2, p.y - 34);
      }
    }

    // Particles
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Popups
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.font = "bold 15px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  // Input listeners (pointer + keyboard)
  function movePaddleTo(clientX) {
    if (state.phase !== "playing") return;
    state.paddle.x = Math.max(fieldX + state.paddle.w / 2, Math.min(fieldX + fieldW - state.paddle.w / 2, clientX));
  }
  canvas.addEventListener("pointermove", (e) => movePaddleTo(e.clientX));
  canvas.addEventListener("pointerdown", (e) => {
    ensureAudio();
    movePaddleTo(e.clientX);
    if (state.phase === "playing") launchStuckBalls();
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") state.keys.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") state.keys.right = true;
    if (e.code === "Space") {
      if (state.phase === "playing") { e.preventDefault(); launchStuckBalls(); }
    }
    if (e.code === "KeyP" || e.code === "Escape") togglePause();
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") state.keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") state.keys.right = false;
  });

  function togglePause() {
    if (state.phase === "playing") {
      state.phase = "paused";
      pauseOverlay.classList.remove("hidden");
    } else if (state.phase === "paused") {
      state.phase = "playing";
      pauseOverlay.classList.add("hidden");
      lastTime = performance.now();
    }
  }

  async function toggleFs() {
    try {
      if (!document.fullscreenElement) await shell.requestFullscreen();
      else await document.exitFullscreen();
    } catch (_) {}
    setTimeout(resize, 100);
  }

  document.getElementById("btn-start").addEventListener("click", startGame);
  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-restart").addEventListener("click", startGame);
  document.getElementById("btn-replay").addEventListener("click", startGame);
  btnPause.addEventListener("click", togglePause);
  btnMute.addEventListener("click", () => { muted = !muted; btnMute.textContent = muted ? "🔇" : "🔊"; });
  btnFs.addEventListener("click", toggleFs);
  btnMenuFs.addEventListener("click", toggleFs);

  window.addEventListener("resize", resize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
  resize();
  updateHUD();

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.04, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
