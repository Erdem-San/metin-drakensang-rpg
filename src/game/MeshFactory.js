import * as THREE from 'three';
import { modelLoader } from './ModelLoader.js';

/**
 * Modular 3D Mesh Factory.
 * Uses preloaded CC0 KayKit .glb rigged characters when available,
 * with clean Three.js procedural primitives for weapons, shields, Metin stones, and aura FX.
 */
export const MeshFactory = {
  createWarrior() {
    return this.createClassCharacter('warrior');
  },

  createClassCharacter(classId = 'warrior', ringColor = 0x45e884) {
    const root = new THREE.Group();
    const riderGroup = new THREE.Group();
    root.add(riderGroup);

    const modelKey = classId === 'ninja' ? 'rogue' : classId === 'mage' ? 'mage' : 'knight';
    const gltfInst = modelLoader.instantiate(modelKey, 0.95);
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x3b4d6b,
      roughness: 0.45,
      metalness: 0.55,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });

    const helmetMat = new THREE.MeshStandardMaterial({
      color: 0xb0bac9,
      roughness: 0.35,
      metalness: 0.78,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });

    const helmetMesh = new THREE.Group();
    const helmHorns = new THREE.Group();
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      metalness: 0.85,
      roughness: 0.2,
      emissive: 0x805500,
      emissiveIntensity: 0.6,
    });
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 6), hornMat);
    hornL.position.set(-0.22, 1.88, 0);
    hornL.rotation.z = 0.45;
    const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 6), hornMat);
    hornR.position.set(0.22, 1.88, 0);
    hornR.rotation.z = -0.45;
    helmHorns.add(hornL, hornR);
    helmHorns.visible = false;
    helmetMesh.add(helmHorns);
    riderGroup.add(helmetMesh);

    let gltfParts = null;
    if (gltfInst) {
      riderGroup.add(gltfInst.scene);
      const getNode = (name) =>
        gltfInst.scene.getObjectByName(name) ||
        gltfInst.scene.getObjectByName(name.replace(/\./g, '')) ||
        null;

      if (classId === 'ninja') {
        gltfParts = {
          classId,
          mainWeapon: getNode('Knife'),
          offWeapon: getNode('Knife_Offhand'),
          crossbow1H: getNode('1H_Crossbow'),
          crossbow2H: getNode('2H_Crossbow'),
          throwable: getNode('Throwable'),
          cape: getNode('Rogue_Cape'),
          body: getNode('Rogue_Body'),
          armL: getNode('Rogue_ArmLeft'),
          armR: getNode('Rogue_ArmRight'),
          legL: getNode('Rogue_LegLeft'),
          legR: getNode('Rogue_LegRight'),
          head: getNode('Rogue_Head_Hooded'),
          handR: getNode('handslot.r'),
          upperLegL: getNode('upperleg.l'),
          upperLegR: getNode('upperleg.r'),
        };
        for (const k of ['crossbow1H', 'crossbow2H', 'throwable']) {
          if (gltfParts[k]) gltfParts[k].visible = false;
        }
      } else if (classId === 'mage') {
        gltfParts = {
          classId,
          staff2H: getNode('2H_Staff'),
          wand1H: getNode('1H_Wand'),
          spellbookOpen: getNode('Spellbook_open'),
          spellbookClosed: getNode('Spellbook'),
          helmet: getNode('Mage_Hat'),
          cape: getNode('Mage_Cape'),
          body: getNode('Mage_Body'),
          armL: getNode('Mage_ArmLeft'),
          armR: getNode('Mage_ArmRight'),
          legL: getNode('Mage_LegLeft'),
          legR: getNode('Mage_LegRight'),
          head: getNode('Mage_Head'),
          handR: getNode('handslot.r'),
          upperLegL: getNode('upperleg.l'),
          upperLegR: getNode('upperleg.r'),
        };
        for (const k of ['wand1H', 'spellbookClosed', 'spellbookOpen']) {
          if (gltfParts[k]) gltfParts[k].visible = false;
        }
      } else {
        gltfParts = {
          classId: 'warrior',
          sword1H: getNode('1H_Sword'),
          sword2H: getNode('2H_Sword'),
          swordOffhand: getNode('1H_Sword_Offhand'),
          shieldRect: getNode('Rectangle_Shield'),
          shieldSpike: getNode('Spike_Shield'),
          shieldRound: getNode('Round_Shield'),
          shieldBadge: getNode('Badge_Shield'),
          helmet: getNode('Knight_Helmet'),
          cape: getNode('Knight_Cape'),
          body: getNode('Knight_Body'),
          armL: getNode('Knight_ArmLeft'),
          armR: getNode('Knight_ArmRight'),
          legL: getNode('Knight_LegLeft'),
          legR: getNode('Knight_LegRight'),
          handR: getNode('handslot.r'),
          upperLegL: getNode('upperleg.l'),
          upperLegR: getNode('upperleg.r'),
        };
        for (const k of ['sword2H', 'swordOffhand', 'shieldRect', 'shieldSpike', 'shieldRound', 'shieldBadge']) {
          if (gltfParts[k]) gltfParts[k].visible = false;
        }
      }

      // Save original material values so unarmored tunic vs equipped class armor toggles cleanly
      for (const k of ['body', 'armL', 'armR', 'legL', 'legR', 'cape']) {
        if (gltfParts[k]) {
          gltfParts[k].traverse((o) => {
            if (o.isMesh && o.material && !o.material.userData.origSaved) {
              o.material.userData.origSaved = true;
              o.material.userData.origColor = o.material.color.getHex();
              o.material.userData.origMetalness = o.material.metalness ?? 0.5;
              o.material.userData.origRoughness = o.material.roughness ?? 0.5;
            }
          });
        }
      }
    } else {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.72, 6, 12), armorMat);
      body.position.y = 0.85;
      riderGroup.add(body);
    }

    // Equipable Shield (hidden when gltfParts handles real 3D shield)
    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0x455a75,
      metalness: 0.75,
      roughness: 0.28,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const shieldGroup = new THREE.Group();
    shieldGroup.visible = false;
    if (!gltfParts) {
      shieldGroup.position.set(-0.52, 1.05, 0.22);
      shieldGroup.rotation.y = -0.4;
      const shieldPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.09, 6), shieldMat);
      shieldPlate.rotation.x = Math.PI / 2;
      shieldGroup.add(shieldPlate);
      riderGroup.add(shieldGroup);
    }

    // Sword Light & Sparkle Holder (uses GLB's built-in class weapons)
    const swordPivot = new THREE.Group();
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xdce6f2,
      metalness: 0.85,
      roughness: 0.2,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const bladeGroup = new THREE.Group();
    const mythicSwordDecor = new THREE.Group();
    mythicSwordDecor.visible = false;

    if (gltfParts && gltfParts.handR) {
      gltfParts.handR.add(swordPivot);
    } else {
      swordPivot.position.set(-0.38, 0.86, 0.22);
      riderGroup.add(swordPivot);
    }

    const swordLight = new THREE.PointLight(0x00e5ff, 0, 6);
    swordPivot.add(swordLight);

    // Arcane Shield Aura (for KO Mage)
    const arcaneShieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 18, 14),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.2,
        wireframe: true,
      })
    );
    arcaneShieldMesh.position.y = 1.0;
    arcaneShieldMesh.visible = false;
    riderGroup.add(arcaneShieldMesh);

    // +7/+8/+9 Orbiting Sparkle Dots around character
    const lightBeams = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.85,
    });
    const redSparkMat = new THREE.MeshBasicMaterial({
      color: 0xff3b3b,
      transparent: true,
      opacity: 0.9,
    });
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.055, 0),
        i % 3 === 0 ? redSparkMat : beamMat
      );
      const a = (i / 10) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.76, 0.35 + (i % 5) * 0.32, Math.sin(a) * 0.76);
      lightBeams.add(sp);
    }
    lightBeams.visible = false;
    riderGroup.add(lightBeams);

    // Weapon +7/+8/+9 Sparkle Dots
    const weaponAuraMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
    const weaponAuraSparks = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.05, 0),
        i % 2 === 0 ? redSparkMat : weaponAuraMat
      );
      const a = (i / 6) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.16, 0.28 + i * 0.16, Math.sin(a) * 0.16);
      weaponAuraSparks.add(sp);
    }
    weaponAuraSparks.visible = false;
    swordPivot.add(weaponAuraSparks);

    // Mythic +7/+8/+9 Orbiting Electric Spark Orbs
    const lightningGroup = new THREE.Group();
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xff4d4d });
    for (let i = 0; i < 6; i++) {
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), boltMat);
      const a = (i / 6) * Math.PI * 2;
      spark.position.set(Math.cos(a) * 0.82, 0.6 + (i % 3) * 0.38, Math.sin(a) * 0.82);
      lightningGroup.add(spark);
    }
    lightningGroup.visible = false;
    riderGroup.add(lightningGroup);

    const mountRig = this.createMountSet();
    const horseGroup = mountRig.root;
    const horseLegs = mountRig.horseLegs;
    horseGroup.visible = false;
    root.add(horseGroup);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.68, 24),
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

    return {
      classId,
      root,
      riderGroup,
      horseGroup,
      horseLegs,
      mountRig,
      gltfInst,
      gltfParts,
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
      arcaneShieldMesh,
      weaponAuraSparks,
      weaponAuraMat,
      lightBeams,
      beamMat,
      lightningGroup,
    };
  },

  createHorse() {
    const horse = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x5c341f, roughness: 0.72 });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.85 });
    const saddleMat = new THREE.MeshStandardMaterial({ color: 0x8b1e24, roughness: 0.58 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 0.8 });

    // Sculpted Rounded Barrel Torso + Chest + Haunches
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.05, 8, 14), coatMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.94, 0.02);
    torso.castShadow = true;
    horse.add(torso);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.41, 12, 10), coatMat);
    chest.position.set(0, 0.96, 0.56);
    chest.castShadow = true;
    horse.add(chest);

    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), coatMat);
    haunch.position.set(0, 0.95, -0.52);
    haunch.castShadow = true;
    horse.add(haunch);

    // Curved War Saddle + Golden Trim
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.62), saddleMat);
    saddle.position.set(0, 1.27, -0.02);
    horse.add(saddle);

    const saddleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.66), goldMat);
    saddleTrim.position.set(0, 1.22, -0.02);
    horse.add(saddleTrim);

    // Arched Neck & Sculpted Head/Muzzle/Ears
    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.58, 6, 10), coatMat);
    neck.position.set(0, 1.38, 0.74);
    neck.rotation.x = 0.48;
    neck.castShadow = true;
    horse.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.42), coatMat);
    head.position.set(0, 1.72, 1.02);
    head.rotation.x = 0.32;
    head.castShadow = true;
    horse.add(head);

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.28), coatMat);
    muzzle.position.set(0, 1.6, 1.26);
    muzzle.rotation.x = 0.42;
    horse.add(muzzle);

    for (const ex of [-0.09, 0.09]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 5), coatMat);
      ear.position.set(ex, 1.9, 0.94);
      horse.add(ear);
    }

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.66, 0.18), maneMat);
    mane.position.set(0, 1.48, 0.62);
    mane.rotation.x = 0.48;
    horse.add(mane);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.78, 7), maneMat);
    tail.position.set(0, 0.78, -0.96);
    tail.rotation.x = -0.45;
    horse.add(tail);

    // 4 Jointed Legs Pivoted at Hip Height for Gallop/Walk Animation
    const horseLegs = [];
    const legGeo = new THREE.CylinderGeometry(0.085, 0.065, 0.72, 8);
    const hoofGeo = new THREE.CylinderGeometry(0.075, 0.08, 0.12, 8);
    for (const [lx, lz] of [
      [-0.23, 0.56],
      [0.23, 0.56],
      [-0.23, -0.56],
      [0.23, -0.56],
    ]) {
      const legPivot = new THREE.Group();
      legPivot.position.set(lx, 0.78, lz);

      const leg = new THREE.Mesh(legGeo, coatMat);
      leg.position.y = -0.36;
      leg.castShadow = true;
      legPivot.add(leg);

      const hoof = new THREE.Mesh(hoofGeo, hoofMat);
      hoof.position.y = -0.72;
      legPivot.add(hoof);

      horse.add(legPivot);
      horseLegs.push(legPivot);
    }

    return { horse, horseLegs };
  },

  createMountSet() {
    const root = new THREE.Group();
    const { horse, horseLegs } = this.createHorse();
    root.add(horse);

    // 1. Wolf / War Hound Mount
    const wolf = new THREE.Group();
    wolf.visible = false;
    const furMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.78 });
    const furDarkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 });
    const amberEyeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const wTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 1.0, 8, 12), furMat);
    wTorso.rotation.x = Math.PI / 2;
    wTorso.position.set(0, 0.88, 0.04);
    wTorso.castShadow = true;
    const wChest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), furDarkMat);
    wChest.position.set(0, 0.94, 0.56);
    const wHead = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.42), furMat);
    wHead.position.set(0, 1.18, 0.98);
    const wSnout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.3), furDarkMat);
    wSnout.position.set(0, 1.12, 1.26);
    for (const ex of [-0.12, 0.12]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), furDarkMat);
      ear.position.set(ex, 1.4, 0.92);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), amberEyeMat);
      eye.position.set(ex * 0.9, 1.22, 1.18);
      wolf.add(ear, eye);
    }
    const wTail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.65, 6), furDarkMat);
    wTail.position.set(0, 0.9, -0.82);
    wTail.rotation.x = -0.85;
    const wolfLegs = [];
    for (const [lx, lz] of [[-0.22, 0.52], [0.22, 0.52], [-0.22, -0.52], [0.22, -0.52]]) {
      const piv = new THREE.Group();
      piv.position.set(lx, 0.72, lz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.66, 8), furMat);
      leg.position.y = -0.33;
      leg.castShadow = true;
      piv.add(leg);
      wolf.add(piv);
      wolfLegs.push(piv);
    }
    wolf.add(wTorso, wChest, wHead, wSnout, wTail);
    root.add(wolf);

    // 2. Giant Serpent Mount
    const serpent = new THREE.Group();
    serpent.visible = false;
    const scaleGMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42, metalness: 0.35 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.55 });
    const serpentSegments = [];
    for (let i = 0; i < 9; i++) {
      const r = 0.34 - i * 0.028;
      const seg = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.12, r), 10, 8), i % 2 === 0 ? scaleGMat : bellyMat);
      seg.position.set(0, 0.52 + (i === 0 ? 0.35 : 0), 0.75 - i * 0.28);
      seg.castShadow = true;
      serpent.add(seg);
      serpentSegments.push(seg);
    }
    const sHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.5), scaleGMat);
    sHead.position.set(0, 1.15, 1.05);
    const sHood = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.22, 0.14, 8), bellyMat);
    sHood.rotation.x = Math.PI / 2;
    sHood.position.set(0, 1.08, 0.85);
    for (const ex of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      eye.position.set(ex, 1.22, 1.26);
      serpent.add(eye);
    }
    serpent.add(sHead, sHood);
    root.add(serpent);

    // 3. Mini Dragon Mount
    const dragon = new THREE.Group();
    dragon.visible = false;
    const dScaleMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.45 });
    const dGoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.65 });
    const dBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.95, 8, 12), dScaleMat);
    dBody.rotation.x = Math.PI / 2;
    dBody.position.set(0, 0.95, 0);
    dBody.castShadow = true;
    const dNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.62, 8), dScaleMat);
    dNeck.position.set(0, 1.32, 0.68);
    dNeck.rotation.x = 0.5;
    const dHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.48), dScaleMat);
    dHead.position.set(0, 1.62, 1.02);
    for (const ex of [-0.11, 0.11]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 5), dGoldMat);
      horn.position.set(ex, 1.82, 0.88);
      horn.rotation.x = -0.5;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      eye.position.set(ex, 1.66, 1.25);
      dragon.add(horn, eye);
    }
    const dTail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 6), dScaleMat);
    dTail.position.set(0, 0.88, -0.95);
    dTail.rotation.x = -Math.PI / 2.2;
    const wingGeo = new THREE.BoxGeometry(1.15, 0.04, 0.58);
    const wingL = new THREE.Group();
    wingL.position.set(-0.28, 1.15, 0.12);
    const wingLMesh = new THREE.Mesh(wingGeo, dGoldMat);
    wingLMesh.position.x = -0.55;
    wingL.add(wingLMesh);
    const wingR = new THREE.Group();
    wingR.position.set(0.28, 1.15, 0.12);
    const wingRMesh = new THREE.Mesh(wingGeo, dGoldMat);
    wingRMesh.position.x = 0.55;
    wingR.add(wingRMesh);
    dragon.add(dBody, dNeck, dHead, dTail, wingL, wingR);
    root.add(dragon);

    return {
      root,
      models: { horse, wolf, serpent, dragon },
      horseLegs,
      wolfLegs,
      serpentSegments,
      dragonWings: [wingL, wingR],
    };
  },

  createNpc({ bodyColor, accentColor, ringColor, modelKey = 'mage' }) {
    const root = new THREE.Group();
    const gltfInst = modelLoader.instantiate(modelKey, 0.96, bodyColor);
    if (gltfInst) {
      root.add(gltfInst.scene);
    } else {
      const robeMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.78 });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.74, 6, 12), robeMat);
      body.position.y = 0.88;
      root.add(body);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.85, 28),
      new THREE.MeshBasicMaterial({
        color: ringColor || accentColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);

    return { root, gltfInst };
  },

  createBlacksmith() {
    const root = new THREE.Group();
    const gltfInst = modelLoader.instantiate('barbarian', 1.0, 0x8a5230);
    if (gltfInst) {
      root.add(gltfInst.scene);
    }

    const ironMat = new THREE.MeshStandardMaterial({ color: 0x4b535e, metalness: 0.7, roughness: 0.35 });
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

    return { root, gltfInst };
  },

  createMetinStone(tierSpec) {
    const root = new THREE.Group();
    const scale = tierSpec.radius / 1.45;

    const rockMat = new THREE.MeshStandardMaterial({
      color: tierSpec.coreColor,
      roughness: 0.45,
      metalness: 0.4,
      emissive: tierSpec.emissiveColor,
      emissiveIntensity: 0.85,
    });

    // Multi-layered Jagged Obsidian Monolith + Orbiting Rune Ring
    const basePedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15 * scale, 1.45 * scale, 0.45 * scale, 7),
      new THREE.MeshStandardMaterial({ color: 0x1a1820, roughness: 0.85 })
    );
    basePedestal.position.y = 0.22 * scale;
    basePedestal.castShadow = true;
    root.add(basePedestal);

    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 * scale, 0), rockMat);
    core.scale.set(0.95, 1.85, 0.95);
    core.position.y = 1.65 * scale;
    core.castShadow = true;
    root.add(core);

    const shardGeo = new THREE.ConeGeometry(0.32 * scale, 1.45 * scale, 5);
    const shardMat = new THREE.MeshStandardMaterial({
      color: tierSpec.coreColor,
      roughness: 0.35,
      emissive: tierSpec.emissiveColor,
      emissiveIntensity: 1.05,
    });
    for (let i = 0; i < 6; i++) {
      const shard = new THREE.Mesh(shardGeo, shardMat);
      const angle = (i / 6) * Math.PI * 2;
      shard.position.set(Math.cos(angle) * 0.95 * scale, 0.9 * scale, Math.sin(angle) * 0.95 * scale);
      shard.rotation.z = Math.cos(angle) * 0.4;
      shard.rotation.x = Math.sin(angle) * 0.4;
      shard.castShadow = true;
      root.add(shard);
    }

    const runeRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.42 * scale, 0.06 * scale, 6, 28),
      new THREE.MeshBasicMaterial({ color: tierSpec.emissiveColor, transparent: true, opacity: 0.8 })
    );
    runeRing.rotation.x = Math.PI / 2.2;
    runeRing.position.y = 1.45 * scale;
    root.add(runeRing);

    const glowLight = new THREE.PointLight(tierSpec.emissiveColor, 2.8, 10);
    glowLight.position.set(0, 1.9 * scale, 0);
    root.add(glowLight);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.35 * scale, 1.6 * scale, 28),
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

  createDragonBoss(bodyColor, accentColor, scale = 2.4) {
    const root = new THREE.Group();
    const dragon = new THREE.Group();
    dragon.scale.setScalar(scale * 0.55);
    root.add(dragon);

    const scaleMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.4,
      metalness: 0.45,
      emissive: accentColor,
      emissiveIntensity: 0.28,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.5,
      emissive: accentColor,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.65, 1.35, 8, 12), scaleMat);
    torso.rotation.x = Math.PI / 2.4;
    torso.position.set(0, 1.45, 0);
    torso.castShadow = true;
    dragon.add(torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.15, 8), scaleMat);
    neck.position.set(0, 2.35, 0.72);
    neck.rotation.x = 0.45;
    dragon.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.95), scaleMat);
    head.position.set(0, 2.9, 1.18);
    dragon.add(head);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    for (const ex of [-0.22, 0.22]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.12), eyeMat);
      eye.position.set(ex, 2.98, 1.62);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.65, 6), wingMat);
      horn.position.set(ex * 1.1, 3.35, 0.95);
      horn.rotation.x = -0.5;
      dragon.add(eye, horn);
    }

    // Spread Dragon Wings
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.35, 3), wingMat);
      wing.position.set(side * 1.45, 2.25, -0.25);
      wing.rotation.z = side * 1.15;
      wing.rotation.y = side * 0.25;
      wing.scale.set(0.18, 1, 1);
      dragon.add(wing);
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.8, 7), scaleMat);
    tail.position.set(0, 0.85, -1.25);
    tail.rotation.x = -1.15;
    dragon.add(tail);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.4, 28),
      new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    root.add(ring);

    return { root, gltfInst: null, stunGroup: new THREE.Group() };
  },

  createCyclopsBoss(bodyColor, scale = 2.15) {
    const root = new THREE.Group();
    const gltfInst = modelLoader.instantiate('barbarian', 0.95 * scale, bodyColor);
    if (gltfInst) {
      root.add(gltfInst.scene);
    }

    // Giant Glowing Cyclops Eye on forehead
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.18 * scale, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff2b4e })
    );
    eye.position.set(0, 1.62 * scale, 0.34 * scale);
    root.add(eye);

    const stunGroup = new THREE.Group();
    stunGroup.position.y = 2.1 * scale;
    stunGroup.visible = false;
    root.add(stunGroup);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55 * scale, 0.72 * scale, 24),
      new THREE.MeshBasicMaterial({ color: 0xff4d6d, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    root.add(ring);

    return { root, gltfInst, stunGroup };
  },

  createMonster(kind, scale = 1.0) {
    if (kind === 'boss_ice') {
      return this.createDragonBoss(0x1864ab, 0x22d3ee, scale);
    }
    if (kind === 'final_boss') {
      return this.createDragonBoss(0x3b0a1a, 0xff2b55, scale);
    }
    if (kind === 'boss_cyclops' || kind === 'boss_skeleton') {
      return this.createCyclopsBoss(kind === 'boss_skeleton' ? 0x8f8a7d : 0x8a2820, scale);
    }

    const root = new THREE.Group();

    let modelKey = 'skel_minion';
    let tintColor = null;
    let ringColor = 0xff9f2e;

    if (kind === 'wolf') {
      modelKey = 'skel_minion';
      tintColor = 0xd9c27e;
      ringColor = 0xffd43b;
    } else if (kind === 'orc' || kind === 'boss_orc') {
      modelKey = 'barbarian';
      tintColor = kind === 'boss_orc' ? 0x992222 : 0x3f8f38;
      ringColor = kind === 'boss_orc' ? 0xff4d6d : 0x76d94c;
    } else if (kind === 'ice_golem' || kind === 'boss_ice_golem') {
      modelKey = 'skel_warrior';
      tintColor = kind === 'boss_ice_golem' ? 0x00b4d8 : 0x5ce1ff;
      ringColor = 0x3bc9db;
    } else if (kind === 'dark_knight' || kind === 'dungeon_guard') {
      modelKey = 'skel_warrior';
      tintColor = kind === 'dungeon_guard' ? 0xc92a5a : 0x7b4dff;
      ringColor = kind === 'dungeon_guard' ? 0xff8787 : 0xc47dff;
    } else if (kind === 'boss_skeleton' || kind === 'boss_lord' || kind === 'final_boss') {
      modelKey = 'skel_mage';
      tintColor = kind === 'final_boss' ? 0xff1e56 : 0x8f2945;
      ringColor = 0xff2b70;
    }

    const gltfInst = modelLoader.instantiate(modelKey, 0.92 * scale, tintColor);
    if (gltfInst) {
      root.add(gltfInst.scene);
    } else {
      const fallback = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.4 * scale, 0.8 * scale, 6, 10),
        new THREE.MeshStandardMaterial({ color: tintColor || 0xe3dccb })
      );
      fallback.position.y = 0.9 * scale;
      root.add(fallback);
    }

    const stunGroup = new THREE.Group();
    stunGroup.position.y = 2.05 * scale;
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
      new THREE.RingGeometry(0.48 * scale, 0.62 * scale, 20),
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

    return { root, gltfInst, stunGroup };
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

  createPazarMesh() {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.78 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.75, roughness: 0.25, emissive: 0x92400e, emissiveIntensity: 0.45 });

    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.78, 1.05), woodMat);
    counter.position.y = 0.42;
    counter.castShadow = true;
    group.add(counter);

    for (const [px, pz] of [[-0.75, -0.45], [0.75, -0.45], [-0.75, 0.45], [0.75, 0.45]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), woodMat);
      post.position.set(px, 1.0, pz);
      group.add(post);
    }

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.65, 4), clothMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.2;
    roof.castShadow = true;
    group.add(roof);

    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldMat);
    orb.position.set(0, 1.25, 0);
    group.add(orb);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.32, 24),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    return group;
  },
};
