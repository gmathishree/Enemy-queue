(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class QueueVisuals {
    renderOrderTethers(ctx, queue, time) {
      const alive = queue.getAlive();
      if (alive.length === 0) return;

      // Group alive enemies by rank in ascending order
      const byRank = new Map();
      for (let i = 0; i < alive.length; i++) {
        const e = alive[i];
        if (!byRank.has(e.rank)) byRank.set(e.rank, []);
        byRank.get(e.rank).push(e);
      }

      const ranks = Array.from(byRank.keys()).sort((a, b) => a - b);

      // Draw soft dashed sequence chain connecting consecutive ranks
      for (let i = 0; i < ranks.length - 1; i++) {
        const groupA = byRank.get(ranks[i]);
        const groupB = byRank.get(ranks[i + 1]);
        const ax = groupA.reduce((s, e) => s + e.x, 0) / groupA.length;
        const ay = groupA.reduce((s, e) => s + e.y, 0) / groupA.length;
        const bx = groupB.reduce((s, e) => s + e.x, 0) / groupB.length;
        const by = groupB.reduce((s, e) => s + e.y, 0) / groupB.length;

        const isHeadLink = i === 0;
        const color = isHeadLink ? EQ.COLORS.cyan : "#6a8ec7";
        ctx.save();
        ctx.strokeStyle = EQ.utils.hexToRgba(color, isHeadLink ? 0.28 : 0.14);
        ctx.lineWidth = isHeadLink ? 2.2 : 1.4;
        ctx.setLineDash([8, 10]);
        ctx.lineDashOffset = -time * (isHeadLink ? 34 : 18);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.setLineDash([]);

        // Midpoint directional dot
        const t = (time * 0.65) % 1;
        const px = EQ.utils.lerp(ax, bx, t);
        const py = EQ.utils.lerp(ay, by, t);
        ctx.fillStyle = EQ.utils.hexToRgba(color, isHeadLink ? 0.65 : 0.3);
        ctx.beginPath();
        ctx.arc(px, py, isHeadLink ? 3.2 : 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw pulsing dual-pair links (Level 2 simultaneous targets)
      const pairs = queue.getDualPairs();
      for (let i = 0; i < pairs.length; i++) {
        const [a, b] = pairs[i];
        const isHeadPair = a.isHead && b.isHead;
        const pulse = 0.45 + 0.35 * Math.sin(time * (isHeadPair ? 9 : 4.5));
        const linkColor = a.mutated || b.mutated ? EQ.COLORS.crimson : EQ.COLORS.amber;

        ctx.save();
        ctx.strokeStyle = EQ.utils.hexToRgba(linkColor, isHeadPair ? pulse * 0.72 : pulse * 0.36);
        ctx.lineWidth = isHeadPair ? 3.4 : 2;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -time * (isHeadPair ? 58 : 26);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Center link badge
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        ctx.fillStyle = "rgba(10, 16, 30, 0.88)";
        ctx.strokeStyle = EQ.utils.hexToRgba(linkColor, isHeadPair ? 0.92 : 0.55);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(mx - 28, my - 10, 56, 20, 6);
        ctx.fill();
        ctx.stroke();

        ctx.font = '800 9.5px "JetBrains Mono", Consolas, monospace';
        ctx.fillStyle = linkColor;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(isHeadPair ? "SYNC PAIR" : "LINKED", mx, my + 0.5);
        ctx.restore();
      }
    }

    renderHeadIndicator(ctx, player, queue, time) {
      if (!player || !player.alive) return;
      const heads = queue.getHeadEnemies();
      if (heads.length === 0) return;

      for (let i = 0; i < heads.length; i++) {
        const target = heads[i];
        const dist = EQ.utils.dist(player.x, player.y, target.x, target.y);
        if (dist < 78) continue;

        const angle = EQ.utils.angleBetween(player.x, player.y, target.x, target.y);
        const orbitR = player.radius + 22 + Math.sin(time * 8 + i) * 2.5;
        const gx = player.x + Math.cos(angle) * orbitR;
        const gy = player.y + Math.sin(angle) * orbitR;
        const color = target.mutated
          ? EQ.COLORS.crimson
          : target.syncCountdown > 0
            ? EQ.COLORS.amber
            : EQ.COLORS.cyan;

        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(angle);
        ctx.fillStyle = EQ.utils.hexToRgba(color, 0.88);
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-4, -5);
        ctx.lineTo(-1.5, 0);
        ctx.lineTo(-4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    renderSyncTimerPill(ctx, queue) {
      if (!queue.activePair) return;
      const partner = queue.enemies.find(
        (e) => e.id === queue.activePair.partnerId && e.alive
      );
      if (!partner) return;

      const secs = Math.max(0, queue.activePair.remaining).toFixed(1) + "s";
      const ratio = EQ.utils.clamp(
        queue.activePair.remaining / queue.activePair.maxWindow,
        0,
        1
      );
      const color = ratio < 0.35 ? EQ.COLORS.crimson : EQ.COLORS.amber;

      ctx.save();
      const x = EQ.ARENA.WIDTH * 0.5;
      const y = EQ.ARENA.WALL_THICKNESS + 24;
      ctx.fillStyle = "rgba(18, 12, 8, 0.9)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x - 106, y - 14, 212, 28, 999);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 11.5px "JetBrains Mono", Consolas, monospace';
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("HIT #" + partner.label + " IN " + secs, x, y + 0.5);
      ctx.restore();
    }
  }

  EQ.queueVisuals = new QueueVisuals();
})(typeof window !== "undefined" ? window : globalThis);
