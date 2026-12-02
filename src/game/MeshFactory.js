import * as THREE from 'three';

/**
 * Modular 3D Placeholder Mesh Factory.
 * Every entity visual is constructed here using built-in Three.js primitives
 * and StandardMaterial so each creator function can later be swapped to load .glb models.
 */
export const MeshFactory = {
  createWarrior() {
    const root = new THREE.Group();

    // Rider group (moves up when mounted on horse)
    const riderGroup = new THREE.Group();
    root.add(riderGroup);

    // Body / Armor
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x3b4d6b,
      roughness: 0.55,
      metalness: 0.45,
    });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.72, 6, 12), bodyMat);
    body.position.y = 0.85;
    body.castShadow = true;
    riderGroup.add(body);

    // Crimson Tabard / Belt (changes color when Plate Armor equipped)
    const tabardMat = new THREE.MeshStandardMaterial({ color: 0x9b2226, roughness: 0.6, metalness: 0.25 });
    const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.44), tabardMat);
    tabard.position.y = 0.78;
    tabard.castShadow = true;
    riderGroup.add(tabard);

    // Shoulder Pauldrons
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xb0bac9,
      roughness: 0.35,
      metalness: 0.75,
    });
    const leftPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.32), steelMat);
    leftPauldron.position.set(-0.42, 1.24, 0);
    leftPauldron.castShadow = true;
    riderGroup.add(leftPauldron);

    const rightPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.32), steelMat);
    rightPauldron.position.set(0.42, 1.24, 0);
    rightPauldron.castShadow = true;
    riderGroup.add(rightPauldron);

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: 0xd9a78b }));
    head.position.y = 1.62;
    head.castShadow = true;
    riderGroup.add(head);

    // Equipable Helmet Mesh
    const helmetMesh = new THREE.Group();
    helmetMesh.position.y = 1.66;
    const helmDome = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.46), steelMat);
    const helmCrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.16, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xc92a2a })
    );
    helmCrest.position.y = 0.24;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x151820 })
    );
    visor.position.set(0, -0.02, 0.22);
    helmetMesh.add(helmDome, helmCrest, visor);
    helmetMesh.visible = false;
    riderGroup.add(helmetMesh);

    // Equipable Shield Mesh on Left Arm
    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(-0.48, 0.98, 0.18);
    shieldGroup.rotation.y = -0.35;
    const shieldPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.32, 0.09, 6),
      new THREE.MeshStandardMaterial({ color: 0x455a75, metalness: 0.72, roughness: 0.3 })
    );
    shieldPlate.rotation.x = Math.PI / 2;
    const shieldBoss = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 })
    );
    shieldBoss.position.z = 0.05;
    shieldGroup.add(shieldPlate, shieldBoss);
    shieldGroup.visible = false;
    riderGroup.add(shieldGroup);

    // Sword Arm + Pivot (Right side)
    const swordPivot = new THREE.Group();
    swordPivot.position.set(0.48, 1.08, 0.12);
    riderGroup.add(swordPivot);

    const hilt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 })
    );
    hilt.rotation.x = Math.PI / 2;
    hilt.position.z = 0.1;
    swordPivot.add(hilt);

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.06, 0.08),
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
    const bladeGroup = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 1.15), bladeMat);
    blade.position.z = 0.84;
    blade.castShadow = true;
    bladeGroup.add(blade);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 4), bladeMat);
    tip.rotation.x = Math.PI / 2;
    tip.rotation.y = Math.PI / 4;
    tip.position.z = 1.5;
    bladeGroup.add(tip);
    swordPivot.add(bladeGroup);

    // Sword aura point light
    const swordLight = new THREE.PointLight(0x00e5ff, 0, 5.5);
    swordLight.position.set(0, 0.1, 0.9);
    swordPivot.add(swordLight);

    // Horse Mount Group (visible when mounted)
    const horseGroup = this.createHorse();
    horseGroup.visible = false;
    root.add(horseGroup);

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
      riderGroup,
      horseGroup,
      body,
      tabardMat,
      helmetMesh,
      shieldGroup,
      swordPivot,
      bladeGroup,
      bladeMat,
      swordLight,
    };
  },

  createHorse() {
    const horse = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.78 });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0x221814, roughness: 0.85 });
    const saddleMat = new THREE.MeshStandardMaterial({ color: 0x8f2424, roughness: 0.65 });

    // Body
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.68, 1.75), coatMat);
    torso.position.set(0, 0.96, 0);
    torso.castShadow = true;
    horse.add(torso);

    // Saddle
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.65), saddleMat);
    saddle.position.set(0, 1.32, -0.05);
    horse.add(saddle);

    // Neck & Head
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.7, 0.42), coatMat);
    neck.position.set(0, 1.42, 0.78);
    neck.rotation.x = 0.42;
    neck.castShadow = true;
    horse.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.56), coatMat);
    head.position.set(0, 1.74, 1.08);
    head.rotation.x = 0.25;
    head.castShadow = true;
    horse.add(head);

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 0.18), maneMat);
    mane.position.set(0, 1.5, 0.65);
    mane.rotation.x = 0.42;
    horse.add(mane);

    // Tail
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.16), maneMat);
    tail.position.set(0, 0.92, -0.98);
    tail.rotation.x = -0.35;
    horse.add(tail);

    // 4 Legs
    const legGeo = new THREE.CylinderGeometry(0.09, 0.075, 0.74, 7);
    const legOffsets = [
      [-0.24, 0.37, 0.62],
      [0.24, 0.37, 0.62],
      [-0.24, 0.37, -0.62],
      [0.24, 0.37, -0.62],
    ];
    for (const [lx, ly, lz] of legOffsets) {
      const leg = new THREE.Mesh(legGeo, coatMat);
      leg.position.set(lx, ly, lz);
      leg.castShadow = true;
      horse.add(leg);
    }

    return horse;
  },

  createNpc({ bodyColor, accentColor, ringColor }) {
    const root = new THREE.Group();
    const robeMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.78 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a78b, roughness: 0.7 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.74, 6, 12), robeMat);
    body.position.y = 0.88;
    body.castShadow = true;
    root.add(body);

    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.44), accentMat);
    sash.position.y = 0.9;
    root.add(sash);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), skinMat);
    head.position.y = 1.62;
    head.castShadow = true;
    root.add(head);

    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.36, 6), accentMat);
    hat.position.y = 1.98;
    root.add(hat);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.85, 28),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);

    return { root };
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

    const beard = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.22, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x3b2a22 })
    );
    beard.position.set(0, 1.5, 0.19);
    root.add(beard);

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

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), eyeMat);
    eyeL.position.set(-0.08, 1.48, 0.17);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), eyeMat);
    eyeR.position.set(0.08, 1.48, 0.17);
    root.add(eyeL, eyeR);

    const armPivot = new THREE.Group();
    armPivot.position.set(0.34, 1.05, 0.06);
    root.add(armPivot);

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.04, 0.78),
      new THREE.MeshStandardMaterial({ color: 0x7b5a4d, metalness: 0.6, roughness: 0.55 })
    );
    blade.position.z = 0.45;
    armPivot.add(blade);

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
    } else if (type === 'armor') {
      const armorBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.42, 0.32),
        new THREE.MeshStandardMaterial({
          color: 0xa2b9ff,
          metalness: 0.7,
          roughness: 0.28,
          emissive: 0x1d3f91,
          emissiveIntensity: 0.55,
        })
      );
      armorBox.position.y = 0.32;
      root.add(armorBox);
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

    const beamColor =
      type === 'scroll'
        ? 0x3be8ff
        : type === 'armor'
          ? 0x8daeff
          : type === 'sword'
            ? 0xffc83b
            : 0xffe57f;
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
