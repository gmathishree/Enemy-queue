(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  const utils = {};

  utils.clamp = function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  };

  utils.lerp = function lerp(a, b, t) {
    return a + (b - a) * t;
  };

  utils.distSq = function distSq(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  };

  utils.dist = function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  };

  utils.normalize = function normalize(x, y) {
    const len = Math.hypot(x, y);
    if (len < 1e-6) return { x: 0, y: 0 };
    return { x: x / len, y: y / len };
  };

  utils.angleBetween = function angleBetween(x1, y1, x2, y2) {
    return Math.atan2(y2 - y1, x2 - x1);
  };

  utils.lerpAngle = function lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + diff * t;
  };

  utils.randRange = function randRange(min, max) {
    return min + Math.random() * (max - min);
  };

  utils.circleIntersectsCircle = function circleIntersectsCircle(x1, y1, r1, x2, y2, r2) {
    const r = r1 + r2;
    return utils.distSq(x1, y1, x2, y2) <= r * r;
  };

  utils.circleIntersectsRect = function circleIntersectsRect(cx, cy, cr, rect) {
    const closestX = utils.clamp(cx, rect.x, rect.x + rect.w);
    const closestY = utils.clamp(cy, rect.y, rect.y + rect.h);
    return utils.distSq(cx, cy, closestX, closestY) < cr * cr;
  };

  utils.resolveCircleRect = function resolveCircleRect(entity, rect) {
    const closestX = utils.clamp(entity.x, rect.x, rect.x + rect.w);
    const closestY = utils.clamp(entity.y, rect.y, rect.y + rect.h);
    let dx = entity.x - closestX;
    let dy = entity.y - closestY;
    const dSq = dx * dx + dy * dy;
    const r = entity.radius;

    if (dSq >= r * r) return false;

    if (dSq > 1e-6) {
      const d = Math.sqrt(dSq);
      const overlap = r - d;
      entity.x += (dx / d) * overlap;
      entity.y += (dy / d) * overlap;
    } else {
      const left = Math.abs(entity.x - rect.x);
      const right = Math.abs(rect.x + rect.w - entity.x);
      const top = Math.abs(entity.y - rect.y);
      const bottom = Math.abs(rect.y + rect.h - entity.y);
      const minSide = Math.min(left, right, top, bottom);
      if (minSide === left) entity.x = rect.x - r;
      else if (minSide === right) entity.x = rect.x + rect.w + r;
      else if (minSide === top) entity.y = rect.y - r;
      else entity.y = rect.y + rect.h + r;
    }
    return true;
  };

  utils.clampToArena = function clampToArena(entity, arena) {
    const wall = arena.WALL_THICKNESS;
    const minX = wall + entity.radius;
    const maxX = arena.WIDTH - wall - entity.radius;
    const minY = wall + entity.radius;
    const maxY = arena.HEIGHT - wall - entity.radius;
    let hit = false;

    if (entity.x < minX) {
      entity.x = minX;
      hit = true;
    } else if (entity.x > maxX) {
      entity.x = maxX;
      hit = true;
    }

    if (entity.y < minY) {
      entity.y = minY;
      hit = true;
    } else if (entity.y > maxY) {
      entity.y = maxY;
      hit = true;
    }
    return hit;
  };

  utils.pointToSegmentDistSq = function pointToSegmentDistSq(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) return utils.distSq(px, py, x1, y1);
    const t = utils.clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return utils.distSq(px, py, projX, projY);
  };

  utils.segmentIntersectsCircle = function segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, r) {
    return utils.pointToSegmentDistSq(cx, cy, x1, y1, x2, y2) <= r * r;
  };

  utils.formatTime = function formatTime(seconds) {
    const safe = Math.max(0, seconds);
    const mins = Math.floor(safe / 60);
    const secs = Math.floor(safe % 60);
    const tenths = Math.floor((safe * 10) % 10);
    if (mins > 0) {
      return mins + ":" + String(secs).padStart(2, "0");
    }
    return String(secs).padStart(2, "0") + "." + tenths;
  };

  utils.hexToRgba = function hexToRgba(hex, alpha) {
    const clean = hex.replace("#", "");
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
  };

  EQ.utils = utils;
})(typeof window !== "undefined" ? window : globalThis);
