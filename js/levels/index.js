(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});
  EQ.levels = EQ.levels || {};

  const catalog = [EQ.levels.level1, EQ.levels.level2].filter(Boolean);

  function getCount() {
    return catalog.length;
  }

  function getLevel(index) {
    if (index < 0 || index >= catalog.length) return catalog[0];
    return catalog[index];
  }

  function getLevelById(id) {
    return catalog.find((lvl) => lvl.id === id) || catalog[0];
  }

  function buildEnemies(level) {
    if (!level || !Array.isArray(level.enemies)) return [];
    const list = level.enemies.map((def) => new EQ.Enemy(def));
    // Ensure spawn points do not overlap static obstacles
    if (Array.isArray(level.obstacles)) {
      for (let i = 0; i < list.length; i++) {
        for (let j = 0; j < level.obstacles.length; j++) {
          EQ.utils.resolveCircleRect(list[i], level.obstacles[j]);
        }
        EQ.utils.clampToArena(list[i], EQ.ARENA);
        list[i].anchorX = list[i].x;
        list[i].anchorY = list[i].y;
      }
    }
    return list;
  }

  function validateLevel(level) {
    const errors = [];
    if (!level) return ["Level is null"];
    if (!level.playerSpawn) errors.push("Missing playerSpawn");
    if (!Array.isArray(level.enemies) || level.enemies.length === 0) {
      errors.push("Level must define at least one enemy");
    }
    const wall = EQ.ARENA.WALL_THICKNESS;
    const W = EQ.ARENA.WIDTH;
    const H = EQ.ARENA.HEIGHT;

    if (level.playerSpawn) {
      const p = {
        x: level.playerSpawn.x,
        y: level.playerSpawn.y,
        radius: EQ.PLAYER.RADIUS,
      };
      if (p.x - p.radius < wall || p.x + p.radius > W - wall || p.y - p.radius < wall || p.y + p.radius > H - wall) {
        errors.push("Player spawn out of arena bounds");
      }
      if (Array.isArray(level.obstacles)) {
        for (let i = 0; i < level.obstacles.length; i++) {
          if (EQ.utils.circleIntersectsRect(p.x, p.y, p.radius, level.obstacles[i])) {
            errors.push("Player spawn overlaps obstacle index " + i);
          }
        }
      }
    }

    const ids = new Set();
    if (Array.isArray(level.enemies)) {
      for (let i = 0; i < level.enemies.length; i++) {
        const e = level.enemies[i];
        if (ids.has(e.id)) errors.push("Duplicate enemy id: " + e.id);
        ids.add(e.id);
        if (typeof e.rank !== "number" || e.rank < 1) {
          errors.push("Invalid rank on enemy " + e.id);
        }
      }
    }
    return errors;
  }

  EQ.levelRegistry = {
    catalog: catalog,
    getCount: getCount,
    getLevel: getLevel,
    getLevelById: getLevelById,
    buildEnemies: buildEnemies,
    validateLevel: validateLevel,
  };
})(typeof window !== "undefined" ? window : globalThis);
