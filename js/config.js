(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  EQ.ARENA = {
    WIDTH: 1120,
    HEIGHT: 640,
    WALL_THICKNESS: 26,
    GRID_SIZE: 40,
  };

  EQ.COLORS = {
    bg: "#0a1122",
    bgInner: "#0d1630",
    gridLine: "rgba(92, 148, 255, 0.08)",
    gridMajor: "rgba(92, 148, 255, 0.16)",
    wall: "#1a2847",
    wallEdge: "#3a5a99",
    obstacle: "#16233d",
    obstacleEdge: "#4a72b8",
    obstacleHighlight: "rgba(120, 175, 255, 0.18)",
    text: "#eaf2ff",
    textMuted: "#8ea3c7",
    cyan: "#38f2ff",
    cyanGlow: "rgba(56, 242, 255, 0.35)",
    amber: "#ffb020",
    amberGlow: "rgba(255, 176, 32, 0.35)",
    crimson: "#ff3b6b",
    crimsonGlow: "rgba(255, 59, 107, 0.38)",
    emerald: "#34f5a8",
    emeraldGlow: "rgba(52, 245, 168, 0.32)",
    violet: "#a77dff",
    violetGlow: "rgba(167, 125, 255, 0.35)",
    white: "#ffffff",
  };

  EQ.PLAYER = {
    RADIUS: 15,
    SPEED: 285,
    ACCEL: 2400,
    FRICTION: 1650,
    MAX_HP: 5,
    FIRE_COOLDOWN: 0.16,
    BULLET_SPEED: 740,
    BULLET_DAMAGE: 1,
    BULLET_RADIUS: 5,
    DASH_SPEED: 760,
    DASH_DURATION: 0.16,
    DASH_COOLDOWN: 1.35,
    INVULN_TIME: 1.05,
  };

  EQ.QUEUE = {
    DUAL_SYNC_WINDOW: 3.8,
    HITSTOP_SYNC: 0.055,
    HITSTOP_DESYNC: 0.07,
    HITSTOP_HIT: 0.022,
    MUTATION_PULSE_DURATION: 0.75,
    SYNC_PULSE_DURATION: 0.65,
  };

  EQ.BEHAVIORS = {
    GUARD: "GUARD",
    PATROL: "PATROL",
    SHIELDED: "SHIELDED",
    TRACK: "TRACK",
    CHARGE: "CHARGE",
    FRENZY: "FRENZY",
    SEEK_DASH: "SEEK_DASH",
    OVERCLOCK: "OVERCLOCK",
    APEX: "APEX",
    BARRAGE: "BARRAGE",
  };

  EQ.BEHAVIOR_META = {
    GUARD: { label: "GUARD", color: "#8ea3c7", tier: "calm" },
    PATROL: { label: "PATROL", color: "#6aa8ff", tier: "calm" },
    SHIELDED: { label: "SHIELD", color: "#a77dff", tier: "calm" },
    TRACK: { label: "TRACK", color: "#38f2ff", tier: "head" },
    CHARGE: { label: "CHARGE", color: "#ffb020", tier: "head" },
    FRENZY: { label: "FRENZY", color: "#ff3b6b", tier: "mutated" },
    SEEK_DASH: { label: "SEEK", color: "#ff3b6b", tier: "mutated" },
    OVERCLOCK: { label: "OVERCLK", color: "#ff5c8a", tier: "mutated" },
    APEX: { label: "APEX", color: "#ffb020", tier: "head" },
    BARRAGE: { label: "BARRAGE", color: "#ff2a5f", tier: "mutated" },
  };

  EQ.ENEMY_TYPES = {
    scout: {
      radius: 20,
      maxHp: 5,
      score: 250,
      speed: 78,
      fireInterval: 1.55,
      projectileSpeed: 295,
    },
    charger: {
      radius: 22,
      maxHp: 6,
      score: 320,
      speed: 96,
      dashSpeed: 410,
      windup: 0.62,
      dashDuration: 0.36,
      dashCooldown: 2.15,
    },
    guard: {
      radius: 24,
      maxHp: 7,
      score: 380,
      speed: 58,
      fireInterval: 1.75,
      projectileSpeed: 265,
      shieldReduction: 0.35,
    },
    dual: {
      radius: 21,
      maxHp: 5,
      score: 400,
      speed: 108,
      fireInterval: 1.4,
      projectileSpeed: 310,
    },
    apex: {
      radius: 30,
      maxHp: 14,
      score: 900,
      speed: 74,
      fireInterval: 1.25,
      projectileSpeed: 305,
    },
  };

  EQ.SCORING = {
    SYNC_KILL_BONUS: 250,
    DUAL_SYNC_BONUS: 650,
    DESYNC_PENALTY: 150,
    TIME_BONUS_PER_SEC: 20,
    MAX_COMBO: 8,
    HIGH_SCORE_KEY: "eq_g0588_best_score_v1",
  };

  EQ.STATES = {
    TITLE: "title",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_CLEAR: "levelClear",
    VICTORY: "victory",
    GAME_OVER: "gameOver",
  };

  EQ.GAME_DT_CAP = 0.05;
})(typeof window !== "undefined" ? window : globalThis);
