import * as THREE from 'three';

export class VFXManager {
  constructor(scene, camera, overlayEl) {
    this.scene = scene;
    this.camera = camera;
    this.overlayEl = overlayEl;
    this.floatingTexts = [];
    this.effects = [];
    this.tmpVec = new THREE.Vector3();
  }

  projectToScreen(worldPos) {
    this.tmpVec.copy(worldPos).project(this.camera);
    const w = window.innerWidth;
    const h = window.innerHeight;
    return {
      x: (this.tmpVec.x * 0.5 + 0.5) * w,
      y: (-this.tmpVec.y * 0.5 + 0.5) * h,
      visible: this.tmpVec.z < 1,
    };
  }

  spawnFloatingText(x, y, z, text, cssClass = 'basic-hit') {
    const el = document.createElement('div');
    el.className = `floating-dmg ${cssClass}`;
    el.textContent = text;
    this.overlayEl.appendChild(el);

    this.floatingTexts.push({
      el,
      worldPos: new THREE.Vector3(x + (Math.random() - 0.5) * 0.35, y, z + (Math.random() - 0.5) * 0.35),
      age: 0,
      duration: 0.95,
      riseSpeed: 1.45,
    });
  }

  spawnClickMarker(x, z, color = 0x52f295) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.3, 20),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.05, z);
    this.scene.add(ring);

    this.effects.push({
      mesh: ring,
      age: 0,
      duration: 0.42,
      onUpdate: (t, eff) => {
        const s = 1 + t * 1.4;
        eff.mesh.scale.set(s, s, 1);
        eff.mesh.material.opacity = (1 - t) * 0.9;
      },
    });
  }

  spawnSlashArc(x, z, yaw, color = 0xe8f4ff) {
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 2.0, 22, 1, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.82,
      })
    );
    arc.rotation.x = -Math.PI / 2;
    arc.rotation.z = yaw - Math.PI / 2;
    arc.position.set(x, 1.0, z);
    this.scene.add(arc);

    this.effects.push({
      mesh: arc,
      age: 0,
      duration: 0.22,
      onUpdate: (t, eff) => {
        const s = 0.85 + t * 0.35;
        eff.mesh.scale.set(s, s, 1);
        eff.mesh.material.opacity = (1 - t) * 0.82;
      },
    });
  }

  spawnMountedSlash(x, z, yaw) {
    // Wider golden horseback cleave arc + ground trample shockwave
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 2.55, 28, 1, -Math.PI * 0.62, Math.PI * 1.24),
      new THREE.MeshBasicMaterial({
        color: 0xffc845,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    arc.rotation.x = -Math.PI / 2;
    arc.rotation.z = yaw - Math.PI / 2;
    arc.position.set(x, 1.35, z);
    this.scene.add(arc);

    this.effects.push({
      mesh: arc,
      age: 0,
      duration: 0.26,
      onUpdate: (t, eff) => {
        const s = 0.8 + t * 0.45;
        eff.mesh.scale.set(s, s, 1);
        eff.mesh.material.opacity = (1 - t) * 0.9;
      },
    });
    this.spawnShockwave(x, z, 0xffaa2b, 1.75);
  }

  spawnWhirlwind(x, z, radius = 3.5, isAura = false) {
    const color = isAura ? 0x00f0ff : 0xffcc4d;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.8, radius, 36),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.9, z);
    this.scene.add(ring);

    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.92, 0.08, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
      })
    );
    outer.rotation.x = Math.PI / 2;
    outer.position.set(x, 0.95, z);
    this.scene.add(outer);

    this.effects.push({
      mesh: ring,
      age: 0,
      duration: 0.38,
      onUpdate: (t, eff) => {
        const s = 0.45 + t * 0.65;
        eff.mesh.scale.set(s, s, 1);
        eff.mesh.rotation.z += 0.25;
        eff.mesh.material.opacity = (1 - t) * 0.65;
      },
    });

    this.effects.push({
      mesh: outer,
      age: 0,
      duration: 0.38,
      onUpdate: (t, eff) => {
        const s = 0.4 + t * 0.7;
        eff.mesh.scale.set(s, s, 1);
        eff.mesh.material.opacity = (1 - t) * 0.9;
      },
    });
  }

  spawnShockwave(x, z, color = 0xff3b58, maxScale = 3.2) {
    const wave = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.9, 28),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(x, 0.08, z);
    this.scene.add(wave);

    this.effects.push({
      mesh: wave,
      age: 0,
      duration: 0.45,
      onUpdate: (t, eff) => {
        const s = 0.6 + t * maxScale;
        eff.mesh.scale.set(s, s, 1);
        eff.mesh.material.opacity = (1 - t) * 0.85;
      },
    });
  }

  // Drakensang Warrior Earthshatter: erupting ground explosions + rock/fire spikes
  spawnEarthshatter(x, z, radius = 4.5) {
    this.spawnShockwave(x, z, 0xff7b29, radius * 1.1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const dist = 1.4 + (i % 2) * 1.4;
      const ex = x + Math.cos(a) * dist;
      const ez = z + Math.sin(a) * dist;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 2.0, 5),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff922b : 0xff4d00, transparent: true, opacity: 0.92 })
      );
      spike.position.set(ex, 0.2, ez);
      this.scene.add(spike);
      this.effects.push({
        mesh: spike,
        age: 0,
        duration: 0.48,
        onUpdate: (t, eff) => {
          eff.mesh.position.y = 0.2 + Math.sin(t * Math.PI) * 1.1;
          eff.mesh.scale.set(1, 0.6 + Math.sin(t * Math.PI) * 0.8, 1);
          eff.mesh.material.opacity = (1 - t) * 0.92;
        },
      });
    }
  }

  spawnDragonRoar(x, z, radius = 5.0) {
    this.spawnShockwave(x, z, 0xff2b4e, radius * 1.2);
    this.spawnShockwave(x, z, 0xffd43b, radius * 0.85);
  }

  spawnProjectile(fromX, fromZ, toX, toZ, color = 0x38bdf8, size = 0.24, duration = 0.24, onImpact = null) {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(size, 12, 10),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 })
    );
    orb.position.set(fromX, 1.3, fromZ);
    this.scene.add(orb);
    this.effects.push({
      mesh: orb,
      age: 0,
      duration,
      hitFired: false,
      onUpdate: (t, eff) => {
        eff.mesh.position.set(
          fromX + (toX - fromX) * t,
          1.3 + Math.sin(t * Math.PI) * 0.45,
          fromZ + (toZ - fromZ) * t
        );
        const s = 1 + Math.sin(t * Math.PI) * 0.35;
        eff.mesh.scale.setScalar(s);
        if (t >= 0.92 && !eff.hitFired) {
          eff.hitFired = true;
          if (onImpact) onImpact();
        }
      },
    });
  }

  // Knight Online Style Flame / Glacier Nova
  spawnNova(x, z, radius = 5.6, kind = 'flame') {
    const mainColor = kind === 'frost' ? 0x38bdf8 : 0xff4500;
    const subColor = kind === 'frost' ? 0xe0f2fe : 0xffcc00;
    this.spawnShockwave(x, z, mainColor, radius * 1.15);
    this.spawnShockwave(x, z, subColor, radius * 0.8);

    const group = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.RingGeometry(0.4, radius, 40),
      new THREE.MeshBasicMaterial({
        color: mainColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.52,
      })
    );
    dome.rotation.x = -Math.PI / 2;
    dome.position.y = 0.14;
    group.add(dome);

    const count = 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = radius * 0.55;
      const pillar = new THREE.Mesh(
        new THREE.ConeGeometry(kind === 'frost' ? 0.42 : 0.52, 2.9, 6),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? mainColor : subColor,
          transparent: true,
          opacity: 0.88,
        })
      );
      pillar.position.set(Math.cos(a) * dist, 1.35, Math.sin(a) * dist);
      group.add(pillar);
    }

    // Meteor / Ice core drop at center
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 14, 12),
      new THREE.MeshBasicMaterial({ color: subColor, transparent: true, opacity: 0.9 })
    );
    core.position.y = 4.2;
    group.add(core);

    group.position.set(x, 0, z);
    this.scene.add(group);
    this.effects.push({
      mesh: group,
      age: 0,
      duration: 0.7,
      onUpdate: (t, eff) => {
        core.position.y = Math.max(0.6, 4.2 * (1 - Math.min(1, t * 2.4)));
        const expand = 0.7 + t * 0.45;
        dome.scale.set(expand, expand, 1);
        eff.mesh.traverse((o) => {
          if (o.isMesh && o.material) {
            o.material.opacity = (1 - t) * 0.85;
          }
        });
      },
    });
  }

  spawnPoisonCloud(x, z, radius = 4.2) {
    this.spawnShockwave(x, z, 0x22c55e, radius * 1.1);
    const cloud = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.88, radius * 0.95, 1.5, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x16a34a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
      })
    );
    cloud.position.set(x, 0.8, z);
    this.scene.add(cloud);
    this.effects.push({
      mesh: cloud,
      age: 0,
      duration: 1.6,
      onUpdate: (t, eff) => {
        eff.mesh.rotation.y += 0.04;
        eff.mesh.scale.set(0.85 + t * 0.25, 1, 0.85 + t * 0.25);
        eff.mesh.material.opacity = (1 - t) * 0.45;
      },
    });
  }

  spawnChainLightning(points) {
    if (!points || points.length < 2) return;
    const pts3 = points.map((p) => new THREE.Vector3(p.x, 1.4, p.z));
    const geo = new THREE.BufferGeometry().setFromPoints(pts3);
    const mat = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    for (const p of points.slice(1)) {
      this.spawnShockwave(p.x, p.z, 0x38bdf8, 2.0);
    }
    this.effects.push({
      mesh: line,
      age: 0,
      duration: 0.35,
      onUpdate: (t, eff) => {
        eff.mesh.material.opacity = 1 - t;
      },
    });
  }

  spawnStealthSmoke(x, z) {
    this.spawnShockwave(x, z, 0xa855f7, 2.2);
  }

  spawnLevelUp(x, z) {
    this.spawnShockwave(x, z, 0xffd43b, 3.8);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 6.5, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    beam.position.set(x, 3.2, z);
    this.scene.add(beam);
    this.effects.push({
      mesh: beam,
      age: 0,
      duration: 0.85,
      onUpdate: (t, eff) => {
        eff.mesh.rotation.y += 0.12;
        eff.mesh.scale.set(1 + t * 0.4, 1, 1 + t * 0.4);
        eff.mesh.material.opacity = (1 - t) * 0.65;
      },
    });
  }

  update(dt) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const item = this.floatingTexts[i];
      item.age += dt;
      if (item.age >= item.duration) {
        item.el.remove();
        this.floatingTexts.splice(i, 1);
        continue;
      }
      item.worldPos.y += item.riseSpeed * dt;
      const p = this.projectToScreen(item.worldPos);
      if (!p.visible) {
        item.el.style.display = 'none';
      } else {
        item.el.style.display = 'block';
        item.el.style.left = `${p.x}px`;
        item.el.style.top = `${p.y}px`;
        const t = item.age / item.duration;
        item.el.style.opacity = t > 0.6 ? `${1 - (t - 0.6) / 0.4}` : '1';
      }
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const eff = this.effects[i];
      eff.age += dt;
      if (eff.age >= eff.duration) {
        eff.onUpdate(1, eff);
        this.scene.remove(eff.mesh);
        eff.mesh.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
        this.effects.splice(i, 1);
        continue;
      }
      eff.onUpdate(eff.age / eff.duration, eff);
    }
  }
}
