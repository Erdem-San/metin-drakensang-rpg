import * as THREE from 'three';
import {
  ARMOR_SHOP_POS,
  BLACKSMITH_POS,
  DUNGEONS,
  DUNGEON_NPC_POS,
  DUNGEON_PORTAL_POS,
  ITEM_SHOP_POS,
  MAP_BOUNDS,
  SAFE_ZONE,
} from './constants.js';
import { MeshFactory } from './MeshFactory.js';

export class World {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = [];
    this.dungeonObstacles = {}; // dungeonId -> [{x,z,radius}]
    this.groundMeshes = [];
    this.blacksmith = null;
    this.itemShop = null;
    this.armorShop = null;
    this.dungeonNpc = null;
    this.dungeonPortal = null;
    this.dungeonExitPortals = {}; // dungeonId -> portal obj
    this.torchLights = [];
    this.npcMixers = [];

    this.buildLighting();
    this.buildTerrain();
    this.buildSafeTownStructures();
    this.buildFarmEnvironment();
    this.buildAllDungeons();
    this.buildBlacksmith();
    this.buildVendors();
  }

  buildLighting() {
    const hemi = new THREE.HemisphereLight(0xdce8ff, 0x3b3328, 0.9);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d6, 1.35);
    sun.position.set(36, 48, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 160;
    sun.shadow.camera.left = -85;
    sun.shadow.camera.right = 85;
    sun.shadow.camera.top = 60;
    sun.shadow.camera.bottom = -60;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);
  }

  createGroundTexture(baseHex, speckHex1, speckHex2, repeatX = 16, repeatY = 16, isStone = false) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);

    if (isStone) {
      ctx.strokeStyle = speckHex1;
      ctx.lineWidth = 2;
      for (let y = 0; y < 128; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(128, y);
        ctx.stroke();
        const offset = (y / 32) % 2 === 0 ? 0 : 16;
        for (let x = offset; x < 128; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 32);
          ctx.stroke();
        }
      }
    }

    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 2 === 0 ? speckHex1 : speckHex2;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(Math.random() * 124, Math.random() * 124, 3 + Math.random() * 4, 3 + Math.random() * 4);
    }
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    return tex;
  }

  buildTerrain() {
    const farmW = MAP_BOUNDS.maxX - MAP_BOUNDS.minX + 24;
    const farmD = MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ + 24;
    const cx = (MAP_BOUNDS.minX + MAP_BOUNDS.maxX) / 2;
    const cz = (MAP_BOUNDS.minZ + MAP_BOUNDS.maxZ) / 2;

    const farmTex = this.createGroundTexture('#3c5a31', '#2d4724', '#507241', 28, 18);
    const farmMat = new THREE.MeshStandardMaterial({
      map: farmTex,
      roughness: 0.94,
      metalness: 0.02,
    });
    const farmMesh = new THREE.Mesh(new THREE.PlaneGeometry(farmW, farmD), farmMat);
    farmMesh.rotation.x = -Math.PI / 2;
    farmMesh.position.set(cx, 0, cz);
    farmMesh.receiveShadow = true;
    this.scene.add(farmMesh);
    this.groundMeshes.push(farmMesh);

    // Region 2: Yeşil Ork Vadisi (x: 40..84)
    const midTex = this.createGroundTexture('#2d4d25', '#1f3819', '#416936', 12, 16);
    const midFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(44, farmD - 10),
      new THREE.MeshStandardMaterial({ map: midTex, roughness: 0.95 })
    );
    midFloor.rotation.x = -Math.PI / 2;
    midFloor.position.set(62, 0.006, 0);
    midFloor.receiveShadow = true;
    this.scene.add(midFloor);
    this.groundMeshes.push(midFloor);

    // Region 3: Buzul Geçidi (x: 84..126)
    const iceTex = this.createGroundTexture('#688a9e', '#4f6f82', '#9ac0d4', 12, 16);
    const iceFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(42, farmD - 10),
      new THREE.MeshStandardMaterial({ map: iceTex, roughness: 0.65 })
    );
    iceFloor.rotation.x = -Math.PI / 2;
    iceFloor.position.set(105, 0.007, 0);
    iceFloor.receiveShadow = true;
    this.scene.add(iceFloor);
    this.groundMeshes.push(iceFloor);

    // Region 4: Karanlık Zirve (x: 126..188)
    const darkTex = this.createGroundTexture('#2c222b', '#1b131a', '#4a2b38', 14, 16);
    const highFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(62, farmD - 10),
      new THREE.MeshStandardMaterial({ map: darkTex, roughness: 0.95 })
    );
    highFloor.rotation.x = -Math.PI / 2;
    highFloor.position.set(157, 0.008, 0);
    highFloor.receiveShadow = true;
    this.scene.add(highFloor);
    this.groundMeshes.push(highFloor);

    // Dirt Road
    const dirtTex = this.createGroundTexture('#6b533b', '#523e2b', '#82674c', 36, 2);
    const dirtMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.96 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(176, 5.2), dirtMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(80, 0.012, 0);
    road.receiveShadow = true;
    this.scene.add(road);
    this.groundMeshes.push(road);

    // Safe Town Stone Plaza
    const townW = SAFE_ZONE.maxX - SAFE_ZONE.minX;
    const townD = SAFE_ZONE.maxZ - SAFE_ZONE.minZ;
    const townCx = (SAFE_ZONE.minX + SAFE_ZONE.maxX) / 2;
    const townCz = (SAFE_ZONE.minZ + SAFE_ZONE.maxZ) / 2;

    const stoneTex = this.createGroundTexture('#6f747d', '#494d54', '#8b919c', 6, 8, true);
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.85,
      metalness: 0.08,
    });
    const townFloor = new THREE.Mesh(new THREE.BoxGeometry(townW, 0.08, townD), stoneMat);
    townFloor.position.set(townCx, 0.02, townCz);
    townFloor.receiveShadow = true;
    this.scene.add(townFloor);
    this.groundMeshes.push(townFloor);
  }

  buildSafeTownStructures() {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x565a62, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x6b2f2a, roughness: 0.75 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x828791, roughness: 0.7 });

    const wallSegments = [
      { x: -20, z: -15.8, w: 24, d: 0.8, h: 1.5 },
      { x: -20, z: 15.8, w: 24, d: 0.8, h: 1.5 },
      { x: -31.8, z: 0, w: 0.8, d: 32, h: 1.5 },
      { x: -8.2, z: -10.5, w: 0.8, d: 11, h: 1.5 },
      { x: -8.2, z: 10.5, w: 0.8, d: 11, h: 1.5 },
    ];

    for (const seg of wallSegments) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(seg.w, seg.h, seg.d), wallMat);
      m.position.set(seg.x, seg.h / 2, seg.z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }

    for (const gz of [-5.2, 5.2]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.1, 1.1), pillarMat);
      pillar.position.set(-8.2, 1.55, gz);
      pillar.castShadow = true;
      this.scene.add(pillar);
      this.obstacles.push({ x: -8.2, z: gz, radius: 0.75 });

      const flame = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshBasicMaterial({ color: 0xffaa33 })
      );
      flame.position.set(-8.2, 3.35, gz);
      this.scene.add(flame);

      const light = new THREE.PointLight(0xff9b38, 1.8, 11);
      light.position.set(-8.2, 3.5, gz);
      this.scene.add(light);
      this.torchLights.push(light);
    }

    const forgeBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 4.2), wallMat);
    forgeBody.position.set(-24.5, 1.6, -7.8);
    forgeBody.castShadow = true;
    this.scene.add(forgeBody);
    this.obstacles.push({ x: -24.5, z: -7.8, radius: 2.9 });

    const forgeRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.2, 4), roofMat);
    forgeRoof.rotation.y = Math.PI / 4;
    forgeRoof.position.set(-24.5, 4.3, -7.8);
    forgeRoof.castShadow = true;
    this.scene.add(forgeRoof);

    const houseBody = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.4, 4.6), wallMat);
    houseBody.position.set(-26, 1.7, 9.5);
    houseBody.castShadow = true;
    this.scene.add(houseBody);
    this.obstacles.push({ x: -26, z: 9.5, radius: 3.1 });

    const houseRoof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.3, 4), roofMat);
    houseRoof.rotation.y = Math.PI / 4;
    houseRoof.position.set(-26, 4.5, 9.5);
    houseRoof.castShadow = true;
    this.scene.add(houseRoof);
  }

  buildFarmEnvironment() {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2c5c2e, roughness: 0.85 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5f6368, roughness: 0.85 });

    const trees = [
      { x: 2, z: -28 },
      { x: 20, z: -32 },
      { x: 44, z: -30 },
      { x: 66, z: -32 },
      { x: 1, z: 28 },
      { x: 24, z: 32 },
      { x: 52, z: 30 },
      { x: 74, z: 32 },
    ];
    for (const t of trees) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.2, 7), trunkMat);
      trunk.position.set(t.x, 1.1, t.z);
      trunk.castShadow = true;
      this.scene.add(trunk);

      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.1, 7), leafMat);
      crown.position.set(t.x, 3.1, t.z);
      crown.castShadow = true;
      this.scene.add(crown);

      this.obstacles.push({ x: t.x, z: t.z, radius: 0.9 });
    }

    const rocks = [
      { x: 5, z: -15, s: 1.1 },
      { x: 40, z: -18, s: 1.3 },
      { x: 88, z: 22, s: 1.4 },
      { x: 112, z: -20, s: 1.5 },
      { x: 146, z: 24, s: 1.5 },
    ];
    for (const r of rocks) {
      const rock = new THREE.Mesh(new THREE.OctahedronGeometry(r.s, 0), rockMat);
      rock.scale.set(1.2, 0.7, 1.0);
      rock.position.set(r.x, r.s * 0.4, r.z);
      rock.castShadow = true;
      this.scene.add(rock);
      this.obstacles.push({ x: r.x, z: r.z, radius: r.s * 0.95 });
    }
  }

  buildAllDungeons() {
    // Open-World East Dungeon Portal
    const ent = MeshFactory.createPortal(0x9b30ff);
    ent.root.position.set(DUNGEON_PORTAL_POS.x, 0, DUNGEON_PORTAL_POS.z);
    ent.root.rotation.y = Math.PI / 2;
    ent.root.traverse((o) => {
      o.userData.interactType = 'dungeon_menu';
    });
    this.scene.add(ent.root);
    this.dungeonPortal = {
      name: 'Zindan Kapısı (Tıkla / E)',
      x: DUNGEON_PORTAL_POS.x,
      z: DUNGEON_PORTAL_POS.z,
      mesh: ent.root,
      ring: ent.ring,
    };

    // Build all 4 Walled Corridor Dungeons
    for (const d of Object.values(DUNGEONS)) {
      const obsList = [];
      this.dungeonObstacles[d.id] = obsList;

      const dw = d.bounds.maxX - d.bounds.minX;
      const dd = d.bounds.maxZ - d.bounds.minZ;
      const dcx = (d.bounds.minX + d.bounds.maxX) / 2;
      const dcz = (d.bounds.minZ + d.bounds.maxZ) / 2;

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(dw, dd),
        new THREE.MeshStandardMaterial({ color: d.floorColor, roughness: 0.9 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(dcx, 0.01, dcz);
      floor.receiveShadow = true;
      this.scene.add(floor);
      this.groundMeshes.push(floor);

      // Glowing Corridor Path Strip leading from entrance to boss room
      const pathStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(dw - 10, 5.2),
        new THREE.MeshStandardMaterial({
          color: d.wallColor,
          emissive: d.accentColor,
          emissiveIntensity: 0.14,
          roughness: 0.85,
        })
      );
      pathStrip.rotation.x = -Math.PI / 2;
      pathStrip.position.set(dcx, 0.016, 0);
      this.scene.add(pathStrip);
      this.groundMeshes.push(pathStrip);

      // Corridor Side Walls & Staggered Gate Pillars forming a true dungeon path
      const wallMat = new THREE.MeshStandardMaterial({
        color: d.wallColor,
        roughness: 0.75,
        emissive: d.accentColor,
        emissiveIntensity: 0.15,
      });

      const pillarXs = [
        d.bounds.minX + Math.round(dw * 0.2),
        d.bounds.minX + Math.round(dw * 0.4),
        d.bounds.minX + Math.round(dw * 0.62),
        d.bounds.minX + Math.round(dw * 0.82),
      ];
      for (const px of pillarXs) {
        for (const pz of [-10.5, 10.5]) {
          const wallBlock = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.4, 9.5), wallMat);
          wallBlock.position.set(px, 2.2, pz);
          this.scene.add(wallBlock);
          obsList.push({ x: px, z: pz - 3.0, radius: 1.6 });
          obsList.push({ x: px, z: pz, radius: 1.6 });
          obsList.push({ x: px, z: pz + 3.0, radius: 1.6 });
        }
      }

      // Exit Portal at entrance of each Dungeon
      const ex = MeshFactory.createPortal(0x3bc9db);
      ex.root.position.set(d.exitPos.x, 0, d.exitPos.z);
      ex.root.rotation.y = Math.PI / 2;
      ex.root.traverse((o) => {
        o.userData.interactType = 'dungeon_exit';
      });
      this.scene.add(ex.root);
      this.dungeonExitPortals[d.id] = {
        name: 'Açık Dünyaya Dön',
        x: d.exitPos.x,
        z: d.exitPos.z,
        mesh: ex.root,
        ring: ex.ring,
      };
    }
  }

  buildBlacksmith() {
    const { root, gltfInst } = MeshFactory.createBlacksmith();
    if (gltfInst) this.npcMixers.push(gltfInst.mixer);
    root.position.set(BLACKSMITH_POS.x, 0, BLACKSMITH_POS.z);
    root.rotation.y = Math.PI * 0.35;
    root.traverse((obj) => {
      obj.userData.interactType = 'blacksmith';
    });
    this.scene.add(root);

    this.obstacles.push({ x: BLACKSMITH_POS.x, z: BLACKSMITH_POS.z, radius: 0.85 });
    this.blacksmith = { name: 'Demirci', x: BLACKSMITH_POS.x, z: BLACKSMITH_POS.z, mesh: root };
  }

  buildVendors() {
    const itemNpc = MeshFactory.createNpc({
      bodyColor: 0x22684d,
      accentColor: 0xe6b843,
      ringColor: 0x45e8b0,
      modelKey: 'mage',
    });
    if (itemNpc.gltfInst) this.npcMixers.push(itemNpc.gltfInst.mixer);
    itemNpc.root.position.set(ITEM_SHOP_POS.x, 0, ITEM_SHOP_POS.z);
    itemNpc.root.rotation.y = Math.PI * 0.15;
    itemNpc.root.traverse((obj) => {
      obj.userData.interactType = 'item_shop';
    });
    this.scene.add(itemNpc.root);
    this.obstacles.push({ x: ITEM_SHOP_POS.x, z: ITEM_SHOP_POS.z, radius: 0.8 });
    this.itemShop = { name: 'Item Satıcısı', x: ITEM_SHOP_POS.x, z: ITEM_SHOP_POS.z, mesh: itemNpc.root };

    const armorNpc = MeshFactory.createNpc({
      bodyColor: 0x45346e,
      accentColor: 0xc2cad8,
      ringColor: 0xa685ff,
      modelKey: 'knight',
    });
    if (armorNpc.gltfInst) this.npcMixers.push(armorNpc.gltfInst.mixer);
    armorNpc.root.position.set(ARMOR_SHOP_POS.x, 0, ARMOR_SHOP_POS.z);
    armorNpc.root.rotation.y = Math.PI * 0.55;
    armorNpc.root.traverse((obj) => {
      obj.userData.interactType = 'armor_shop';
    });
    this.scene.add(armorNpc.root);
    this.obstacles.push({ x: ARMOR_SHOP_POS.x, z: ARMOR_SHOP_POS.z, radius: 0.8 });
    this.armorShop = { name: 'Zırh Satıcısı', x: ARMOR_SHOP_POS.x, z: ARMOR_SHOP_POS.z, mesh: armorNpc.root };

    // Town Zindan Bekcisi NPC
    const dgNpc = MeshFactory.createNpc({
      bodyColor: 0x381d52,
      accentColor: 0xc77dff,
      ringColor: 0xb15cff,
      modelKey: 'rogue',
    });
    if (dgNpc.gltfInst) this.npcMixers.push(dgNpc.gltfInst.mixer);
    dgNpc.root.position.set(DUNGEON_NPC_POS.x, 0, DUNGEON_NPC_POS.z);
    dgNpc.root.rotation.y = -Math.PI * 0.35;
    dgNpc.root.traverse((obj) => {
      obj.userData.interactType = 'dungeon_menu';
    });
    this.scene.add(dgNpc.root);
    this.obstacles.push({ x: DUNGEON_NPC_POS.x, z: DUNGEON_NPC_POS.z, radius: 0.8 });
    this.dungeonNpc = { name: 'Zindan Bekçisi', x: DUNGEON_NPC_POS.x, z: DUNGEON_NPC_POS.z, mesh: dgNpc.root };
  }

  update(time, dt = 0.016) {
    for (let i = 0; i < this.torchLights.length; i++) {
      this.torchLights[i].intensity = 1.7 + Math.sin(time * 8 + i * 2) * 0.22;
    }
    for (const m of this.npcMixers) m.update(dt);
    if (this.dungeonPortal) this.dungeonPortal.ring.rotation.z = time * 1.4;
    for (const p of Object.values(this.dungeonExitPortals)) {
      p.ring.rotation.z = -time * 1.4;
    }
  }
}
