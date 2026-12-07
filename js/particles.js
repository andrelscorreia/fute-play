import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene) {
    this.particles = [];
    this.geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    this.materials = new Map();
    this.maxParticles = 90;
    this.lowQuality = false;
    this.disabled = false;
    this.group = new THREE.Group();
    scene.add(this.group);
  }

  setQuality(tier) {
    this.disabled = tier === 'ultra';
    this.lowQuality = tier === 'light' || tier === 'ultra';
    this.maxParticles = this.disabled ? 0 : this.lowQuality ? 32 : 90;
    if (this.disabled && this.particles.length > 0) {
      for (let i = 0; i < this.particles.length; i++) {
        this.group.remove(this.particles[i].mesh);
      }
      this.particles.length = 0;
    }
  }

  setLowQuality(enabled) {
    this.setQuality(enabled ? 'light' : 'normal');
  }

  getMaterial(color) {
    let mat = this.materials.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.materials.set(color, mat);
    }
    return mat;
  }

  pushParticle(p) {
    if (this.disabled) return;
    if (this.particles.length >= this.maxParticles) {
      const oldest = this.particles.shift();
      if (oldest) this.group.remove(oldest.mesh);
    }
    this.group.add(p.mesh);
    this.particles.push(p);
  }

  spawnTurfBurst(x, y, z, count = 10) {
    if (this.disabled) return;
    const n = this.lowQuality ? Math.max(2, Math.ceil(count * 0.4)) : count;
    const colors = [0x22c55e, 0x15803d, 0x854d0e];
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(this.geo, this.getMaterial(colors[i % colors.length]));
      mesh.position.set(x + (Math.random() - 0.5) * 0.4, y + 0.1, z + (Math.random() - 0.5) * 0.4);
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      const maxLife = 0.45 + Math.random() * 0.25;
      this.pushParticle({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 2.5 + Math.random() * 3.8,
        vz: Math.sin(angle) * spd,
        life: maxLife,
        maxLife,
        gravity: 16,
        baseScaleX: 1,
        baseScaleY: 1,
        baseScaleZ: 1,
      });
    }
  }

  spawnImpactSparks(x, y, z, color = 0xfacc15, count = 12) {
    if (this.disabled) return;
    const n = this.lowQuality ? Math.max(3, Math.ceil(count * 0.45)) : count;
    const mat = this.getMaterial(color);
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const spd = 3.0 + Math.random() * 6.0;
      const maxLife = 0.4 + Math.random() * 0.25;
      this.pushParticle({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 2.0 + Math.random() * 5.0,
        vz: Math.sin(angle) * spd,
        life: maxLife,
        maxLife,
        gravity: 12,
        baseScaleX: 1,
        baseScaleY: 1,
        baseScaleZ: 1,
      });
    }
  }

  spawnGoalConfetti(x, z, team) {
    if (this.disabled) return;
    const n = this.lowQuality ? 20 : 45;
    const palette =
      team === 'blue'
        ? [0x3b82f6, 0x60a5fa, 0xfacc15, 0xffffff]
        : [0xef4444, 0xf87171, 0xfacc15, 0xffffff];
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(this.geo, this.getMaterial(palette[i % palette.length]));
      mesh.scale.set(1.3, 0.35, 1.3);
      mesh.position.set(x + (Math.random() - 0.5) * 3, 2.2 + Math.random() * 2, z + (Math.random() - 0.5) * 6);
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 8.0;
      const maxLife = 1.5 + Math.random() * 0.8;
      this.pushParticle({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 5.5 + Math.random() * 6.5,
        vz: Math.sin(angle) * spd,
        life: maxLife,
        maxLife,
        gravity: 7.5,
        spin: (Math.random() - 0.5) * 14,
        baseScaleX: 1.3,
        baseScaleY: 0.35,
        baseScaleZ: 1.3,
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.06) {
        p.mesh.position.y = 0.06;
        p.vy = Math.abs(p.vy) * 0.35;
        p.vx *= 0.8;
        p.vz *= 0.8;
      }
      if (p.spin) {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * dt;
      }
      const s = Math.min(1, p.life / (p.maxLife * 0.4));
      p.mesh.scale.set(p.baseScaleX * s, p.baseScaleY * s, p.baseScaleZ * s);
    }
  }
}
