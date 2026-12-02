import { MAP_BOUNDS, SAFE_ZONE } from './constants.js';

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  toMap(x, z) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const nx = (x - MAP_BOUNDS.minX) / (MAP_BOUNDS.maxX - MAP_BOUNDS.minX);
    const nz = (z - MAP_BOUNDS.minZ) / (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ);
    return {
      px: nx * w,
      py: nz * h,
    };
  }

  render(player, world, enemies) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Farm background
    ctx.fillStyle = '#233622';
    ctx.fillRect(0, 0, w, h);

    // Safe Town rectangle
    const tl = this.toMap(SAFE_ZONE.minX, SAFE_ZONE.minZ);
    const br = this.toMap(SAFE_ZONE.maxX, SAFE_ZONE.maxZ);
    ctx.fillStyle = '#4e545e';
    ctx.fillRect(tl.px, tl.py, br.px - tl.px, br.py - tl.py);
    ctx.strokeStyle = '#8b95a5';
    ctx.lineWidth = 1;
    ctx.strokeRect(tl.px, tl.py, br.px - tl.px, br.py - tl.py);

    // Blacksmith (Blue dot)
    const bs = this.toMap(world.blacksmith.x, world.blacksmith.z);
    this.drawDot(bs.px, bs.py, 4.5, '#4ba3ff', '#ffffff');

    // Item Shop (Teal dot) & Armor Shop (Purple dot)
    if (world.itemShop) {
      const is = this.toMap(world.itemShop.x, world.itemShop.z);
      this.drawDot(is.px, is.py, 4, '#38e8b0', '#ffffff');
    }
    if (world.armorShop) {
      const as = this.toMap(world.armorShop.x, world.armorShop.z);
      this.drawDot(as.px, as.py, 4, '#a685ff', '#ffffff');
    }

    // Metin Stones (Red dots)
    for (const m of enemies.metins) {
      const p = this.toMap(m.x, m.z);
      if (m.alive) {
        this.drawDot(p.px, p.py, 4.5, '#ff4444', '#ffd0d0');
      } else {
        ctx.strokeStyle = 'rgba(255, 68, 68, 0.45)';
        ctx.beginPath();
        ctx.arc(p.px, p.py, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Skeletons (Orange dots)
    for (const s of enemies.skeletons) {
      if (!s.alive) continue;
      const p = this.toMap(s.x, s.z);
      this.drawDot(p.px, p.py, 3, '#ff9f2e');
    }

    // Player (Green dot)
    const pl = this.toMap(player.x, player.z);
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
