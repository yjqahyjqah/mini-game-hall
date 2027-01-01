/**
 * Shared Player ID & Score History SDK for Mini Game Hall.
 * Local-first persistence (works immediately on GitHub Pages) with optional
 * remote backend sync hook (window.GAME_HALL_API_URL).
 */
(() => {
  const PLAYER_KEY = "mini_game_hall_player_id_v1";
  const HISTORY_KEY = "mini_game_hall_history_v1";
  const MAX_RECORDS = 200;

  function genDefaultId() {
    const num = 1000 + Math.floor(Math.random() * 9000);
    return `玩家-${num}`;
  }

  function getPlayerId() {
    try {
      let id = localStorage.getItem(PLAYER_KEY);
      if (!id || !id.trim()) {
        id = genDefaultId();
        localStorage.setItem(PLAYER_KEY, id);
      }
      return id.trim();
    } catch (_) {
      return "玩家-0000";
    }
  }

  function setPlayerId(newId) {
    const clean = String(newId || "").trim().slice(0, 24);
    if (!clean) return getPlayerId();
    try {
      localStorage.setItem(PLAYER_KEY, clean);
    } catch (_) {}
    return clean;
  }

  function getHistory(gameId = "") {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      return gameId ? list.filter((r) => r.gameId === gameId) : list;
    } catch (_) {
      return [];
    }
  }

  function getBestForGame(gameId) {
    const list = getHistory(gameId);
    if (list.length === 0) return 0;
    return Math.max(...list.map((r) => Number(r.score) || 0));
  }

  function formatNow() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function record({ gameId, gameTitle, score, detail = "" }) {
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: getPlayerId(),
      gameId: String(gameId || "unknown"),
      gameTitle: String(gameTitle || gameId || "小游戏"),
      score: Math.round(Number(score) || 0),
      detail: String(detail || ""),
      time: formatNow(),
    };

    try {
      const list = getHistory();
      list.unshift(entry);
      if (list.length > MAX_RECORDS) list.length = MAX_RECORDS;
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
    } catch (_) {}

    // Optional remote backend sync if configured
    if (window.GAME_HALL_API_URL) {
      fetch(`${window.GAME_HALL_API_URL}/scores`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
      }).catch(() => {});
    }

    return entry;
  }

  function clearHistory() {
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch (_) {}
  }

  window.GameHallScores = {
    getPlayerId,
    setPlayerId,
    getHistory,
    getBestForGame,
    record,
    clearHistory,
  };
})();
