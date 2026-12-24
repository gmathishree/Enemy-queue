(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});
  EQ.levels = EQ.levels || {};

  EQ.levels.level1 = {
    id: 1,
    code: "L1",
    name: "Two-Step Protocol",
    subtitle: "Defeat #1 → #2 → #3 → #4 in order against static cover.",
    accentColor: EQ.COLORS.cyan,
    timeLimit: 75,
    playerSpawn: { x: 560, y: 535 },
    parSyncs: 4,

    // Clear visual stencils separating Step 1 (front lane) and Step 2 (rear lane)
    stencils: [
      {
        kind: "zone",
        x: 68,
        y: 268,
        w: 984,
        h: 192,
        color: EQ.COLORS.cyan,
        label: "STEP 1 // BREACH ORDER: 1 → 2",
      },
      {
        kind: "zone",
        x: 68,
        y: 58,
        w: 984,
        h: 184,
        color: EQ.COLORS.violet,
        label: "STEP 2 // SHIFTED COVER: 3 → 4",
      },
      {
        kind: "arrow",
        x1: 278,
        y1: 356,
        x2: 816,
        y2: 356,
        color: EQ.COLORS.cyan,
      },
      {
        kind: "arrow",
        x1: 865,
        y1: 295,
        x2: 800,
        y2: 182,
        color: EQ.COLORS.amber,
      },
      {
        kind: "arrow",
        x1: 715,
        y1: 146,
        x2: 382,
        y2: 146,
        color: EQ.COLORS.violet,
      },
      {
        kind: "text",
        x: 560,
        y: 586,
        text: "BREAK ORDER = MUTATION   •   FOLLOW QUEUE = SYNC BONUS",
        size: 12,
        color: "#7ea8d8",
        alpha: 0.42,
      },
    ],

    // Static tactical cover obstacles
    obstacles: [
      { x: 430, y: 392, w: 260, h: 42, label: "COVER A" },
      { x: 255, y: 222, w: 190, h: 36, label: "WALL W" },
      { x: 675, y: 222, w: 190, h: 36, label: "WALL E" },
      { x: 526, y: 108, w: 68, h: 98, label: "CORE" },
    ],

    // Level 1 uses static obstacles only so the player masters queue order cleanly
    lasers: [],
    railDrones: [],
    pulseMines: [],

    enemies: [
      {
        id: "l1_e1",
        type: "scout",
        rank: 1,
        label: "1",
        x: 225,
        y: 356,
        patrolRadius: 36,
        maxHp: 5,
        isHead: true,
        canCalmFire: false,
      },
      {
        id: "l1_e2",
        type: "charger",
        rank: 2,
        label: "2",
        x: 890,
        y: 356,
        patrolRadius: 30,
        maxHp: 6,
        isHead: false,
        canCalmFire: false,
      },
      {
        id: "l1_e3",
        type: "guard",
        rank: 3,
        label: "3",
        x: 760,
        y: 146,
        patrolRadius: 24,
        maxHp: 7,
        isHead: false,
        shielded: true,
        canCalmFire: false,
      },
      {
        id: "l1_e4",
        type: "scout",
        rank: 4,
        label: "4",
        x: 330,
        y: 146,
        patrolRadius: 42,
        maxHp: 6,
        isHead: false,
        canCalmFire: false,
      },
    ],
  };
})(typeof window !== "undefined" ? window : globalThis);
