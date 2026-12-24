(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});
  EQ.levels = EQ.levels || {};

  EQ.levels.level2 = {
    id: 2,
    code: "L2",
    name: "Dual Crossfire",
    subtitle: "Break linked targets (#2A+#2B, #3A+#3B) within 3.8s amid active hazards.",
    accentColor: EQ.COLORS.amber,
    timeLimit: 90,
    playerSpawn: { x: 560, y: 540 },
    parSyncs: 6,

    stencils: [
      {
        kind: "zone",
        x: 78,
        y: 66,
        w: 256,
        h: 492,
        color: EQ.COLORS.amber,
        label: "LINK PAIR // WEST",
      },
      {
        kind: "zone",
        x: 786,
        y: 66,
        w: 256,
        h: 492,
        color: EQ.COLORS.amber,
        label: "LINK PAIR // EAST",
      },
      {
        kind: "text",
        x: 560,
        y: 590,
        text: "DUAL TARGETS SHARE A 3.8s SYNC WINDOW  •  AVOID SWEEPING HAZARDS",
        size: 11.5,
        color: "#f0b960",
        alpha: 0.45,
      },
    ],

    // Tactical cover framing the central Apex lane & dual wings
    obstacles: [
      { x: 382, y: 175, w: 46, h: 118, label: "P-W" },
      { x: 692, y: 175, w: 46, h: 118, label: "P-E" },
      { x: 472, y: 408, w: 176, h: 36, label: "SHIELD" },
    ],

    // Dynamic Hazard 1: Staggered telegraphed laser gates
    lasers: [
      {
        x1: 356,
        y1: 332,
        x2: 764,
        y2: 332,
        cycle: 4.8,
        warnTime: 1.25,
        activeTime: 1.15,
        offset: 0.4,
        width: 8.5,
      },
      {
        x1: 560,
        y1: 38,
        x2: 560,
        y2: 396,
        cycle: 5.4,
        warnTime: 1.3,
        activeTime: 1.05,
        offset: 2.9,
        width: 8.5,
      },
    ],

    // Dynamic Hazard 2: Moving rail drones along upper & flank corridors
    railDrones: [
      {
        x1: 110,
        y1: 300,
        x2: 310,
        y2: 300,
        speed: 1.15,
        phase: 0,
        radius: 14,
      },
      {
        x1: 810,
        y1: 300,
        x2: 1010,
        y2: 300,
        speed: 1.15,
        phase: Math.PI,
        radius: 14,
      },
    ],

    // Dynamic Hazard 3: Expanding shockwave pulse mines
    pulseMines: [
      {
        x: 355,
        y: 500,
        maxRadius: 112,
        cycle: 4.6,
        warnTime: 1.3,
        pulseTime: 0.55,
        offset: 0.8,
      },
      {
        x: 765,
        y: 500,
        maxRadius: 112,
        cycle: 4.6,
        warnTime: 1.3,
        pulseTime: 0.55,
        offset: 3.1,
      },
    ],

    enemies: [
      // Rank 1: Vanguard opener
      {
        id: "l2_e1",
        type: "scout",
        rank: 1,
        label: "1",
        x: 560,
        y: 255,
        patrolRadius: 34,
        maxHp: 5,
        isHead: true,
        canCalmFire: false,
      },
      // Rank 2A + 2B: First Dual Simultaneous Pair (West & East lower flanks)
      {
        id: "l2_e2a",
        type: "dual",
        rank: 2,
        label: "2A",
        pairId: "l2_pair2",
        x: 195,
        y: 445,
        patrolRadius: 38,
        maxHp: 5,
        isHead: false,
        canCalmFire: false,
      },
      {
        id: "l2_e2b",
        type: "dual",
        rank: 2,
        label: "2B",
        pairId: "l2_pair2",
        x: 925,
        y: 445,
        patrolRadius: 38,
        maxHp: 5,
        isHead: false,
        canCalmFire: false,
      },
      // Rank 3A + 3B: Second Dual Simultaneous Pair (Upper wings)
      {
        id: "l2_e3a",
        type: "charger",
        rank: 3,
        label: "3A",
        pairId: "l2_pair3",
        x: 205,
        y: 160,
        patrolRadius: 34,
        maxHp: 6,
        isHead: false,
        canCalmFire: false,
      },
      {
        id: "l2_e3b",
        type: "charger",
        rank: 3,
        label: "3B",
        pairId: "l2_pair3",
        x: 915,
        y: 160,
        patrolRadius: 34,
        maxHp: 6,
        isHead: false,
        canCalmFire: false,
      },
      // Rank 4: Apex Core finale
      {
        id: "l2_e4",
        type: "apex",
        rank: 4,
        label: "4",
        x: 560,
        y: 120,
        patrolRadius: 28,
        maxHp: 14,
        isHead: false,
        shielded: true,
        canCalmFire: false,
      },
    ],
  };
})(typeof window !== "undefined" ? window : globalThis);
