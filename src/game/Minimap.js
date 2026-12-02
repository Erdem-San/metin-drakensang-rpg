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

    // Farm & Zone backgrounds
    ctx.fillStyle = '#233622';
    ctx.fillRect(0, 0, w, h);

    // High Boss Zone tint on East
    const bossStart = this.toMap(62, MAP_BOUNDS.minZ);
    ctx.fillStyle = 'rgba(54, 24, 48, 0.55)';
    ctx.fillRect(bossStart.px, 0, w - bossStart.px, h);

    // Safe Town rectangle
    const tl = this.toMap(SAFE_ZONE.minX, SAFE_ZONE.minZ);
    const br = this.toMap(SAFE_ZONE.maxX, SAFE_ZONE.maxZ);
    ctx.fillStyle = '#4e545e';
    ctx.fillRect(tl.px, tl.py, br.px - tl.px, br.py - tl.py);
    ctx.strokeStyle = '#8b95a5';
    ctx.lineWidth = 1;
    ctx.strokeRect(tl.px, tl.py, br.px - tl.px, br.py - tl.py);

    // Town NPCs
    const bs = this.toMap(world.blacksmith.x, world.blacksmith.z);
    this.drawDot(bs.px, bs.py, 4, '#4ba3ff', '#ffffff');
    if (world.itemShop) {
      const is = this.toMap(world.itemShop.x, world.itemShop.z);
      this.drawDot(is.px, is.py, 3.5, '#38e8b0', '#ffffff');
    }
    if (world.armorShop) {
      const as = this.toMap(world.armorShop.x, world.armorShop.z);
      this.drawDot(as.px, as.py, 3.5, '#a685ff', '#ffffff');
    }

    // Metin Stones (color-coded by tier!)
    for (const m of enemies.metins) {
      const p = this.toMap(m.x, m.z);
      if (m.alive) {
        this.drawDot(p.px, p.py, 4.2, m.tierSpec.minimapColor, '#ffffff');
      } else {
        ctx.strokeStyle = 'rgba(255, 68, 68, 0.45)';
        ctx.beginPath();
        ctx.arc(p.px, p.py, 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Monsters & Boss
    for (const mob of enemies.monsters) {
      if (!mob.alive) continue;
      const p = this.toMap(mob.x, mob.z);
      this.drawDot(p.px, p.py, mob.spec.isBoss ? 4.5 : 2.6, mob.spec.minimapColor);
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
