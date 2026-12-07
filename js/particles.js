import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene) {
    this.particles = [];
    this.geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    this.group = new THREE.Group();
    scene.add(this.group);
  }

  spawnTurfBurst(x, y, z, count = 10) {
    const colors = [0x22c55e, 0x15803d, 0x854d0e];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.set(x + (Math.random() - 0.5) * 0.4, y + 0.1, z + (Math.random() - 0.5) * 0.4);
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 2.5 + Math.random() * 3.8,
        vz: Math.sin(angle) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        gravity: 16,
      });
    }
  }

  spawnImpactSparks(x, y, z, color = 0xfacc15, count = 12) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const spd = 3.0 + Math.random() * 6.0;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 2.0 + Math.random() * 5.0,
        vz: Math.sin(angle) * spd,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
        gravity: 12,
      });
    }
  }

  spawnGoalConfetti(x, z, team) {
    const palette =
      team === 'blue'
        ? [0x3b82f6, 0x60a5fa, 0xfacc15, 0xffffff]
        : [0xef4444, 0xf87171, 0xfacc15, 0xffffff];
    for (let i = 0; i < 45; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.scale.set(1.3, 0.35, 1.3);
      mesh.position.set(x + (Math.random() - 0.5) * 3, 2.2 + Math.random() * 2, z + (Math.random() - 0.5) * 6);
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 8.0;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 5.5 + Math.random() * 6.5,
        vz: Math.sin(angle) * spd,
        life: 1.5 + Math.random() * 0.8,
        maxLife: 2.3,
        gravity: 7.5,
        spin: (Math.random() - 0.5) * 14,
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        p.mesh.material.dispose();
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
      p.mesh.material.opacity = Math.min(1, p.life / (p.maxLife * 0.4));
    }
  }
}
