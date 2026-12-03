import { DUNGEONS, MAP_BOUNDS, SAFE_ZONE } from './constants.js';

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  toMap(x, z, bounds) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const nx = (x - bounds.minX) / (bounds.maxX - bounds.minX);
    const nz = (z - bounds.minZ) / (bounds.maxZ - bounds.minZ);
    return { px: nx * w, py: nz * h };
  }

  render(player, world, enemies) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const dg = player.currentDungeonId ? DUNGEONS[player.currentDungeonId] : null;
    const bounds = dg ? dg.bounds : MAP_BOUNDS;

    if (dg) {
      ctx.fillStyle = '#1b1424';
      ctx.fillRect(0, 0, w, h);
      const ex = this.toMap(dg.exitPos.x, dg.exitPos.z, bounds);
      this.drawDot(ex.px, ex.py, 4.5, '#3bc9db', '#ffffff');
    } else {
      ctx.fillStyle = '#233622';
      ctx.fillRect(0, 0, w, h);

      const iceStart = this.toMap(84, MAP_BOUNDS.minZ, bounds);
      const darkStart = this.toMap(126, MAP_BOUNDS.minZ, bounds);
      ctx.fillStyle = '#2e4654';
      ctx.fillRect(iceStart.px, 0, darkStart.px - iceStart.px, h);
      ctx.fillStyle = '#291c28';
      ctx.fillRect(darkStart.px, 0, w - darkStart.px, h);

      const tl = this.toMap(SAFE_ZONE.minX, SAFE_ZONE.minZ, bounds);
      const br = this.toMap(SAFE_ZONE.maxX, SAFE_ZONE.maxZ, bounds);
      ctx.fillStyle = '#4e545e';
      ctx.fillRect(tl.px, tl.py, br.px - tl.px, br.py - tl.py);
      ctx.strokeStyle = '#8b95a5';
      ctx.lineWidth = 1;
      ctx.strokeRect(tl.px, tl.py, br.px - tl.px, br.py - tl.py);

      const bs = this.toMap(world.blacksmith.x, world.blacksmith.z, bounds);
      this.drawDot(bs.px, bs.py, 3.5, '#4ba3ff', '#ffffff');
      if (world.dungeonNpc) {
        const dn = this.toMap(world.dungeonNpc.x, world.dungeonNpc.z, bounds);
        this.drawDot(dn.px, dn.py, 3.5, '#b15cff', '#ffffff');
      }
      if (world.dungeonPortal) {
        const dp = this.toMap(world.dungeonPortal.x, world.dungeonPortal.z, bounds);
        this.drawDot(dp.px, dp.py, 4.5, '#b15cff', '#ffffff');
      }
    }

    for (const m of enemies.metins) {
      if (m.dungeonId !== player.currentDungeonId || !m.alive) continue;
      const p = this.toMap(m.x, m.z, bounds);
      this.drawDot(p.px, p.py, 3.8, m.tierSpec.minimapColor, '#ffffff');
    }

    for (const mob of enemies.monsters) {
      if (!mob.alive || mob.dungeonId !== player.currentDungeonId) continue;
      const p = this.toMap(mob.x, mob.z, bounds);
      this.drawDot(p.px, p.py, mob.spec.isBoss ? 4.4 : 2.3, mob.spec.minimapColor);
    }

    const pl = this.toMap(player.x, player.z, bounds);
    this.drawDot(pl.px, pl.py, 4.5, '#37e86c', '#ffffff');
  }

  drawDot(x, y, r, fill, stroke = null) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}
