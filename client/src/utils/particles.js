/**
 * particles.js — client-only visual effects system.
 * Zero network traffic; purely cosmetic.
 */

export class ParticleSystem {
  constructor() {
    this.particles     = [];   // {x,y,vx,vy,life,decay,size,color,type}
    this.textParticles = [];   // {x,y,vy,life,decay,text,color,fontSize}
  }

  // ── Emitters ──────────────────────────────────────────────────────────────────

  /** Bullet impact sparks */
  spawnHit(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 4;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1, decay: 0.05 + Math.random() * 0.03,
        size: 2 + Math.random() * 3,
        color, type: 'circle',
      });
    }
  }

  /** Death explosion — large, slow particles */
  spawnDeath(x, y, color, count = 28) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i / count) + Math.random() * 0.4;
      const speed = 1 + Math.random() * 5;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1, decay: 0.018 + Math.random() * 0.015,
        size: 4 + Math.random() * 6,
        color, type: 'circle',
      });
    }
    // Extra inner burst
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * (8 + Math.random() * 4),
        vy: Math.sin(angle) * (8 + Math.random() * 4),
        life: 1, decay: 0.06,
        size: 2,
        color: '#ffffff', type: 'circle',
      });
    }
  }

  /** Power-up collected — rings expand outward */
  spawnPickup(x, y, count = 16) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 2 + Math.random() * 3;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1, decay: 0.025,
        size: 3 + Math.random() * 3,
        color: '#f5a623', type: 'circle',
      });
    }
    // Bright flash center
    this.particles.push({
      x, y, vx: 0, vy: 0,
      life: 1, decay: 0.08,
      size: 18, color: 'rgba(255,255,255,0.6)', type: 'circle',
    });
  }

  /** Shield break — purple burst */
  spawnShieldBreak(x, y, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i / count) + Math.random() * 0.3;
      const speed = 2 + Math.random() * 4;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1, decay: 0.03,
        size: 3 + Math.random() * 4,
        color: '#a78bfa', type: 'circle',
      });
    }
  }

  /** Respawn — gentle cyan sparkle ring */
  spawnRespawn(x, y, count = 20) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 1.5 + Math.random() * 2.5;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1, decay: 0.018,
        size: 2.5 + Math.random() * 3,
        color: '#00d4ff', type: 'circle',
      });
    }
  }

  /** Floating damage number */
  spawnDamageNumber(x, y, text, color) {
    this.textParticles.push({
      x: x + (Math.random() - 0.5) * 20,
      y,
      vy: -1.2 - Math.random() * 0.6,
      life: 1, decay: 0.022,
      text, color,
      fontSize: 14,
    });
  }

  // ── Update & Draw ─────────────────────────────────────────────────────────────

  update() {
    this.particles = this.particles.filter(p => {
      p.x    += p.vx;
      p.y    += p.vy;
      p.vx   *= 0.91;
      p.vy   *= 0.91;
      p.life -= p.decay;
      p.size *= 0.97;
      return p.life > 0 && p.size > 0.3;
    });

    this.textParticles = this.textParticles.filter(tp => {
      tp.y   += tp.vy;
      tp.life -= tp.decay;
      return tp.life > 0;
    });
  }

  draw(ctx) {
    // Circle particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life) * 0.9;
      ctx.fillStyle   = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur  = p.size * 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.1, p.size), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Text particles (damage numbers)
    for (const tp of this.textParticles) {
      ctx.save();
      ctx.globalAlpha  = Math.max(0, tp.life);
      ctx.fillStyle    = tp.color;
      ctx.font         = `bold ${tp.fontSize}px 'Courier New', monospace`;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor  = tp.color;
      ctx.shadowBlur   = 6;
      ctx.fillText(tp.text, tp.x, tp.y);
      ctx.restore();
    }
  }
}
