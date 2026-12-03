import * as THREE from 'three';

/**
 * Modular 3D Placeholder Mesh Factory.
 * Every entity visual is constructed here using built-in Three.js primitives
 * and StandardMaterial so each creator function can later be swapped to load .glb models.
 */
export const MeshFactory = {
  createWarrior() {
    const root = new THREE.Group();
    const riderGroup = new THREE.Group();
    root.add(riderGroup);

    // Body / Base Tunic
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x3b4d6b,
      roughness: 0.55,
      metalness: 0.45,
    });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.72, 6, 12), bodyMat);
    body.position.y = 0.85;
    body.castShadow = true;
    riderGroup.add(body);

    // Armor Chestplate / Tabard (glows at +7/+8/+9)
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x9b2226,
      roughness: 0.5,
      metalness: 0.4,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 0.46), armorMat);
    tabard.position.y = 0.8;
    tabard.castShadow = true;
    riderGroup.add(tabard);

    // Shoulder Pauldrons (also use armorMat so +7/+8/+9 armor glows across shoulders)
    const leftPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.34), armorMat);
    leftPauldron.position.set(-0.43, 1.24, 0);
    leftPauldron.castShadow = true;
    riderGroup.add(leftPauldron);

    const rightPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.34), armorMat);
    rightPauldron.position.set(0.43, 1.24, 0);
    rightPauldron.castShadow = true;
    riderGroup.add(rightPauldron);

    // Head
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.4, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xd9a78b })
    );
    head.position.y = 1.62;
    head.castShadow = true;
    riderGroup.add(head);

    // Equipable Helmet Mesh (glows at +7/+8/+9)
    const helmetMat = new THREE.MeshStandardMaterial({
      color: 0xb0bac9,
      roughness: 0.35,
      metalness: 0.78,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const helmetMesh = new THREE.Group();
    helmetMesh.position.y = 1.66;
    const helmDome = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.43, 0.47), helmetMat);
    const helmCrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.17, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xc92a2a })
    );
    helmCrest.position.y = 0.24;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x151820 })
    );
    visor.position.set(0, -0.02, 0.22);

    // Mythic Horns for Fear Mask
    const helmHorns = new THREE.Group();
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      metalness: 0.85,
      roughness: 0.2,
      emissive: 0x805500,
      emissiveIntensity: 0.6,
    });
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 6), hornMat);
    hornL.position.set(-0.24, 0.2, 0);
    hornL.rotation.z = 0.45;
    const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 6), hornMat);
    hornR.position.set(0.24, 0.2, 0);
    hornR.rotation.z = -0.45;
    helmHorns.add(hornL, hornR);
    helmHorns.visible = false;

    helmetMesh.add(helmDome, helmCrest, visor, helmHorns);
    helmetMesh.visible = false;
    riderGroup.add(helmetMesh);

    // Equipable Shield Mesh on Left Arm (glows at +7/+8/+9)
    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0x455a75,
      metalness: 0.75,
      roughness: 0.28,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(-0.49, 0.98, 0.18);
    shieldGroup.rotation.y = -0.35;
    const shieldPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.34, 0.09, 6), shieldMat);
    shieldPlate.rotation.x = Math.PI / 2;
    const shieldBoss = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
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
      new THREE.BoxGeometry(0.36, 0.06, 0.08),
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

    // Extra Mythic Crystal Wings on Holy Dragon Sword
    const mythicSwordDecor = new THREE.Group();
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x4ef5ff,
      emissive: 0x00d9ff,
      emissiveIntensity: 1.4,
      metalness: 0.9,
      roughness: 0.15,
    });
    const wingL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.38, 4), wingMat);
    wingL.position.set(-0.18, 0.02, 0.34);
    wingL.rotation.z = 0.85;
    wingL.rotation.x = Math.PI / 2;
    const wingR = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.38, 4), wingMat);
    wingR.position.set(0.18, 0.02, 0.34);
    wingR.rotation.z = -0.85;
    wingR.rotation.x = Math.PI / 2;
    mythicSwordDecor.add(wingL, wingR);
    mythicSwordDecor.visible = false;
    bladeGroup.add(mythicSwordDecor);

    swordPivot.add(bladeGroup);

    const swordLight = new THREE.PointLight(0x00e5ff, 0, 6);
    swordLight.position.set(0, 0.1, 0.9);
    swordPivot.add(swordLight);

    // Hava Kilici orbiting cyan aura sparks around the blade
    const havaSparks = new THREE.Group();
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0x5cf4ff });
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), sparkMat);
      sp.position.set(0, 0, 0.55 + i * 0.25);
      havaSparks.add(sp);
    }
    havaSparks.visible = false;
    swordPivot.add(havaSparks);

    // +7/+8/+9 Light Beams radiating around character
    const lightBeams = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd43b,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 2.3), beamMat);
      const a = (i / 4) * Math.PI;
      b.position.y = 1.15;
      b.rotation.y = a;
      lightBeams.add(b);
    }
    lightBeams.visible = false;
    riderGroup.add(lightBeams);

    // Mythic +7/+8/+9 Crackling Electric / Lightning Arcs
    const lightningGroup = new THREE.Group();
    const boltMat = new THREE.MeshBasicMaterial({ color: 0x66f7ff });
    for (let i = 0; i < 5; i++) {
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.75, 0.035), boltMat);
      const a = (i / 5) * Math.PI * 2;
      bolt.position.set(Math.cos(a) * 0.72, 1.05, Math.sin(a) * 0.72);
      bolt.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.45;
      lightningGroup.add(bolt);
    }
    lightningGroup.visible = false;
    riderGroup.add(lightningGroup);

    const horseGroup = this.createHorse();
    horseGroup.visible = false;
    root.add(horseGroup);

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
      armorMat,
      helmetMesh,
      helmetMat,
      helmHorns,
      shieldGroup,
      shieldMat,
      swordPivot,
      bladeGroup,
      bladeMat,
      mythicSwordDecor,
      swordLight,
      havaSparks,
      lightBeams,
      beamMat,
      lightningGroup,
    };
  },

  createPortal(colorHex = 0x9b30ff) {
    const root = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.16, 10, 32),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 1.5,
        metalness: 0.7,
      })
    );
    ring.position.y = 1.7;
    root.add(ring);

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(1.38, 24),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    core.position.y = 1.7;
    root.add(core);

    const light = new THREE.PointLight(colorHex, 2.5, 12);
    light.position.set(0, 2.0, 0);
    root.add(light);

    return { root, ring, core };
  },

  createHorse() {
    const horse = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.78 });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0x221814, roughness: 0.85 });
    const saddleMat = new THREE.MeshStandardMaterial({ color: 0x8f2424, roughness: 0.65 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.68, 1.75), coatMat);
    torso.position.set(0, 0.96, 0);
    torso.castShadow = true;
    horse.add(torso);

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.65), saddleMat);
    saddle.position.set(0, 1.32, -0.05);
    horse.add(saddle);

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

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.16), maneMat);
    tail.position.set(0, 0.92, -0.98);
    tail.rotation.x = -0.35;
    horse.add(tail);

    const legGeo = new THREE.CylinderGeometry(0.09, 0.075, 0.74, 7);
    for (const [lx, ly, lz] of [
      [-0.24, 0.37, 0.62],
      [0.24, 0.37, 0.62],
      [-0.24, 0.37, -0.62],
      [0.24, 0.37, -0.62],
    ]) {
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

  createMetinStone(tierSpec) {
    const root = new THREE.Group();
    const scale = tierSpec.radius / 1.45;

    const rockMat = new THREE.MeshStandardMaterial({
      color: tierSpec.coreColor,
      roughness: 0.55,
      metalness: 0.3,
      emissive: tierSpec.emissiveColor,
      emissiveIntensity: 0.72,
    });

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.25 * scale, 0), rockMat);
    core.scale.set(1, 1.65, 1);
    core.position.y = 1.45 * scale;
    core.castShadow = true;
    root.add(core);

    const shardGeo = new THREE.ConeGeometry(0.42 * scale, 1.5 * scale, 5);
    const shardMat = new THREE.MeshStandardMaterial({
      color: tierSpec.coreColor,
      roughness: 0.45,
      emissive: tierSpec.emissiveColor,
      emissiveIntensity: 0.95,
    });
    for (let i = 0; i < 4; i++) {
      const shard = new THREE.Mesh(shardGeo, shardMat);
      const angle = (i / 4) * Math.PI * 2 + 0.4;
      shard.position.set(Math.cos(angle) * 0.82 * scale, 0.85 * scale, Math.sin(angle) * 0.82 * scale);
      shard.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.35;
      shard.rotation.y = angle;
      shard.castShadow = true;
      root.add(shard);
    }

    const glowLight = new THREE.PointLight(tierSpec.emissiveColor, 2.5, 9);
    glowLight.position.set(0, 1.8 * scale, 0);
    root.add(glowLight);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.3 * scale, 1.52 * scale, 28),
      new THREE.MeshBasicMaterial({
        color: tierSpec.emissiveColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    root.add(ring);

    return { root, core, rockMat, glowLight };
  },

  createMonster(kind, scale = 1.0) {
    const root = new THREE.Group();
    const visual = new THREE.Group();
    visual.scale.setScalar(scale);
    root.add(visual);

    let primaryColor = 0xe3dccb;
    let eyeColor = 0xff3b2f;
    let weaponColor = 0x7b5a4d;
    let ringColor = 0xff9f2e;

    if (kind === 'wolf') {
      primaryColor = 0x7c8591;
      eyeColor = 0xffdd33;
      weaponColor = 0xdadada;
      ringColor = 0xffd43b;
    } else if (kind === 'orc' || kind === 'boss_orc') {
      primaryColor = kind === 'boss_orc' ? 0x2f5e24 : 0x4d7c41;
      eyeColor = 0xffe600;
      weaponColor = 0x5c3c22;
      ringColor = kind === 'boss_orc' ? 0xff4d6d : 0x76d94c;
    } else if (kind === 'ice_golem' || kind === 'boss_ice') {
      primaryColor = kind === 'boss_ice' ? 0x1098ad : 0x74c0fc;
      eyeColor = 0xe3fafc;
      weaponColor = 0xa5f3fc;
      ringColor = 0x3bc9db;
    } else if (kind === 'dark_knight' || kind === 'dungeon_guard') {
      primaryColor = kind === 'dungeon_guard' ? 0x3b1e2e : 0x2f2847;
      eyeColor = 0xd66bff;
      weaponColor = 0x7c8ca6;
      ringColor = kind === 'dungeon_guard' ? 0xff8787 : 0xc47dff;
    } else if (kind === 'boss_lord' || kind === 'final_boss') {
      primaryColor = kind === 'final_boss' ? 0x1d0b14 : 0x45121e;
      eyeColor = 0xff2b70;
      weaponColor = kind === 'final_boss' ? 0xffd43b : 0xff8c2b;
      ringColor = 0xff2b70;
    }

    const bodyMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      roughness: kind === 'skeleton' ? 0.72 : 0.5,
      metalness: kind === 'dark_knight' || kind === 'boss_lord' ? 0.6 : 0.1,
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.68, 0.3), bodyMat);
    torso.position.y = 0.88;
    torso.castShadow = true;
    visual.add(torso);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.25), bodyMat);
    pelvis.position.y = 0.45;
    visual.add(pelvis);

    const legGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.48, 6);
    const legL = new THREE.Mesh(legGeo, bodyMat);
    legL.position.set(-0.12, 0.24, 0);
    const legR = new THREE.Mesh(legGeo, bodyMat);
    legR.position.set(0.12, 0.24, 0);
    visual.add(legL, legR);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), bodyMat);
    skull.position.y = 1.46;
    skull.castShadow = true;
    visual.add(skull);

    if (kind === 'boss_lord' || kind === 'boss_orc' || kind === 'boss_ice' || kind === 'boss_skeleton' || kind === 'final_boss') {
      const hornMat = new THREE.MeshStandardMaterial({
        color: 0xffc845,
        emissive: 0x802000,
        emissiveIntensity: 0.8,
        metalness: 0.8,
      });
      const hL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 6), hornMat);
      hL.position.set(-0.22, 1.72, 0);
      hL.rotation.z = 0.4;
      const hR = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 6), hornMat);
      hR.position.set(0.22, 1.72, 0);
      hR.rotation.z = -0.4;
      visual.add(hL, hR);
    }

    const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), eyeMat);
    eyeL.position.set(-0.08, 1.48, 0.18);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), eyeMat);
    eyeR.position.set(0.08, 1.48, 0.18);
    visual.add(eyeL, eyeR);

    const armPivot = new THREE.Group();
    armPivot.position.set(0.35, 1.05, 0.06);
    visual.add(armPivot);

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(kind === 'orc' ? 0.12 : 0.07, 0.05, kind === 'boss_lord' ? 1.1 : 0.82),
      new THREE.MeshStandardMaterial({
        color: weaponColor,
        metalness: 0.65,
        roughness: 0.4,
        emissive: kind === 'boss_lord' ? 0xff4500 : 0x000000,
        emissiveIntensity: kind === 'boss_lord' ? 0.7 : 0,
      })
    );
    blade.position.z = 0.48;
    armPivot.add(blade);

    const stunGroup = new THREE.Group();
    stunGroup.position.y = 1.95 * scale;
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
      new THREE.RingGeometry(0.48 * scale, 0.6 * scale, 20),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);

    return { root, armPivot, stunGroup, bodyMat };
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
    } else if (type === 'armor' || type === 'rare') {
      const isRare = type === 'rare';
      const armorBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.42, 0.32),
        new THREE.MeshStandardMaterial({
          color: isRare ? 0xffa94d : 0xa2b9ff,
          metalness: 0.75,
          roughness: 0.25,
          emissive: isRare ? 0xd9480f : 0x1d3f91,
          emissiveIntensity: isRare ? 0.85 : 0.55,
        })
      );
      armorBox.position.y = 0.32;
      root.add(armorBox);
    } else if (type === 'essence') {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({
          color: 0xe599f7,
          emissive: 0xae3ec9,
          emissiveIntensity: 1.1,
          roughness: 0.2,
        })
      );
      orb.position.y = 0.38;
      root.add(orb);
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
        : type === 'rare'
          ? 0xff922b
          : type === 'essence'
            ? 0xd06bff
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
        opacity: 0.75,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);

    return root;
  },
};
