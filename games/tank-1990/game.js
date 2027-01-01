(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const audio = new window.TankAudio();

  // DOM
  const stagePill = document.getElementById("stage-pill");
  const p1LivesEl = document.getElementById("p1-lives");
  const p1ScoreEl = document.getElementById("p1-score");
  const p2StatEl = document.getElementById("p2-stat");
  const p2LivesEl = document.getElementById("p2-lives");
  const p2ScoreEl = document.getElementById("p2-score");
  const enemyLeftEl = document.getElementById("enemy-left");
  const menuBestEl = document.getElementById("menu-best");
  const touchPad = document.getElementById("touch-pad");

  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const overOverlay = document.getElementById("over-overlay");
  const onlineBox = document.getElementById("online-box");
  const roomCreatedBox = document.getElementById("room-created");
  const roomCodeDisplay = document.getElementById("room-code-display");
  const onlineStatus = document.getElementById("online-status");
  const inputRoomCode = document.getElementById("input-room-code");
  const joinStatus = document.getElementById("join-status");

  const overBadgeEl = document.getElementById("over-badge");
  const overTitleEl = document.getElementById("over-title");
  const overSubEl = document.getElementById("over-sub");
  const overScoreEl = document.getElementById("over-score");
  const overBestEl = document.getElementById("over-best");
  const overStageEl = document.getElementById("over-stage");
  const overKillsEl = document.getElementById("over-kills");

  const BEST_KEY = "tank1990_best";
  const getBest = () => Number(localStorage.getItem(BEST_KEY) || 0);
  const setBest = (v) => localStorage.setItem(BEST_KEY, String(v));
  menuBestEl.textContent = getBest();

  const GRID = 13;
  const TILE = 32;
  const BOARD = GRID * TILE; // 416
  canvas.width = BOARD;
  canvas.height = BOARD;

  // Tile codes: 0=empty, 1=brick, 2=steel, 3=water, 4=bush, 5=eagle, 6=deadEagle
  const STAGES = [
    [
      ".............",
      ".1.1.1.1.1.1.",
      ".1.1.1.1.1.1.",
      ".1.1.121.1.1.",
      ".1.1.1.1.1.1.",
      "...44...44...",
      "2..11...11..2",
      ".1.1.111.1.1.",
      ".1.1.1.1.1.1.",
      ".1...1.1...1.",
      ".....1.1.....",
      ".....111.....",
      ".....151.....",
    ],
    [
      ".............",
      "..1..2.2..1..",
      ".11..1.1..11.",
      ".1.33...33.1.",
      "...33.2.33...",
      ".44..111..44.",
      ".44.1...1.44.",
      ".1..1.2.1..1.",
      ".11..1.1..11.",
      "..1.11.11.1..",
      ".............",
      ".....111.....",
      ".....151.....",
    ],
    [
      ".............",
      ".111..2..111.",
      ".1..44.44..1.",
      ".1.21...12.1.",
      "...1..3..1...",
      ".2.1.333.1.2.",
      "...1..3..1...",
      ".1.11...11.1.",
      ".1..44.44..1.",
      ".111..1..111.",
      ".............",
      ".....111.....",
      ".....151.....",
    ],
    [
      ".............",
      ".2.1.2.2.1.2.",
      ".1.1.1.1.1.1.",
      ".121..4..121.",
      "...4444444...",
      "33.1.2.2.1.33",
      "...1..1..1...",
      ".1.112.211.1.",
      ".1...1.1...1.",
      ".2.1.1.1.1.2.",
      ".............",
      ".....111.....",
      ".....151.....",
    ],
  ];

  const DIRS = {
    up: { dx: 0, dy: -1, ang: 0 },
    right: { dx: 1, dy: 0, ang: Math.PI * 0.5 },
    down: { dx: 0, dy: 1, ang: Math.PI },
    left: { dx: -1, dy: 0, ang: Math.PI * 1.5 },
  };
  const DIR_NAMES = ["up", "right", "down", "left"];
  const LIVES_PER_STAGE = 5;

  const keys = new Set();
  const touchState = { dir: null, fire: false };
  const remoteInput = { dir: null, fire: false };

  const state = {
    phase: "menu", // menu | playing | paused | gameover
    mode: "solo", // solo | host | client
    stage: 1,
    kills: 0,
    map: [],
    players: [],
    enemies: [],
    bullets: [],
    powerups: [],
    particles: [],
    popups: [],
    enemiesToSpawn: 12,
    spawnCd: 1.0,
    freezeTimer: 0,
    fortifyTimer: 0,
    stageBanner: 0,
    eagleAlive: true,
    overReason: "",
    pendingSfx: [],

    peer: null,
    conn: null,
    roomCode: "",
    netSyncAcc: 0,
    lastSentInput: "",
  };

  function resizeCanvas() {
    const wrap = canvas.parentElement;
    const rect = wrap.getBoundingClientRect();
    const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    const padBottom = isTouch && state.phase === "playing" ? 96 : 10;
    const side = Math.max(240, Math.floor(Math.min(rect.width - 12, rect.height - padBottom)));
    canvas.style.width = `${side}px`;
    canvas.style.height = `${side}px`;
  }
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("orientationchange", () => setTimeout(resizeCanvas, 150));

  function parseStage(stageNum) {
    const tpl = STAGES[(stageNum - 1) % STAGES.length];
    state.map = tpl.map((row) => row.split("").map((ch) => (ch === "." ? 0 : Number(ch))));
    state.eagleAlive = true;
    state.fortifyTimer = 0;
  }

  function setBaseWalls(tileVal) {
    const coords = [[11, 5], [11, 6], [11, 7], [12, 5], [12, 7]];
    for (const [r, c] of coords) {
      if (state.map[r][c] === 5 || state.map[r][c] === 6) continue;
      state.map[r][c] = tileVal;
      // Push any tank overlapping this rebuilt wall tile out to a safe adjacent spot
      const tileBox = { x: c * TILE, y: r * TILE, size: TILE };
      for (const t of [...state.players, ...state.enemies]) {
        if (!t.alive || !rectsOverlap(t, tileBox)) continue;
        const escapes = [
          [10, c],
          [12, c <= 6 ? 4 : 8],
          [11, c <= 6 ? 4 : 8],
          [10, 4],
          [10, 8],
        ];
        for (const [er, ec] of escapes) {
          const ex = ec * TILE + 2;
          const ey = er * TILE + 2;
          if (!rectHitsMap(ex, ey, t.size)) {
            t.x = ex;
            t.y = ey;
            break;
          }
        }
      }
    }
  }

  function makePlayer(idx, prevPower = 1, prevScore = 0) {
    const spawnCol = idx === 0 ? 4 : 8;
    return {
      idx,
      x: spawnCol * TILE + 2,
      y: 12 * TILE + 2,
      size: 28,
      dir: "up",
      speed: 108,
      lives: LIVES_PER_STAGE, // 5 lives per stage
      score: prevScore,
      power: prevPower,
      alive: true,
      respawnTimer: 0,
      shield: 2.5,
      fireCd: 0,
      color: idx === 0 ? "#facc15" : "#4ade80",
      accent: idx === 0 ? "#ca8a04" : "#15803d",
    };
  }

  function queueSfx(name) {
    if (name === "start") audio.playStart();
    else if (name === "shoot") audio.playShoot();
    else if (name === "brick") audio.playBrick();
    else if (name === "steel") audio.playSteel();
    else if (name === "explode") audio.playExplode(false);
    else if (name === "bigExplode") audio.playExplode(true);
    else if (name === "powerup") audio.playPowerup();
    else if (name === "clear") audio.playStageClear();
    else if (name === "gameover") audio.playGameOver();
    if (state.mode === "host") state.pendingSfx.push(name);
  }

  function addPopup(text, x, y, color = "#fde047") {
    state.popups.push({ text, x, y, vy: -28, color, life: 0.95, maxLife: 0.95 });
  }

  function spawnExplosion(x, y, color = "#fb923c", count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 140;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 3.5,
        color: i % 2 === 0 ? color : "#fde047",
        life: 0.3 + Math.random() * 0.3,
        maxLife: 0.6,
      });
    }
  }

  function loadStage(stageNum, keepPlayers = false) {
    state.stage = stageNum;
    parseStage(stageNum);
    state.enemies = [];
    state.bullets = [];
    state.powerups = [];
    state.particles = [];
    state.popups = [];
    state.enemiesToSpawn = 10 + stageNum * 2;
    state.spawnCd = 0.6;
    state.freezeTimer = 0;
    state.stageBanner = 1.6;

    if (keepPlayers) {
      state.players = state.players.map((p) => makePlayer(p.idx, p.power, p.score));
    } else if (state.mode === "solo") {
      state.players = [makePlayer(0)];
    } else {
      state.players = [makePlayer(0), makePlayer(1)];
    }
    queueSfx("start");
    updateHUD();
  }

  function startGame(mode) {
    audio.ensure();
    state.mode = mode;
    state.phase = "playing";
    state.kills = 0;
    state.overReason = "";
    p2StatEl.classList.toggle("hidden", mode === "solo");
    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    overOverlay.classList.add("hidden");

    const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    touchPad.classList.toggle("hidden", !isTouch);
    if (mode !== "client") {
      loadStage(1, false);
    }
    resizeCanvas();
  }

  function updateHUD() {
    stagePill.textContent =
      state.mode === "solo"
        ? `STAGE ${state.stage}`
        : `STAGE ${state.stage} · ${state.mode === "host" ? "1P房主" : "2P队友"}`;
    if (state.players[0]) {
      p1LivesEl.textContent = Math.max(0, state.players[0].lives);
      p1ScoreEl.textContent = state.players[0].score;
    }
    if (state.players[1]) {
      p2LivesEl.textContent = Math.max(0, state.players[1].lives);
      p2ScoreEl.textContent = state.players[1].score;
    }
    enemyLeftEl.textContent = state.enemiesToSpawn + state.enemies.length;
  }

  function totalScore() {
    return state.players.reduce((s, p) => s + p.score, 0);
  }

  function showGameOverUI(reason) {
    const total = totalScore();
    const prev = getBest();
    if (total > prev && total > 0) setBest(total);
    window.GameHallScores?.record({
      gameId: "tank-1990",
      gameTitle: "🪖 1990 坦克大战",
      score: total,
      detail: `${state.mode === "solo" ? "单人" : "联网双人"} · STAGE ${state.stage} · 击毁 ${state.kills}`,
    });
    const best = Math.max(prev, total);
    menuBestEl.textContent = best;

    overBadgeEl.textContent = total > prev && total > 0 ? "🏆 新纪录！" : "GAME OVER";
    overTitleEl.textContent = state.eagleAlive ? "全军覆没" : "老鹰基地被毁！";
    overSubEl.textContent = reason;
    overScoreEl.textContent = total;
    overBestEl.textContent = best;
    overStageEl.textContent = state.stage;
    overKillsEl.textContent = state.kills;
    overOverlay.classList.remove("hidden");
  }

  function finishGame(reason) {
    if (state.phase === "gameover") return;
    state.phase = "gameover";
    state.overReason = reason;
    queueSfx("gameover");
    showGameOverUI(reason);
    if (state.mode === "host") sendStateSnapshot();
  }

  function togglePause() {
    if (state.mode === "client") return; // Host controls pause in online mode
    if (state.phase === "playing") {
      state.phase = "paused";
      pauseOverlay.classList.remove("hidden");
    } else if (state.phase === "paused") {
      state.phase = "playing";
      pauseOverlay.classList.add("hidden");
      lastTime = performance.now();
    }
  }

  // Local input reader (same comfortable controls for 1P solo, 1P host, AND 2P remote client!)
  function readLocalInput() {
    let dir = null;
    if (keys.has("KeyW") || keys.has("ArrowUp")) dir = "up";
    else if (keys.has("KeyS") || keys.has("ArrowDown")) dir = "down";
    else if (keys.has("KeyA") || keys.has("ArrowLeft")) dir = "left";
    else if (keys.has("KeyD") || keys.has("ArrowRight")) dir = "right";
    else if (touchState.dir) dir = touchState.dir;
    const fire =
      keys.has("Space") ||
      keys.has("KeyJ") ||
      keys.has("Enter") ||
      keys.has("KeyK") ||
      touchState.fire;
    return { dir, fire };
  }

  // Collision helpers
  function rectHitsMap(x, y, size) {
    if (x < 0 || y < 0 || x + size > BOARD || y + size > BOARD) return true;
    const c1 = Math.floor(x / TILE);
    const c2 = Math.floor((x + size - 0.5) / TILE);
    const r1 = Math.floor(y / TILE);
    const r2 = Math.floor((y + size - 0.5) / TILE);
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        const t = state.map[r]?.[c];
        if (t === 1 || t === 2 || t === 3 || t === 5 || t === 6) return true;
      }
    }
    return false;
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.size && a.x + a.size > b.x && a.y < b.y + b.size && a.y + a.size > b.y;
  }

  function tryMoveTank(tank, dir, dt) {
    tank.dir = dir;
    const d = DIRS[dir];
    const nx = tank.x + d.dx * tank.speed * dt;
    const ny = tank.y + d.dy * tank.speed * dt;

    let ax = nx;
    let ay = ny;
    if (d.dx !== 0) {
      const snapY = Math.round(ny / (TILE / 2)) * (TILE / 2) + 2;
      if (Math.abs(ny - snapY) < 6) ay = snapY;
    } else {
      const snapX = Math.round(nx / (TILE / 2)) * (TILE / 2) + 2;
      if (Math.abs(nx - snapX) < 6) ax = snapX;
    }

    const currentlyStuck = rectHitsMap(tank.x, tank.y, tank.size);
    if (rectHitsMap(ax, ay, tank.size)) {
      if (!currentlyStuck) return false;
      // Safety net: if somehow already overlapping a wall, allow moving toward open center
      const curDist = Math.hypot(tank.x - BOARD * 0.5, tank.y - BOARD * 0.5);
      const newDist = Math.hypot(ax - BOARD * 0.5, ay - BOARD * 0.5);
      if (newDist > curDist && (ax < 0 || ay < 0 || ax + tank.size > BOARD || ay + tank.size > BOARD)) {
        return false;
      }
    }
    const probe = { x: ax, y: ay, size: tank.size };
    for (const o of [...state.players, ...state.enemies]) {
      if (o === tank || !o.alive) continue;
      if (rectsOverlap(probe, o)) return false;
    }
    tank.x = ax;
    tank.y = ay;
    return true;
  }

  function fireTank(tank, isPlayer) {
    if (tank.fireCd > 0) return;
    const d = DIRS[tank.dir];
    const spd = isPlayer ? 240 + (tank.power - 1) * 45 : tank.bulletSpeed || 195;
    state.bullets.push({
      x: tank.x + tank.size * 0.5 + d.dx * 16,
      y: tank.y + tank.size * 0.5 + d.dy * 16,
      vx: d.dx * spd,
      vy: d.dy * spd,
      isPlayer,
      ownerIdx: isPlayer ? tank.idx : -1,
      power: isPlayer ? tank.power : 1,
    });
    tank.fireCd = isPlayer ? Math.max(0.24, 0.42 - (tank.power - 1) * 0.08) : 1.1;
    if (isPlayer) queueSfx("shoot");
  }

  function spawnEnemy() {
    const spots = [0, 6, 12];
    const col = spots[Math.floor(Math.random() * spots.length)];
    const x = col * TILE + 2;
    const y = 2;
    const probe = { x, y, size: 28 };
    for (const o of [...state.players, ...state.enemies]) {
      if (o.alive && rectsOverlap(probe, o)) return false;
    }

    const roll = Math.random();
    let kind = "basic";
    if (roll < 0.18 + state.stage * 0.04) kind = "heavy";
    else if (roll < 0.45) kind = "fast";
    else if (roll < 0.65) kind = "rapid";

    const cfg = {
      basic: { hp: 1, spd: 66, pts: 100, col: "#cbd5e1", bSpd: 190 },
      fast: { hp: 1, spd: 102, pts: 200, col: "#38bdf8", bSpd: 210 },
      rapid: { hp: 1, spd: 76, pts: 250, col: "#f472b6", bSpd: 260 },
      heavy: { hp: 3, spd: 58, pts: 400, col: "#f59e0b", bSpd: 210 },
    }[kind];

    state.enemies.push({
      x,
      y,
      size: 28,
      dir: "down",
      speed: cfg.spd,
      hp: cfg.hp,
      points: cfg.pts,
      color: cfg.col,
      bulletSpeed: cfg.bSpd,
      isBonus: Math.random() < 0.24,
      alive: true,
      fireCd: 0.7 + Math.random() * 1.1,
      turnCd: 0.8 + Math.random() * 1.6,
    });
    state.enemiesToSpawn -= 1;
    updateHUD();
    return true;
  }

  function spawnPowerup() {
    const types = [
      { kind: "star", icon: "⭐", col: "#fde047" },
      { kind: "shield", icon: "🛡️", col: "#38bdf8" },
      { kind: "clock", icon: "⏱️", col: "#c084fc" },
      { kind: "bomb", icon: "💣", col: "#ef4444" },
      { kind: "shovel", icon: "🧱", col: "#94a3b8" },
      { kind: "life", icon: "❤️", col: "#4ade80" },
    ];
    const pick = types[Math.floor(Math.random() * types.length)];
    const c = 1 + Math.floor(Math.random() * (GRID - 2));
    const r = 1 + Math.floor(Math.random() * (GRID - 3));
    state.powerups.push({ x: c * TILE + 4, y: r * TILE + 4, size: 24, life: 12, ...pick });
  }

  function collectPowerup(p, pw) {
    queueSfx("powerup");
    p.score += 300;
    if (pw.kind === "star") {
      p.power = Math.min(3, p.power + 1);
      addPopup(p.power === 3 ? "⭐ 满级破钢炮!" : "⭐ 火力升级!", p.x, p.y);
    } else if (pw.kind === "shield") {
      p.shield = 8;
      addPopup("🛡️ 8秒无敌!", p.x, p.y, "#38bdf8");
    } else if (pw.kind === "clock") {
      state.freezeTimer = 7;
      addPopup("⏱️ 敌军定身!", BOARD * 0.5, BOARD * 0.45, "#c084fc");
    } else if (pw.kind === "bomb") {
      queueSfx("bigExplode");
      addPopup("💣 全屏清敌!", BOARD * 0.5, BOARD * 0.45, "#f87171");
      for (const e of state.enemies) {
        spawnExplosion(e.x + 14, e.y + 14, e.color, 16);
        p.score += e.points;
        state.kills++;
      }
      state.enemies = [];
    } else if (pw.kind === "shovel") {
      state.fortifyTimer = 14;
      setBaseWalls(2);
      addPopup("🧱 钢墙护家!", 6.5 * TILE, 11 * TILE, "#94a3b8");
    } else if (pw.kind === "life") {
      p.lives += 1;
      addPopup("❤️ 生命 +1", p.x, p.y, "#4ade80");
    }
    updateHUD();
  }

  function killPlayer(p) {
    if (!p.alive || p.shield > 0) return;
    queueSfx("bigExplode");
    spawnExplosion(p.x + 14, p.y + 14, p.color, 20);
    p.lives -= 1;
    p.power = 1;
    p.alive = false;
    if (p.lives > 0) p.respawnTimer = 1.2;
    updateHUD();
    if (state.players.every((pl) => pl.lives <= 0)) {
      finishGame("所有坦克生命耗尽！");
    }
  }

  // Online Networking (WebRTC via PeerJS)
  function sendStateSnapshot() {
    if (state.mode !== "host" || !state.conn || !state.conn.open) return;
    state.conn.send({
      type: "state",
      phase: state.phase,
      stage: state.stage,
      kills: state.kills,
      eagleAlive: state.eagleAlive,
      overReason: state.overReason,
      enemiesToSpawn: state.enemiesToSpawn,
      stageBanner: state.stageBanner,
      map: state.map,
      players: state.players.map((p) => ({
        idx: p.idx, x: Math.round(p.x), y: Math.round(p.y), size: p.size, dir: p.dir,
        lives: p.lives, score: p.score, alive: p.alive, shield: Number(p.shield.toFixed(1)),
        color: p.color, accent: p.accent,
      })),
      enemies: state.enemies.map((e) => ({
        x: Math.round(e.x), y: Math.round(e.y), size: e.size, dir: e.dir,
        hp: e.hp, color: e.color, isBonus: e.isBonus,
      })),
      bullets: state.bullets.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y) })),
      powerups: state.powerups.map((pw) => ({ x: pw.x, y: pw.y, size: pw.size, life: pw.life, icon: pw.icon, col: pw.col })),
      sfx: state.pendingSfx.splice(0),
    });
  }

  function applyRemoteState(msg) {
    state.stage = msg.stage;
    state.kills = msg.kills;
    state.eagleAlive = msg.eagleAlive;
    state.enemiesToSpawn = msg.enemiesToSpawn;
    state.stageBanner = msg.stageBanner;
    state.map = msg.map;
    state.players = msg.players;
    state.enemies = msg.enemies;
    state.bullets = msg.bullets;
    state.powerups = msg.powerups;

    if (Array.isArray(msg.sfx)) {
      msg.sfx.forEach((s) => queueSfx(s));
    }

    if (msg.phase === "gameover" && state.phase !== "gameover") {
      state.phase = "gameover";
      showGameOverUI(msg.overReason || "战斗结束");
    } else if (msg.phase === "playing" && state.phase !== "playing") {
      state.phase = "playing";
      overOverlay.classList.add("hidden");
      menuOverlay.classList.add("hidden");
    }
    updateHUD();
  }

  function initPeer(peerId, onOpen) {
    if (typeof window.Peer === "undefined") {
      onlineStatus.textContent = "⚠️ 联机组件加载中，请 2 秒后重试。";
      joinStatus.textContent = "⚠️ 联机组件加载中，请 2 秒后重试。";
      return;
    }
    if (state.peer) {
      try { state.peer.destroy(); } catch (_) {}
    }
    const peer = peerId ? new window.Peer(peerId) : new window.Peer();
    state.peer = peer;
    peer.on("open", (id) => onOpen(peer, id));
    peer.on("error", (err) => {
      const m = `联机异常：${err.type || err.message}`;
      onlineStatus.textContent = m;
      joinStatus.textContent = m;
    });
  }

  function bindConn(conn, isHost) {
    state.conn = conn;
    conn.on("open", () => {
      if (isHost) {
        startGame("host");
        sendStateSnapshot();
      } else {
        startGame("client");
      }
    });
    conn.on("data", (msg) => {
      if (!msg || typeof msg !== "object") return;
      if (isHost && msg.type === "input") {
        remoteInput.dir = msg.dir || null;
        remoteInput.fire = Boolean(msg.fire);
      } else if (!isHost && msg.type === "state") {
        applyRemoteState(msg);
      }
    });
    conn.on("close", () => {
      if (state.phase === "playing") {
        finishGame("队友已断开联机连接。");
      }
    });
  }

  function joinRoom(code) {
    const clean = code.trim();
    if (!clean) {
      joinStatus.textContent = "请输入 4 位房间号";
      return;
    }
    state.roomCode = clean;
    joinStatus.textContent = `正在加入房间 ${clean}...`;
    initPeer(null, (peer) => {
      const conn = peer.connect(`tank90-room-${clean}`, { reliable: true });
      bindConn(conn, false);
    });
  }

  // Controls & UI bindings
  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code) && state.phase === "playing") {
      e.preventDefault();
    }
    if (e.code === "KeyP" || e.code === "Escape") {
      if (state.phase === "playing" || state.phase === "paused") togglePause();
    } else if (e.code === "KeyM") {
      const m = audio.toggleMute();
      document.getElementById("btn-mute").textContent = m ? "🔇" : "🔊";
    } else if (e.code === "KeyF") {
      e.preventDefault();
      toggleFs();
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));

  document.querySelectorAll(".d-btn").forEach((b) => {
    const dir = b.dataset.dir;
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); touchState.dir = dir; audio.ensure(); });
    const clr = () => { if (touchState.dir === dir) touchState.dir = null; };
    b.addEventListener("pointerup", clr);
    b.addEventListener("pointercancel", clr);
    b.addEventListener("pointerleave", clr);
  });
  const fireBtn = document.getElementById("touch-fire");
  fireBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); touchState.fire = true; audio.ensure(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => fireBtn.addEventListener(ev, () => { touchState.fire = false; }));

  async function toggleFs() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch (_) {}
    setTimeout(resizeCanvas, 120);
  }
  document.getElementById("btn-fs").addEventListener("click", toggleFs);
  document.getElementById("btn-mute").addEventListener("click", (e) => {
    const m = audio.toggleMute();
    e.currentTarget.textContent = m ? "🔇" : "🔊";
  });
  document.getElementById("btn-pause").addEventListener("click", togglePause);
  document.getElementById("btn-1p").addEventListener("click", () => startGame("solo"));
  document.getElementById("btn-online").addEventListener("click", () => onlineBox.classList.toggle("hidden"));

  document.getElementById("btn-create-room").addEventListener("click", () => {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    state.roomCode = code;
    roomCodeDisplay.textContent = code;
    roomCreatedBox.classList.remove("hidden");
    onlineStatus.textContent = "正在连接联机大厅...";
    initPeer(`tank90-room-${code}`, (peer) => {
      onlineStatus.textContent = "房间已就绪！把 4 位房号或邀请链接发给好友即可双人开战。";
      peer.on("connection", (conn) => {
        onlineStatus.textContent = "好友已加入，正在进入战场...";
        bindConn(conn, true);
      });
    });
  });

  document.getElementById("btn-copy-link").addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}?room=${state.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      onlineStatus.textContent = "✅ 邀请链接已复制，发给好友点开即可联机！";
    } catch (_) {
      onlineStatus.textContent = `请复制链接：${url}`;
    }
  });
  document.getElementById("btn-join-room").addEventListener("click", () => joinRoom(inputRoomCode.value));

  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-pause-restart").addEventListener("click", () => {
    if (state.mode !== "client") startGame(state.mode);
  });
  document.getElementById("btn-pause-menu").addEventListener("click", () => {
    state.phase = "menu";
    pauseOverlay.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
  });
  document.getElementById("btn-replay").addEventListener("click", () => {
    if (state.mode === "client") {
      overSubEl.textContent = "等待 1P 房主点击「再来一局」...";
    } else {
      startGame(state.mode);
    }
  });
  document.getElementById("btn-over-menu").addEventListener("click", () => {
    state.phase = "menu";
    overOverlay.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
  });

  // Main update loop
  function update(dt) {
    if (state.phase !== "playing") return;

    // Client mode: send local input to host & skip local physics
    if (state.mode === "client") {
      const inp = readLocalInput();
      const sig = `${inp.dir || ""}|${inp.fire ? 1 : 0}`;
      state.netSyncAcc += dt;
      if (state.conn && state.conn.open && (sig !== state.lastSentInput || state.netSyncAcc > 0.1)) {
        state.conn.send({ type: "input", dir: inp.dir, fire: inp.fire });
        state.lastSentInput = sig;
        state.netSyncAcc = 0;
      }
      return;
    }

    if (state.stageBanner > 0) state.stageBanner = Math.max(0, state.stageBanner - dt);
    if (state.freezeTimer > 0) state.freezeTimer = Math.max(0, state.freezeTimer - dt);
    if (state.fortifyTimer > 0) {
      state.fortifyTimer -= dt;
      if (state.fortifyTimer <= 0) setBaseWalls(1);
    }

    if (state.enemiesToSpawn > 0 && state.enemies.length < 4) {
      state.spawnCd -= dt;
      if (state.spawnCd <= 0) {
        if (spawnEnemy()) state.spawnCd = Math.max(1.2, 2.5 - state.stage * 0.15);
        else state.spawnCd = 0.5;
      }
    }

    const p1Input = readLocalInput();
    for (const p of state.players) {
      if (!p.alive) {
        if (p.lives > 0) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) {
            const col = p.idx === 0 ? 4 : 8;
            p.x = col * TILE + 2;
            p.y = 12 * TILE + 2;
            p.dir = "up";
            p.alive = true;
            p.shield = 2.8;
          }
        }
        continue;
      }
      if (p.shield > 0) p.shield = Math.max(0, p.shield - dt);
      if (p.fireCd > 0) p.fireCd = Math.max(0, p.fireCd - dt);

      const inp = p.idx === 0 ? p1Input : remoteInput;
      if (inp.dir) tryMoveTank(p, inp.dir, dt);
      if (inp.fire) fireTank(p, true);

      for (let i = state.powerups.length - 1; i >= 0; i--) {
        if (rectsOverlap(p, state.powerups[i])) {
          collectPowerup(p, state.powerups[i]);
          state.powerups.splice(i, 1);
        }
      }
    }

    if (state.freezeTimer <= 0) {
      for (const e of state.enemies) {
        if (e.fireCd > 0) e.fireCd -= dt;
        e.turnCd -= dt;
        const moved = tryMoveTank(e, e.dir, dt);
        if (!moved || e.turnCd <= 0) {
          const pool = Math.random() < 0.45 ? ["down", "left", "right"] : DIR_NAMES;
          e.dir = pool[Math.floor(Math.random() * pool.length)];
          e.turnCd = 0.7 + Math.random() * 1.8;
        }
        if (e.fireCd <= 0) {
          fireTank(e, false);
          e.fireCd = 0.9 + Math.random() * 1.3;
        }
      }
    }

    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < 0 || b.y < 0 || b.x > BOARD || b.y > BOARD) {
        state.bullets.splice(i, 1);
        continue;
      }

      const c = Math.floor(b.x / TILE);
      const r = Math.floor(b.y / TILE);
      const tile = state.map[r]?.[c];
      if (tile === 1) {
        state.map[r][c] = 0;
        queueSfx("brick");
        spawnExplosion(b.x, b.y, "#c2410c", 6);
        state.bullets.splice(i, 1);
        continue;
      } else if (tile === 2) {
        if (b.power >= 3) {
          state.map[r][c] = 0;
          queueSfx("brick");
          spawnExplosion(b.x, b.y, "#94a3b8", 8);
        } else {
          queueSfx("steel");
        }
        state.bullets.splice(i, 1);
        continue;
      } else if (tile === 5) {
        state.map[r][c] = 6;
        state.eagleAlive = false;
        queueSfx("bigExplode");
        spawnExplosion(c * TILE + 16, r * TILE + 16, "#ef4444", 30);
        state.bullets.splice(i, 1);
        finishGame("老鹰基地被击毁！");
        return;
      }

      let destroyed = false;
      for (let j = i - 1; j >= 0; j--) {
        const ob = state.bullets[j];
        if (ob.isPlayer !== b.isPlayer && Math.hypot(ob.x - b.x, ob.y - b.y) < 9) {
          state.bullets.splice(i, 1);
          state.bullets.splice(j, 1);
          i--;
          destroyed = true;
          break;
        }
      }
      if (destroyed) continue;

      if (b.isPlayer) {
        for (let j = state.enemies.length - 1; j >= 0; j--) {
          const e = state.enemies[j];
          if (b.x > e.x && b.x < e.x + e.size && b.y > e.y && b.y < e.y + e.size) {
            state.bullets.splice(i, 1);
            e.hp -= 1;
            if (e.isBonus) {
              e.isBonus = false;
              spawnPowerup();
            }
            if (e.hp <= 0) {
              const pl = state.players[b.ownerIdx] || state.players[0];
              pl.score += e.points;
              state.kills += 1;
              queueSfx("explode");
              spawnExplosion(e.x + 14, e.y + 14, e.color, 14);
              addPopup(`+${e.points}`, e.x + 14, e.y, "#fde047");
              state.enemies.splice(j, 1);
              updateHUD();
            } else {
              queueSfx("steel");
            }
            break;
          }
        }
      } else {
        for (const p of state.players) {
          if (p.alive && b.x > p.x && b.x < p.x + p.size && b.y > p.y && b.y < p.y + p.size) {
            state.bullets.splice(i, 1);
            killPlayer(p);
            break;
          }
        }
      }
    }

    for (let i = state.powerups.length - 1; i >= 0; i--) {
      state.powerups[i].life -= dt;
      if (state.powerups[i].life <= 0) state.powerups.splice(i, 1);
    }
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

    if (state.enemiesToSpawn === 0 && state.enemies.length === 0 && state.phase === "playing") {
      queueSfx("clear");
      loadStage(state.stage + 1, true);
    }

    if (state.mode === "host") {
      state.netSyncAcc += dt;
      if (state.netSyncAcc >= 0.045) {
        state.netSyncAcc = 0;
        sendStateSnapshot();
      }
    }
  }

  function drawTank(t, nowSec) {
    ctx.save();
    ctx.translate(t.x + t.size * 0.5, t.y + t.size * 0.5);
    ctx.rotate(DIRS[t.dir].ang);

    const bodyCol =
      t.isBonus && Math.floor(nowSec * 10) % 2 === 0
        ? "#ef4444"
        : t.hp === 2
          ? "#a3e635"
          : t.color;

    ctx.fillStyle = "#374151";
    ctx.fillRect(-13, -12, 5, 24);
    ctx.fillRect(8, -12, 5, 24);
    ctx.fillStyle = bodyCol;
    ctx.fillRect(-8, -10, 16, 20);
    ctx.fillStyle = t.accent || "#1f2937";
    ctx.fillRect(-5, -5, 10, 10);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(-2, -15, 4, 11);
    ctx.restore();

    if (t.shield > 0) {
      ctx.save();
      ctx.strokeStyle = Math.floor(nowSec * 14) % 2 === 0 ? "#38bdf8" : "#fde047";
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x - 2, t.y - 2, t.size + 4, t.size + 4);
      ctx.restore();
    }
  }

  function render(nowMs) {
    const nowSec = nowMs / 1000;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, BOARD, BOARD);

    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const t = state.map[r]?.[c];
        const x = c * TILE;
        const y = r * TILE;
        if (t === 1) {
          ctx.fillStyle = "#b45309";
          ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
          ctx.strokeStyle = "#451a03";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
          ctx.beginPath();
          ctx.moveTo(x, y + 16);
          ctx.lineTo(x + TILE, y + 16);
          ctx.moveTo(x + 16, y);
          ctx.lineTo(x + 16, y + 16);
          ctx.stroke();
        } else if (t === 2) {
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
          ctx.fillStyle = "#e2e8f0";
          ctx.fillRect(x + 6, y + 6, TILE - 12, TILE - 12);
        } else if (t === 3) {
          ctx.fillStyle = Math.floor(nowSec * 3) % 2 === 0 ? "#1d4ed8" : "#2563eb";
          ctx.fillRect(x, y, TILE, TILE);
        } else if (t === 5 || t === 6) {
          ctx.fillStyle = t === 5 ? "#facc15" : "#4b5563";
          ctx.font = "24px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(t === 5 ? "🦅" : "💀", x + 16, y + 17);
        }
      }
    }

    for (const e of state.enemies) drawTank(e, nowSec);
    for (const p of state.players) {
      if (p.alive) drawTank(p, nowSec);
    }

    ctx.fillStyle = "#fef08a";
    for (const b of state.bullets) {
      ctx.fillRect(b.x - 2.5, b.y - 2.5, 5, 5);
    }

    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        if (state.map[r]?.[c] === 4) {
          ctx.fillStyle = "rgba(22, 163, 74, 0.86)";
          ctx.fillRect(c * TILE + 1, r * TILE + 1, TILE - 2, TILE - 2);
        }
      }
    }

    for (const pw of state.powerups) {
      if (pw.life < 3 && Math.floor(nowSec * 10) % 2 === 0) continue;
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = pw.col;
      ctx.lineWidth = 2;
      ctx.fillRect(pw.x, pw.y, pw.size, pw.size);
      ctx.strokeRect(pw.x, pw.y, pw.size, pw.size);
      ctx.font = "15px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pw.icon, pw.x + 12, pw.y + 13);
    }

    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.r * 0.5, pt.y - pt.r * 0.5, pt.r, pt.r);
      ctx.restore();
    }

    for (const pop of state.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.font = '800 13px "Microsoft YaHei", sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    if (state.stageBanner > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
      ctx.fillRect(0, BOARD * 0.4, BOARD, 64);
      ctx.font = '900 26px "Microsoft YaHei", sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = "#facc15";
      ctx.fillText(`STAGE ${state.stage} · 每关 5 条命`, BOARD * 0.5, BOARD * 0.4 + 40);
      ctx.restore();
    }
  }

  // Auto-join if ?room=XXXX in URL
  const urlRoom = new URLSearchParams(location.search).get("room");
  if (urlRoom) {
    onlineBox.classList.remove("hidden");
    inputRoomCode.value = urlRoom;
    window.addEventListener("load", () => setTimeout(() => joinRoom(urlRoom), 400));
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render(now);
    requestAnimationFrame(loop);
  }
  parseStage(1);
  resizeCanvas();
  requestAnimationFrame(loop);
})();
