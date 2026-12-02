import * as THREE from 'three';

/**
 * Modular 3D Placeholder Mesh Factory.
 * Every entity visual is constructed here using built-in Three.js primitives
 * and StandardMaterial so each creator function can later be swapped to load .glb models.
 */
export const MeshFactory = {
  createWarrior() {
    const root = new THREE.Group();

    // Body / Armor
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x3b4d6b,
      roughness: 0.55,
      metalness: 0.45,
    });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.72, 6, 12), bodyMat);
    body.position.y = 0.85;
    body.castShadow = true;
    root.add(body);

    // Crimson Tabard / Belt
    const tabardMat = new THREE.MeshStandardMaterial({ color: 0x9b2226, roughness: 0.6 });
    const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.44), tabardMat);
    tabard.position.y = 0.78;
    tabard.castShadow = true;
    root.add(tabard);

    // Shoulder Pauldrons
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xb0bac9,
      roughness: 0.35,
      metalness: 0.75,
    });
    const leftPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.32), steelMat);
    leftPauldron.position.set(-0.42, 1.24, 0);
    leftPauldron.castShadow = true;
    root.add(leftPauldron);

    const rightPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.32), steelMat);
    rightPauldron.position.set(0.42, 1.24, 0);
    rightPauldron.castShadow = true;
    root.add(rightPauldron);

    // Head / Helmet
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), steelMat);
    head.position.y = 1.62;
    head.castShadow = true;
    root.add(head);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x151820 })
    );
    visor.position.set(0, 1.64, 0.2);
    root.add(visor);

    // Sword Arm + Pivot (positioned on right side, points forward +Z when swinging)
    const swordPivot = new THREE.Group();
    swordPivot.position.set(0.48, 1.08, 0.12);
    root.add(swordPivot);

    const hilt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 })
    );
    hilt.rotation.x = Math.PI / 2;
    hilt.position.z = 0.1;
    swordPivot.add(hilt);

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.06, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.25 })
    );
    guard.position.z = 0.24;
    swordPivot.add(guard);

    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xd9e2ec,
      metalness: 0.85,
      roughness: 0.2,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 1.15), bladeMat);
    blade.position.z = 0.84;
    blade.castShadow = true;
    swordPivot.add(blade);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 4), bladeMat);
    tip.rotation.x = Math.PI / 2;
    tip.rotation.y = Math.PI / 4;
    tip.position.z = 1.5;
    swordPivot.add(tip);

    // Sword aura point light (turns on for +7/+8/+9 or Hava Kilici)
    const swordLight = new THREE.PointLight(0x00e5ff, 0, 5.5);
    swordLight.position.set(0, 0.1, 0.9);
    swordPivot.add(swordLight);

    // Subtle ground selection ring under player
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.68, 24),
      new THREE.MeshBasicMaterial({
        color: 0x45e884,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);

    return {
      root,
      body,
      swordPivot,
      bladeMat,
      swordLight,
    };
  },

  createBlacksmith() {
    const root = new THREE.Group();

    const apronMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a78b, roughness: 0.7 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x4b535e, metalness: 0.7, roughness: 0.35 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.75, 6, 12), apronMat);
    body.position.y = 0.9;
    body.castShadow = true;
    root.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
    head.position.y = 1.66;
    head.castShadow = true;
    root.add(head);

    // Beard
    const beard = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.22, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x3b2a22 })
    );
    beard.position.set(0, 1.5, 0.19);
    root.add(beard);

    // Hammer
    const hammerHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.65, 8),
      new THREE.MeshStandardMaterial({ color: 0x6f4726 })
    );
    hammerHandle.position.set(0.52, 1.05, 0.25);
    hammerHandle.rotation.x = Math.PI / 3;
    root.add(hammerHandle);

    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.32), ironMat);
    hammerHead.position.set(0.52, 1.24, 0.5);
    root.add(hammerHead);

    // Friendly Blue Ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.88, 28),
      new THREE.MeshBasicMaterial({
        color: 0x4ba3ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);

    // Anvil beside Blacksmith
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.48), ironMat);
    anvilBase.position.set(1.15, 0.225, 0.4);
    anvilBase.castShadow = true;
    root.add(anvilBase);

    const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 0.42), ironMat);
    anvilTop.position.set(1.15, 0.56, 0.4);
    anvilTop.castShadow = true;
    root.add(anvilTop);

    return { root };
  },

  createMetinStone() {
    const root = new THREE.Group();

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x261822,
      roughness: 0.6,
      metalness: 0.25,
      emissive: 0x750d1e,
      emissiveIntensity: 0.65,
    });

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0), rockMat);
    core.scale.set(1, 1.65, 1);
    core.position.y = 1.45;
    core.castShadow = true;
    root.add(core);

    // Jagged shards
    const shardGeo = new THREE.ConeGeometry(0.42, 1.5, 5);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0x3b1827,
      roughness: 0.45,
      emissive: 0xc91e3b,
      emissiveIntensity: 0.85,
    });
    for (let i = 0; i < 4; i++) {
      const shard = new THREE.Mesh(shardGeo, shardMat);
      const angle = (i / 4) * Math.PI * 2 + 0.4;
      shard.position.set(Math.cos(angle) * 0.82, 0.85, Math.sin(angle) * 0.82);
      shard.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.35;
      shard.rotation.y = angle;
      shard.castShadow = true;
      root.add(shard);
    }

    const glowLight = new THREE.PointLight(0xff2b4e, 2.2, 8);
    glowLight.position.set(0, 1.8, 0);
    root.add(glowLight);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 1.5, 28),
      new THREE.MeshBasicMaterial({
        color: 0xff3b58,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.6,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    root.add(ring);

    return { root, core, rockMat, glowLight };
  },

  createSkeleton() {
    const root = new THREE.Group();

    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xe3dccb,
      roughness: 0.72,
      metalness: 0.08,
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.68, 0.28), boneMat);
    torso.position.y = 0.88;
    torso.castShadow = true;
    root.add(torso);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.24), boneMat);
    pelvis.position.y = 0.45;
    root.add(pelvis);

    const legGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.48, 6);
    const legL = new THREE.Mesh(legGeo, boneMat);
    legL.position.set(-0.12, 0.24, 0);
    root.add(legL);
    const legR = new THREE.Mesh(legGeo, boneMat);
    legR.position.set(0.12, 0.24, 0);
    root.add(legR);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), boneMat);
    skull.position.y = 1.46;
    skull.castShadow = true;
    root.add(skull);

    // Glowing red eye sockets
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), eyeMat);
    eyeL.position.set(-0.08, 1.48, 0.17);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), eyeMat);
    eyeR.position.set(0.08, 1.48, 0.17);
    root.add(eyeL, eyeR);

    // Rusty Skeleton Blade
    const armPivot = new THREE.Group();
    armPivot.position.set(0.34, 1.05, 0.06);
    root.add(armPivot);

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.04, 0.78),
      new THREE.MeshStandardMaterial({ color: 0x7b5a4d, metalness: 0.6, roughness: 0.55 })
    );
    blade.position.z = 0.45;
    armPivot.add(blade);

    // Stun indicator stars
    const stunGroup = new THREE.Group();
    stunGroup.position.y = 1.95;
    stunGroup.visible = false;
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffd740 });
    for (let i = 0; i < 3; i++) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), starMat);
      const a = (i / 3) * Math.PI * 2;
      star.position.set(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35);
      stunGroup.add(star);
    }
    root.add(stunGroup);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.58, 20),
      new THREE.MeshBasicMaterial({
        color: 0xff9f2e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.5,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);

    return { root, armPivot, stunGroup, boneMat };
  },

  createLootMesh(type) {
    const root = new THREE.Group();

    if (type === 'sword') {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.05, 0.95),
        new THREE.MeshStandardMaterial({
          color: 0xffe082,
          metalness: 0.85,
          roughness: 0.2,
          emissive: 0x6b4c00,
          emissiveIntensity: 0.6,
        })
      );
      blade.position.y = 0.36;
      blade.rotation.z = 0.25;
      root.add(blade);
    } else if (type === 'scroll') {
      const scroll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.52, 10),
        new THREE.MeshStandardMaterial({
          color: 0x8be9ff,
          emissive: 0x00a8cc,
          emissiveIntensity: 0.8,
          roughness: 0.3,
        })
      );
      scroll.rotation.z = Math.PI / 2.6;
      scroll.position.y = 0.34;
      root.add(scroll);
    } else {
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.12, 14),
        new THREE.MeshStandardMaterial({
          color: 0xffd54f,
          metalness: 0.85,
          roughness: 0.2,
          emissive: 0x705100,
          emissiveIntensity: 0.4,
        })
      );
      coin.position.y = 0.22;
      root.add(coin);
    }

    const beamColor = type === 'scroll' ? 0x3be8ff : type === 'sword' ? 0xffc83b : 0xffe57f;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.42, 18),
      new THREE.MeshBasicMaterial({
        color: beamColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);

    return root;
  },
};
