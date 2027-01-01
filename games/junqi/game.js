(() => {
  const canvas = document.getElementById("board-canvas");
  const ctx = canvas.getContext("2d");
  const audio = new window.JunqiAudio();

  // DOM
  const modePill = document.getElementById("mode-pill");
  const turnBanner = document.getElementById("turn-banner");
  const setupPanel = document.getElementById("setup-panel");
  const battlePanel = document.getElementById("battle-panel");
  const setupHint = document.getElementById("setup-hint");
  const redCountEl = document.getElementById("red-count");
  const blueCountEl = document.getElementById("blue-count");
  const battleLogEl = document.getElementById("battle-log");

  const menuOverlay = document.getElementById("menu-overlay");
  const overOverlay = document.getElementById("over-overlay");
  const onlineBox = document.getElementById("online-box");
  const roomCreatedBox = document.getElementById("room-created");
  const roomCodeDisplay = document.getElementById("room-code-display");
  const onlineStatus = document.getElementById("online-status");
  const inputRoomCode = document.getElementById("input-room-code");
  const joinStatus = document.getElementById("join-status");

  const overBadge = document.getElementById("over-badge");
  const overTitle = document.getElementById("over-title");
  const overReason = document.getElementById("over-reason");

  // Piece definitions (rank 1..9 movable, 10=bomb, 11=mine, 12=flag)
  const PIECE_DEFS = {
    9: { name: "司令", short: "司", movable: true },
    8: { name: "军长", short: "军", movable: true },
    7: { name: "师长", short: "师", movable: true },
    6: { name: "旅长", short: "旅", movable: true },
    5: { name: "团长", short: "团", movable: true },
    4: { name: "营长", short: "营", movable: true },
    3: { name: "连长", short: "连", movable: true },
    2: { name: "排长", short: "排", movable: true },
    1: { name: "工兵", short: "工", movable: true },
    10: { name: "炸弹", short: "炸", movable: true },
    11: { name: "地雷", short: "雷", movable: false },
    12: { name: "军旗", short: "旗", movable: false },
  };

  // Standard 25-piece roster
  const ROSTER = [9, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 10, 10, 11, 11, 11, 12];

  // Board geometry: 12 rows (0..11) x 5 cols (0..4)
  // Blue occupies rows 0..5 (HQ at row 0, col 1 & 3), Red occupies rows 6..11 (HQ at row 11, col 1 & 3)
  const ROWS = 12;
  const COLS = 5;

  const CAMPS = new Set([
    "2,1", "2,3", "3,2", "4,1", "4,3",
    "7,1", "7,3", "8,2", "9,1", "9,3",
  ]);
  const HQS = new Set(["0,1", "0,3", "11,1", "11,3"]);

  const keyOf = (r, c) => `${r},${c}`;
  const isCamp = (r, c) => CAMPS.has(keyOf(r, c));
  const isHQ = (r, c) => HQS.has(keyOf(r, c));

  // Build adjacency graph (road + rail)
  function isRailNode(r, c) {
    if (r === 1 || r === 5 || r === 6 || r === 10) return true;
    if ((c === 0 || c === 4) && r >= 1 && r <= 10) return true;
    return false;
  }

  function areRailConnected(r1, c1, r2, c2) {
    if (!isRailNode(r1, c1) || !isRailNode(r2, c2)) return false;
    const dr = Math.abs(r1 - r2);
    const dc = Math.abs(c1 - c2);
    if (dr + dc !== 1) return false;
    // Frontline crossing between row 5 and 6 only allowed on cols 0, 2, 4 (cols 1 & 3 are mountains)
    if ((r1 === 5 && r2 === 6) || (r1 === 6 && r2 === 5)) {
      return c1 === 0 || c1 === 2 || c1 === 4;
    }
    if (r1 === r2 && (r1 === 1 || r1 === 5 || r1 === 6 || r1 === 10)) return true;
    if (c1 === c2 && (c1 === 0 || c1 === 4) && Math.min(r1, r2) >= 1 && Math.max(r1, r2) <= 10) return true;
    return false;
  }

  function getAdjacentMoves(r, c) {
    const out = [];
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
      // Mountain barrier between row 5 & 6 at cols 1 & 3
      if (((r === 5 && nr === 6) || (r === 6 && nr === 5)) && (c === 1 || c === 3)) continue;
      out.push([nr, nc]);
    }
    // Diagonal moves into or out of camps
    const diags = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of diags) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
      if (isCamp(r, c) || isCamp(nr, nc)) {
        // Don't cross frontline diagonally
        if ((r <= 5 && nr >= 6) || (r >= 6 && nr <= 5)) continue;
        out.push([nr, nc]);
      }
    }
    return out;
  }

  // Preset formations for Red (rows 6..11, 25 non-camp cells)
  function getSideSlots(side) {
    const slots = [];
    const rStart = side === "red" ? 6 : 0;
    const rEnd = side === "red" ? 11 : 5;
    for (let r = rStart; r <= rEnd; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!isCamp(r, c)) slots.push([r, c]);
      }
    }
    return slots;
  }

  function generateFormation(side, preset = "defense") {
    // Build in Red orientation (local row 0 = frontline, local row 5 = backline/HQ), then mirror for Blue
    const grid = Array.from({ length: 6 }, () => Array(5).fill(null));
    const localCamps = new Set(["1,1", "1,3", "2,2", "3,1", "3,3"]);

    const presets = {
      defense: [
        [7, 6, 5, 6, 7],
        [10, null, 8, null, 10],
        [4, 3, null, 3, 4],
        [1, null, 9, null, 1],
        [5, 11, 2, 11, 3],
        [2, 12, 11, 1, 2],
      ],
      blitz: [
        [9, 8, 7, 7, 6],
        [10, null, 6, null, 10],
        [5, 5, null, 4, 4],
        [1, null, 3, null, 1],
        [3, 11, 3, 11, 2],
        [2, 1, 2, 12, 11],
      ],
      flank: [
        [8, 5, 4, 5, 9],
        [7, null, 10, null, 7],
        [6, 3, null, 3, 6],
        [10, null, 4, null, 1],
        [1, 11, 2, 11, 3],
        [2, 12, 11, 1, 2],
      ],
    };

    if (preset !== "random" && presets[preset]) {
      const tpl = presets[preset];
      for (let lr = 0; lr < 6; lr++) {
        for (let c = 0; c < 5; c++) grid[lr][c] = tpl[lr][c];
      }
    } else {
      // Legal random placement
      const flagCol = Math.random() < 0.5 ? 1 : 3;
      grid[5][flagCol] = 12;
      const back2 = [];
      for (let lr = 4; lr <= 5; lr++) {
        for (let c = 0; c < 5; c++) {
          if (grid[lr][c] === null) back2.push([lr, c]);
        }
      }
      shuffle(back2);
      for (let i = 0; i < 3; i++) {
        const [lr, c] = back2.pop();
        grid[lr][c] = 11;
      }
      const noFront = [];
      for (let lr = 1; lr <= 5; lr++) {
        for (let c = 0; c < 5; c++) {
          if (!localCamps.has(`${lr},${c}`) && grid[lr][c] === null) noFront.push([lr, c]);
        }
      }
      shuffle(noFront);
      for (let i = 0; i < 2; i++) {
        const [lr, c] = noFront.pop();
        grid[lr][c] = 10;
      }
      const rem = [9, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1];
      shuffle(rem);
      for (let lr = 0; lr < 6; lr++) {
        for (let c = 0; c < 5; c++) {
          if (!localCamps.has(`${lr},${c}`) && grid[lr][c] === null) {
            grid[lr][c] = rem.pop();
          }
        }
      }
    }

    const pieces = [];
    for (let lr = 0; lr < 6; lr++) {
      for (let c = 0; c < 5; c++) {
        const rank = grid[lr][c];
        if (rank === null) continue;
        const r = side === "red" ? 6 + lr : 5 - lr;
        const col = side === "red" ? c : 4 - c;
        pieces.push({ r, c: col, side, rank, revealed: false });
      }
    }
    return pieces;
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  function isLegalPlacement(side, r, rank) {
    const lr = side === "red" ? r - 6 : 5 - r;
    if (rank === 12) return lr === 5; // HQ check done with col
    if (rank === 11) return lr >= 4;
    if (rank === 10) return lr >= 1;
    return true;
  }

  // Game state
  const state = {
    mode: "ai", // ai | online
    visibility: "dark", // dark | open
    phase: "menu", // menu | setup | playing | gameover
    mySide: "red",
    turn: "red",
    myReady: false,
    oppReady: false,
    board: Array.from({ length: ROWS }, () => Array(COLS).fill(null)),
    selected: null, // {r, c}
    validTargets: [],
    lastMove: null,
    peer: null,
    conn: null,
    roomCode: "",
  };

  function clearBoard() {
    state.board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function placeSidePieces(side, list) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] && state.board[r][c].side === side) {
          state.board[r][c] = null;
        }
      }
    }
    for (const p of list) {
      state.board[p.r][p.c] = { side: p.side, rank: p.rank, revealed: Boolean(p.revealed) };
    }
  }

  function exportSidePieces(side) {
    const out = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = state.board[r][c];
        if (p && p.side === side) out.push({ r, c, side, rank: p.rank, revealed: p.revealed });
      }
    }
    return out;
  }

  function countPieces(side) {
    let n = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] && state.board[r][c].side === side) n++;
      }
    }
    return n;
  }

  function addLog(msg) {
    const div = document.createElement("div");
    div.textContent = msg;
    battleLogEl.prepend(div);
  }

  function getValidMoves(r, c) {
    const p = state.board[r][c];
    if (!p || !PIECE_DEFS[p.rank].movable || isHQ(r, c)) return [];
    const targets = new Map();

    const tryAdd = (nr, nc) => {
      const occ = state.board[nr][nc];
      if (!occ) {
        targets.set(keyOf(nr, nc), [nr, nc]);
      } else if (occ.side !== p.side && !isCamp(nr, nc)) {
        targets.set(keyOf(nr, nc), [nr, nc]);
      }
    };

    // 1. Single-step adjacent moves
    for (const [nr, nc] of getAdjacentMoves(r, c)) {
      tryAdd(nr, nc);
    }

    // 2. Rail moves
    if (isRailNode(r, c)) {
      if (p.rank === 1) {
        // Engineer BFS across connected rail nodes
        const visited = new Set([keyOf(r, c)]);
        const queue = [[r, c]];
        while (queue.length > 0) {
          const [cr, cc] = queue.shift();
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
            const k = keyOf(nr, nc);
            if (visited.has(k) || !areRailConnected(cr, cc, nr, nc)) continue;
            visited.add(k);
            const occ = state.board[nr][nc];
            if (!occ) {
              targets.set(k, [nr, nc]);
              queue.push([nr, nc]);
            } else if (occ.side !== p.side && !isCamp(nr, nc)) {
              targets.set(k, [nr, nc]);
            }
          }
        }
      } else {
        // Straight-line rail movement
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          let cr = r;
          let cc = c;
          while (true) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) break;
            if (!areRailConnected(cr, cc, nr, nc)) break;
            const occ = state.board[nr][nc];
            if (!occ) {
              targets.set(keyOf(nr, nc), [nr, nc]);
              cr = nr;
              cc = nc;
            } else {
              if (occ.side !== p.side && !isCamp(nr, nc)) {
                targets.set(keyOf(nr, nc), [nr, nc]);
              }
              break;
            }
          }
        }
      }
    }

    return Array.from(targets.values());
  }

  function hasAnyLegalMove(side) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = state.board[r][c];
        if (p && p.side === side && getValidMoves(r, c).length > 0) return true;
      }
    }
    return false;
  }

  function revealFlag(side) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = state.board[r][c];
        if (p && p.side === side && p.rank === 12) {
          p.revealed = true;
        }
      }
    }
  }

  function resolveCombat(att, def) {
    // Returns 'win' | 'lose' | 'trade' | 'flag'
    if (def.rank === 12) return "flag";
    if (att.rank === 10 || def.rank === 10) return "trade";
    if (def.rank === 11) return att.rank === 1 ? "win" : "lose";
    if (att.rank > def.rank) return "win";
    if (att.rank < def.rank) return "lose";
    return "trade";
  }

  function applyMove(fr, fc, tr, tc, fromRemote = false) {
    const att = state.board[fr][fc];
    if (!att) return;
    const def = state.board[tr][tc];
    const sideLabel = att.side === "red" ? "红方" : "蓝方";
    let winner = null;
    let winReason = "";

    state.lastMove = { fr, fc, tr, tc };

    if (!def) {
      state.board[tr][tc] = att;
      state.board[fr][fc] = null;
      audio.playMove();
    } else {
      const outcome = resolveCombat(att, def);
      if (outcome === "flag") {
        state.board[tr][tc] = att;
        state.board[fr][fc] = null;
        audio.playWin();
        addLog(`🚩 ${sideLabel}扛下敌方军旗，大获全胜！`);
        winner = att.side;
        winReason = `${sideLabel}成功夺取敌方军旗！`;
      } else if (outcome === "win") {
        if (def.rank === 9) {
          revealFlag(def.side);
          addLog(`📢 ${def.side === "red" ? "红方" : "蓝方"}司令阵亡，军旗已暴露！`);
        }
        state.board[tr][tc] = att;
        state.board[fr][fc] = null;
        audio.playCapture();
        const detail =
          state.visibility === "open"
            ? `${PIECE_DEFS[att.rank].name} 吃掉 ${PIECE_DEFS[def.rank].name}`
            : def.rank === 11
              ? "工兵成功排雷！"
              : "进攻得手，消灭敌子！";
        addLog(`⚔️ ${sideLabel}：${detail}`);
      } else if (outcome === "lose") {
        if (att.rank === 9) {
          revealFlag(att.side);
          addLog(`📢 ${sideLabel}司令阵亡，军旗已暴露！`);
        }
        state.board[fr][fc] = null;
        audio.playCapture();
        addLog(`🛡️ ${sideLabel}进攻受挫，损失一子。`);
      } else {
        if (att.rank === 9) revealFlag(att.side);
        if (def.rank === 9) revealFlag(def.side);
        state.board[tr][tc] = null;
        state.board[fr][fc] = null;
        if (att.rank === 10 || def.rank === 10) audio.playBomb();
        else audio.playTrade();
        addLog(`💥 双方激烈交火，同归于尽！`);
      }
    }

    state.selected = null;
    state.validTargets = [];
    redCountEl.textContent = countPieces("red");
    blueCountEl.textContent = countPieces("blue");

    if (!fromRemote && state.mode === "online" && state.conn && state.conn.open) {
      state.conn.send({ type: "move", fr, fc, tr, tc });
    }

    if (winner) {
      finishGame(winner, winReason);
      return;
    }

    state.turn = state.turn === "red" ? "blue" : "red";
    if (!hasAnyLegalMove(state.turn)) {
      const w = state.turn === "red" ? "blue" : "red";
      finishGame(w, `${state.turn === "red" ? "红方" : "蓝方"}已无子可动！`);
      return;
    }

    updateTurnUI();
    render();

    if (state.mode === "ai" && state.phase === "playing" && state.turn !== state.mySide) {
      setTimeout(runAIMove, 480);
    }
  }

  function runAIMove() {
    if (state.phase !== "playing" || state.turn !== "blue") return;
    const moves = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = state.board[r][c];
        if (!p || p.side !== "blue") continue;
        for (const [tr, tc] of getValidMoves(r, c)) {
          const def = state.board[tr][tc];
          let score = Math.random() * 6 + (tr - r) * 2.2;
          if (isCamp(tr, tc)) score += 9;
          if (def) {
            if (def.rank === 12) score += 1000;
            else if (def.rank === 11 && p.rank === 1) score += 75;
            else if (p.rank === 10 && def.rank >= 7) score += 60;
            else if (def.rank === 11 && p.rank !== 1) score -= 45;
            else if (p.rank > def.rank && def.rank !== 10) score += 35 + def.rank * 3;
            else if (p.rank === def.rank) score += 12;
            else score -= 18;
          }
          // Protect own HQ area
          if (r <= 1 && tr > 2) score -= 4;
          moves.push({ fr: r, fc: c, tr, tc, score });
        }
      }
    }
    if (moves.length === 0) {
      finishGame("red", "蓝方已无子可动！");
      return;
    }
    moves.sort((a, b) => b.score - a.score);
    const pick = moves[Math.min(moves.length - 1, Math.floor(Math.random() * Math.min(3, moves.length)))];
    applyMove(pick.fr, pick.fc, pick.tr, pick.tc, true);
  }

  function finishGame(winner, reason) {
    state.phase = "gameover";
    // Reveal all pieces at end
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c]) state.board[r][c].revealed = true;
      }
    }
    render();
    const isMe = winner === state.mySide;
    window.GameHallScores?.record({
      gameId: "junqi",
      gameTitle: "🎖️ 经典军棋",
      score: isMe ? 100 : 0,
      detail: `${state.mode === "ai" ? "人机对战" : "网络联机"} · ${isMe ? "胜利" : "战败"}`,
    });
    overBadge.textContent = isMe ? "🏆 胜利" : "⚔️ 战败";
    overTitle.textContent = winner === "red" ? "红方获胜！" : "蓝方获胜！";
    overReason.textContent = reason;
    overOverlay.classList.remove("hidden");
  }

  function updateTurnUI() {
    if (state.phase === "setup") {
      turnBanner.textContent = state.myReady ? "已就绪，等待对手开战..." : "请一键布局并点击开战";
      turnBanner.className = "turn-banner";
    } else if (state.phase === "playing") {
      const isMine = state.turn === state.mySide;
      turnBanner.textContent =
        state.turn === "red"
          ? `红方回合${isMine ? "（轮到你）" : ""}`
          : `蓝方回合${isMine ? "（轮到你）" : ""}`;
      turnBanner.className = `turn-banner ${state.turn}`;
    }
  }

  // Board rendering & coordinate mapping (flips automatically if mySide === 'blue')
  let boardW = 360;
  let boardH = 620;
  let cellW = 64;
  let cellH = 46;
  let padX = 24;
  let padY = 24;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeBoard() {
    const wrap = canvas.parentElement;
    const rect = wrap.getBoundingClientRect();
    const maxW = Math.max(260, rect.width - 8);
    const maxH = Math.max(360, rect.height - 8);
    const ratio = 0.62;
    if (maxW / maxH > ratio) {
      boardH = Math.floor(maxH);
      boardW = Math.floor(boardH * ratio);
    } else {
      boardW = Math.floor(maxW);
      boardH = Math.floor(boardW / ratio);
    }
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${boardW}px`;
    canvas.style.height = `${boardH}px`;
    canvas.width = Math.floor(boardW * dpr);
    canvas.height = Math.floor(boardH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    padX = Math.max(16, boardW * 0.08);
    padY = Math.max(16, boardH * 0.045);
    cellW = (boardW - padX * 2) / (COLS - 1);
    cellH = (boardH - padY * 2) / (ROWS - 1 + 0.55); // extra gap for frontline river
    render();
  }
  window.addEventListener("resize", resizeBoard);
  window.addEventListener("orientationchange", () => setTimeout(resizeBoard, 150));

  function toViewRC(r, c) {
    return state.mySide === "red" ? [r, c] : [ROWS - 1 - r, COLS - 1 - c];
  }
  function fromViewRC(vr, vc) {
    return state.mySide === "red" ? [vr, vc] : [ROWS - 1 - vr, COLS - 1 - vc];
  }
  function cellCenter(r, c) {
    const [vr, vc] = toViewRC(r, c);
    const riverGap = vr >= 6 ? cellH * 0.55 : 0;
    return {
      x: padX + vc * cellW,
      y: padY + vr * cellH + riverGap,
    };
  }

  function render() {
    ctx.clearRect(0, 0, boardW, boardH);

    // Classic military green-tan board background
    const bg = ctx.createLinearGradient(0, 0, 0, boardH);
    bg.addColorStop(0, "#d8cfb8");
    bg.addColorStop(1, "#c7bc9e");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, boardW, boardH);

    // Frontline mountain banner
    const r5 = cellCenter(state.mySide === "red" ? 5 : 6, 0).y;
    const r6 = cellCenter(state.mySide === "red" ? 6 : 5, 0).y;
    const midY = (r5 + r6) * 0.5;
    ctx.fillStyle = "rgba(88, 112, 82, 0.24)";
    ctx.fillRect(0, Math.min(r5, r6) + 4, boardW, Math.abs(r6 - r5) - 8);
    ctx.fillStyle = "#4b5563";
    ctx.font = `700 ${Math.max(10, Math.round(cellH * 0.28))}px "Microsoft YaHei", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("山 界", cellCenter(0, 1).x, midY);
    ctx.fillText("山 界", cellCenter(0, 3).x, midY);

    // Draw road lines
    ctx.strokeStyle = "#4a5548";
    ctx.lineWidth = 1.6;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const a = cellCenter(r, c);
        for (const [nr, nc] of getAdjacentMoves(r, c)) {
          if (nr < r || (nr === r && nc < c)) continue;
          const b = cellCenter(nr, nc);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // Draw railway lines (thick dashed black/white)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const a = cellCenter(r, c);
        for (const [dr, dc] of [[1, 0], [0, 1]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= ROWS || nc >= COLS || !areRailConnected(r, c, nr, nc)) continue;
          const b = cellCenter(nr, nc);
          ctx.save();
          ctx.strokeStyle = "#1f2937";
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.strokeStyle = "#f8fafc";
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    const pw = Math.min(cellW * 0.84, 54);
    const ph = Math.min(cellH * 0.76, 34);

    // Draw stations, camps, HQs
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const { x, y } = cellCenter(r, c);
        if (isCamp(r, c)) {
          ctx.beginPath();
          ctx.arc(x, y, Math.min(pw, ph) * 0.56, 0, Math.PI * 2);
          ctx.fillStyle = "#efe9d6";
          ctx.fill();
          ctx.strokeStyle = "#2d6a4f";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = "#2d6a4f";
          ctx.font = `700 ${Math.max(9, Math.round(ph * 0.34))}px "Microsoft YaHei", sans-serif`;
          ctx.fillText("行营", x, y);
        } else if (isHQ(r, c)) {
          ctx.fillStyle = "#e6d8b5";
          ctx.strokeStyle = "#9a3412";
          ctx.lineWidth = 2;
          ctx.fillRect(x - pw * 0.5, y - ph * 0.5, pw, ph);
          ctx.strokeRect(x - pw * 0.5, y - ph * 0.5, pw, ph);
          ctx.fillStyle = "#9a3412";
          ctx.font = `700 ${Math.max(9, Math.round(ph * 0.32))}px "Microsoft YaHei", sans-serif`;
          ctx.fillText("大本营", x, y);
        } else {
          ctx.fillStyle = "#ebe3ce";
          ctx.strokeStyle = "#5c6659";
          ctx.lineWidth = 1.2;
          ctx.fillRect(x - pw * 0.44, y - ph * 0.42, pw * 0.88, ph * 0.84);
          ctx.strokeRect(x - pw * 0.44, y - ph * 0.42, pw * 0.88, ph * 0.84);
        }
      }
    }

    // Highlight last move
    if (state.lastMove) {
      [
        [state.lastMove.fr, state.lastMove.fc],
        [state.lastMove.tr, state.lastMove.tc],
      ].forEach(([r, c]) => {
        const { x, y } = cellCenter(r, c);
        ctx.strokeStyle = "rgba(245, 158, 11, 0.85)";
        ctx.lineWidth = 3;
        ctx.strokeRect(x - pw * 0.54, y - ph * 0.54, pw * 1.08, ph * 1.08);
      });
    }

    // Highlight valid targets
    for (const [tr, tc] of state.validTargets) {
      const { x, y } = cellCenter(tr, tc);
      ctx.beginPath();
      ctx.arc(x, y, Math.min(pw, ph) * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = state.board[tr][tc] ? "rgba(239, 68, 68, 0.55)" : "rgba(34, 197, 94, 0.55)";
      ctx.fill();
    }

    // Draw pieces
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = state.board[r][c];
        if (!p) continue;
        const { x, y } = cellCenter(r, c);
        const isSel = state.selected && state.selected.r === r && state.selected.c === c;
        const showFace =
          p.side === state.mySide ||
          state.visibility === "open" ||
          p.revealed ||
          state.phase === "gameover";

        ctx.save();
        ctx.fillStyle = p.side === "red" ? "#b91c1c" : "#1d4ed8";
        ctx.strokeStyle = isSel ? "#fde047" : "#fef3c7";
        ctx.lineWidth = isSel ? 3 : 1.6;
        if (isSel) {
          ctx.shadowColor = "#fde047";
          ctx.shadowBlur = 12;
        }
        ctx.beginPath();
        ctx.roundRect(x - pw * 0.48, y - ph * 0.46, pw * 0.96, ph * 0.92, 6);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fffbeb";
        ctx.font = `900 ${Math.max(11, Math.round(ph * 0.48))}px "Microsoft YaHei", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(showFace ? PIECE_DEFS[p.rank].name : "★", x, y + 1);
        ctx.restore();
      }
    }
  }

  // Board click handler
  canvas.addEventListener("pointerdown", (e) => {
    if (state.phase !== "setup" && state.phase !== "playing") return;
    audio.ensure();
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let bestDist = 999;
    let hit = null;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const { x, y } = cellCenter(r, c);
        const d = Math.hypot(mx - x, my - y);
        if (d < Math.max(cellW, cellH) * 0.55 && d < bestDist) {
          bestDist = d;
          hit = { r, c };
        }
      }
    }
    if (!hit) return;

    if (state.phase === "setup") {
      if (state.myReady) return;
      const p = state.board[hit.r][hit.c];
      if (!p || p.side !== state.mySide) return;
      if (!state.selected) {
        state.selected = hit;
      } else if (state.selected.r === hit.r && state.selected.c === hit.c) {
        state.selected = null;
      } else {
        // Swap two own pieces if legal
        const p1 = state.board[state.selected.r][state.selected.c];
        const p2 = p;
        const ok1 =
          isLegalPlacement(state.mySide, hit.r, p1.rank) &&
          (p1.rank !== 12 || isHQ(hit.r, hit.c));
        const ok2 =
          isLegalPlacement(state.mySide, state.selected.r, p2.rank) &&
          (p2.rank !== 12 || isHQ(state.selected.r, state.selected.c));
        if (ok1 && ok2) {
          state.board[hit.r][hit.c] = p1;
          state.board[state.selected.r][state.selected.c] = p2;
          audio.playMove();
          setupHint.textContent = "已交换位置，可继续微调或点击「一键开战」。";
        } else {
          setupHint.textContent = "⚠️ 违反布阵规则：军旗须在大本营，地雷在后两排，炸弹不在第一排。";
        }
        state.selected = null;
      }
      render();
      return;
    }

    // Playing phase
    if (state.turn !== state.mySide) return;
    const isTarget = state.validTargets.some(([tr, tc]) => tr === hit.r && tc === hit.c);
    if (state.selected && isTarget) {
      applyMove(state.selected.r, state.selected.c, hit.r, hit.c, false);
      return;
    }

    const clicked = state.board[hit.r][hit.c];
    if (clicked && clicked.side === state.mySide) {
      state.selected = hit;
      state.validTargets = getValidMoves(hit.r, hit.c);
    } else {
      state.selected = null;
      state.validTargets = [];
    }
    render();
  });

  // Flow transitions
  function enterSetup(mode, mySide) {
    state.mode = mode;
    state.mySide = mySide;
    state.phase = "setup";
    state.myReady = false;
    state.oppReady = false;
    state.selected = null;
    state.validTargets = [];
    state.lastMove = null;
    state.visibility = document.querySelector('input[name="vis"]:checked').value;

    clearBoard();
    placeSidePieces(mySide, generateFormation(mySide, "defense"));
    if (mode === "ai") {
      const oppSide = mySide === "red" ? "blue" : "red";
      const aiPresets = ["defense", "blitz", "flank", "random"];
      placeSidePieces(oppSide, generateFormation(oppSide, aiPresets[Math.floor(Math.random() * aiPresets.length)]));
      state.oppReady = true;
    }

    menuOverlay.classList.add("hidden");
    overOverlay.classList.add("hidden");
    setupPanel.classList.remove("hidden");
    battlePanel.classList.add("hidden");
    battleLogEl.innerHTML = "";
    modePill.textContent = mode === "ai" ? "🤖 人机对战" : `🌐 联机 (${state.roomCode})`;
    updateTurnUI();
    resizeBoard();
  }

  function startBattle() {
    state.phase = "playing";
    state.turn = "red";
    state.selected = null;
    state.validTargets = [];
    setupPanel.classList.add("hidden");
    battlePanel.classList.remove("hidden");
    redCountEl.textContent = countPieces("red");
    blueCountEl.textContent = countPieces("blue");
    addLog("⚔️ 双方布阵完毕，红方先手开战！");
    updateTurnUI();
    resizeBoard();
  }

  // Online Multiplayer via PeerJS (WebRTC)
  function initPeer(peerId, onReady) {
    if (typeof window.Peer === "undefined") {
      onlineStatus.textContent = "⚠️ 联机组件仍在加载，请稍候 2 秒重试。";
      joinStatus.textContent = "⚠️ 联机组件仍在加载，请稍候 2 秒重试。";
      return;
    }
    if (state.peer) {
      try { state.peer.destroy(); } catch (_) {}
    }
    const peer = peerId ? new window.Peer(peerId) : new window.Peer();
    state.peer = peer;
    peer.on("open", (id) => onReady(peer, id));
    peer.on("error", (err) => {
      const msg = `联机连接异常：${err.type || err.message}`;
      onlineStatus.textContent = msg;
      joinStatus.textContent = msg;
    });
  }

  function bindConnection(conn, isHost) {
    state.conn = conn;
    conn.on("open", () => {
      if (isHost) {
        const vis = document.querySelector('input[name="vis"]:checked').value;
        conn.send({ type: "init", visibility: vis });
        enterSetup("online", "red");
      }
    });
    conn.on("data", (msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "init") {
        const radio = document.querySelector(`input[name="vis"][value="${msg.visibility}"]`);
        if (radio) radio.checked = true;
        enterSetup("online", "blue");
      } else if (msg.type === "ready") {
        placeSidePieces(msg.side, msg.pieces);
        state.oppReady = true;
        if (state.myReady && state.oppReady) startBattle();
        else updateTurnUI();
      } else if (msg.type === "move") {
        applyMove(msg.fr, msg.fc, msg.tr, msg.tc, true);
      } else if (msg.type === "resign") {
        finishGame(state.mySide, "对方已认输，你获得了胜利！");
      } else if (msg.type === "rematch") {
        enterSetup("online", state.mySide);
      }
    });
    conn.on("close", () => {
      if (state.phase === "playing" || state.phase === "setup") {
        addLog("⚠️ 对手已断开连接。");
        turnBanner.textContent = "对手已断线";
      }
    });
  }

  // UI Event Bindings
  document.getElementById("btn-start-ai").addEventListener("click", () => enterSetup("ai", "red"));
  document.getElementById("btn-open-online").addEventListener("click", () => {
    onlineBox.classList.toggle("hidden");
  });

  document.getElementById("btn-create-room").addEventListener("click", () => {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    state.roomCode = code;
    roomCodeDisplay.textContent = code;
    roomCreatedBox.classList.remove("hidden");
    onlineStatus.textContent = "正在连接联机大厅...";
    initPeer(`junqi-room-${code}`, (peer) => {
      onlineStatus.textContent = "房间已就绪！把房号或邀请链接发给好友即可开战。";
      peer.on("connection", (conn) => {
        onlineStatus.textContent = "对手已加入，正在进入布阵...";
        bindConnection(conn, true);
      });
    });
  });

  document.getElementById("btn-copy-link").addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}?room=${state.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      onlineStatus.textContent = "✅ 邀请链接已复制，快发给好友吧！";
    } catch (_) {
      onlineStatus.textContent = `请复制链接：${url}`;
    }
  });

  function joinRoom(code) {
    const clean = code.trim();
    if (!clean) {
      joinStatus.textContent = "请输入 4 位房间号";
      return;
    }
    state.roomCode = clean;
    joinStatus.textContent = `正在加入房间 ${clean}...`;
    initPeer(null, (peer) => {
      const conn = peer.connect(`junqi-room-${clean}`, { reliable: true });
      bindConnection(conn, false);
    });
  }

  document.getElementById("btn-join-room").addEventListener("click", () => joinRoom(inputRoomCode.value));

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.phase !== "setup" || state.myReady) return;
      placeSidePieces(state.mySide, generateFormation(state.mySide, btn.dataset.preset));
      state.selected = null;
      audio.playMove();
      render();
    });
  });

  document.getElementById("btn-ready").addEventListener("click", () => {
    if (state.phase !== "setup" || state.myReady) return;
    state.myReady = true;
    state.selected = null;
    if (state.mode === "online" && state.conn && state.conn.open) {
      state.conn.send({
        type: "ready",
        side: state.mySide,
        pieces: exportSidePieces(state.mySide),
      });
    }
    if (state.myReady && state.oppReady) {
      startBattle();
    } else {
      updateTurnUI();
      setupHint.textContent = "已就绪！等待对手完成一键布局...";
    }
  });

  document.getElementById("btn-resign").addEventListener("click", () => {
    if (state.phase !== "playing") return;
    const opp = state.mySide === "red" ? "blue" : "red";
    if (state.mode === "online" && state.conn && state.conn.open) {
      state.conn.send({ type: "resign" });
    }
    finishGame(opp, "你选择了认输。");
  });

  document.getElementById("btn-new").addEventListener("click", () => {
    if (state.mode === "online" && state.conn && state.conn.open) {
      state.conn.send({ type: "rematch" });
    }
    enterSetup(state.mode, state.mySide);
  });

  document.getElementById("btn-rematch").addEventListener("click", () => {
    if (state.mode === "online" && state.conn && state.conn.open) {
      state.conn.send({ type: "rematch" });
    }
    enterSetup(state.mode, state.mySide);
  });

  document.getElementById("btn-over-menu").addEventListener("click", () => {
    overOverlay.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
  });
  document.getElementById("btn-menu").addEventListener("click", () => {
    menuOverlay.classList.remove("hidden");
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
    setTimeout(resizeBoard, 120);
  });

  // Auto-join if ?room=XXXX in URL
  const urlRoom = new URLSearchParams(location.search).get("room");
  if (urlRoom) {
    onlineBox.classList.remove("hidden");
    inputRoomCode.value = urlRoom;
    window.addEventListener("load", () => setTimeout(() => joinRoom(urlRoom), 400));
  }

  resizeBoard();
})();
