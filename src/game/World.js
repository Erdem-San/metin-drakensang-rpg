import * as THREE from 'three';
import { ARMOR_SHOP_POS, BLACKSMITH_POS, ITEM_SHOP_POS, MAP_BOUNDS, SAFE_ZONE } from './constants.js';
import { MeshFactory } from './MeshFactory.js';

export class World {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = [];
    this.groundMeshes = [];
    this.blacksmith = null;
    this.itemShop = null;
    this.armorShop = null;
    this.torchLights = [];

    this.buildLighting();
    this.buildTerrain();
    this.buildSafeTownStructures();
    this.buildFarmEnvironment();
    this.buildBlacksmith();
    this.buildVendors();
  }

  buildLighting() {
    const hemi = new THREE.HemisphereLight(0xdce8ff, 0x3b3328, 0.88);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d6, 1.35);
    sun.position.set(28, 42, 26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 140;
    sun.shadow.camera.left = -70;
    sun.shadow.camera.right = 70;
    sun.shadow.camera.top = 50;
    sun.shadow.camera.bottom = -50;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);
  }

  buildTerrain() {
    // Base Farm Grass Ground covering expanded world
    const farmW = MAP_BOUNDS.maxX - MAP_BOUNDS.minX + 20;
    const farmD = MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ + 20;
    const cx = (MAP_BOUNDS.minX + MAP_BOUNDS.maxX) / 2;
    const cz = (MAP_BOUNDS.minZ + MAP_BOUNDS.maxZ) / 2;

    const farmMat = new THREE.MeshStandardMaterial({
      color: 0x3f5d34,
      roughness: 0.94,
      metalness: 0.02,
    });
    const farmMesh = new THREE.Mesh(new THREE.PlaneGeometry(farmW, farmD), farmMat);
    farmMesh.rotation.x = -Math.PI / 2;
    farmMesh.position.set(cx, 0, cz);
    farmMesh.receiveShadow = true;
    this.scene.add(farmMesh);
    this.groundMeshes.push(farmMesh);

    // Mid Zone (Ork Vadisi) darker highland floor
    const midFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(32, farmD - 10),
      new THREE.MeshStandardMaterial({ color: 0x384a31, roughness: 0.95 })
    );
    midFloor.rotation.x = -Math.PI / 2;
    midFloor.position.set(47, 0.006, 0);
    midFloor.receiveShadow = true;
    this.scene.add(midFloor);
    this.groundMeshes.push(midFloor);

    // High Zone (Karanlık Zirve / Boss Area) volcanic ash floor
    const highFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, farmD - 10),
      new THREE.MeshStandardMaterial({ color: 0x2b252c, roughness: 0.95 })
    );
    highFloor.rotation.x = -Math.PI / 2;
    highFloor.position.set(80, 0.008, 0);
    highFloor.receiveShadow = true;
    this.scene.add(highFloor);
    this.groundMeshes.push(highFloor);

    // Dirt Road & Patches leading east
    const dirtMat = new THREE.MeshStandardMaterial({ color: 0x6a533c, roughness: 0.96 });
    const dirtSpots = [
      { x: 10, z: 0, w: 38, d: 5.5 },
      { x: 46, z: 0, w: 34, d: 5.0 },
      { x: 11, z: -9, w: 9, d: 8 },
      { x: 22, z: 10, w: 9, d: 8 },
      { x: 45, z: -14, w: 10, d: 9 },
      { x: 78, z: -12, w: 11, d: 10 },
    ];
    for (const spot of dirtSpots) {
      const patch = new THREE.Mesh(new THREE.CylinderGeometry(spot.w * 0.5, spot.w * 0.55, 0.03, 18), dirtMat);
      patch.scale.set(1, 1, spot.d / spot.w);
      patch.position.set(spot.x, 0.014, spot.z);
      patch.receiveShadow = true;
      this.scene.add(patch);
      this.groundMeshes.push(patch);
    }

    // Safe Town Stone Plaza
    const townW = SAFE_ZONE.maxX - SAFE_ZONE.minX;
    const townD = SAFE_ZONE.maxZ - SAFE_ZONE.minZ;
    const townCx = (SAFE_ZONE.minX + SAFE_ZONE.maxX) / 2;
    const townCz = (SAFE_ZONE.minZ + SAFE_ZONE.maxZ) / 2;

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x6b7078,
      roughness: 0.85,
      metalness: 0.08,
    });
    const townFloor = new THREE.Mesh(new THREE.BoxGeometry(townW, 0.08, townD), stoneMat);
    townFloor.position.set(townCx, 0.02, townCz);
    townFloor.receiveShadow = true;
    this.scene.add(townFloor);
    this.groundMeshes.push(townFloor);

    const tileBorderMat = new THREE.MeshStandardMaterial({ color: 0x555961, roughness: 0.9 });
    const centerMedal = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.09, 24), tileBorderMat);
    centerMedal.position.set(-19, 0.025, 0);
    centerMedal.receiveShadow = true;
    this.scene.add(centerMedal);
    this.groundMeshes.push(centerMedal);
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
    forgeBody.receiveShadow = true;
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
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x221b2b,
      roughness: 0.5,
      emissive: 0x451238,
      emissiveIntensity: 0.4,
    });

    const trees = [
      { x: 2, z: -26 },
      { x: 18, z: -29 },
      { x: 34, z: -27 },
      { x: 52, z: -29 },
      { x: 1, z: 26 },
      { x: 20, z: 28 },
      { x: 40, z: 26 },
      { x: 58, z: 27 },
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
      { x: 35, z: -18, s: 1.3 },
      { x: 42, z: 20, s: 1.4 },
      { x: 64, z: -19, s: 1.5 },
      { x: 67, z: 18, s: 1.4 },
    ];
    for (const r of rocks) {
      const rock = new THREE.Mesh(new THREE.OctahedronGeometry(r.s, 0), rockMat);
      rock.scale.set(1.2, 0.7, 1.0);
      rock.position.set(r.x, r.s * 0.4, r.z);
      rock.castShadow = true;
      this.scene.add(rock);
      this.obstacles.push({ x: r.x, z: r.z, radius: r.s * 0.95 });
    }

    // Obsidian pillars around Boss Arena
    for (const p of [
      { x: 76, z: -22 },
      { x: 91, z: -20 },
      { x: 92, z: 14 },
      { x: 75, z: 22 },
    ]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 1.4), obsidianMat);
      pillar.position.set(p.x, 2.6, p.z);
      pillar.castShadow = true;
      this.scene.add(pillar);
      this.obstacles.push({ x: p.x, z: p.z, radius: 1.0 });
    }
  }

  buildBlacksmith() {
    const { root } = MeshFactory.createBlacksmith();
    root.position.set(BLACKSMITH_POS.x, 0, BLACKSMITH_POS.z);
    root.rotation.y = Math.PI * 0.35;
    root.traverse((obj) => {
      obj.userData.interactType = 'blacksmith';
    });
    this.scene.add(root);

    this.obstacles.push({ x: BLACKSMITH_POS.x, z: BLACKSMITH_POS.z, radius: 0.85 });
    this.blacksmith = {
      name: 'Demirci',
      x: BLACKSMITH_POS.x,
      z: BLACKSMITH_POS.z,
      mesh: root,
    };
  }

  buildVendors() {
    const itemNpc = MeshFactory.createNpc({
      bodyColor: 0x22684d,
      accentColor: 0xe6b843,
      ringColor: 0x45e8b0,
    });
    itemNpc.root.position.set(ITEM_SHOP_POS.x, 0, ITEM_SHOP_POS.z);
    itemNpc.root.rotation.y = Math.PI * 0.15;
    itemNpc.root.traverse((obj) => {
      obj.userData.interactType = 'item_shop';
    });
    this.scene.add(itemNpc.root);
    this.obstacles.push({ x: ITEM_SHOP_POS.x, z: ITEM_SHOP_POS.z, radius: 0.8 });
    this.itemShop = {
      name: 'Item Satıcısı',
      x: ITEM_SHOP_POS.x,
      z: ITEM_SHOP_POS.z,
      mesh: itemNpc.root,
    };

    const armorNpc = MeshFactory.createNpc({
      bodyColor: 0x45346e,
      accentColor: 0xc2cad8,
      ringColor: 0xa685ff,
    });
    armorNpc.root.position.set(ARMOR_SHOP_POS.x, 0, ARMOR_SHOP_POS.z);
    armorNpc.root.rotation.y = Math.PI * 0.55;
    armorNpc.root.traverse((obj) => {
      obj.userData.interactType = 'armor_shop';
    });
    this.scene.add(armorNpc.root);
    this.obstacles.push({ x: ARMOR_SHOP_POS.x, z: ARMOR_SHOP_POS.z, radius: 0.8 });
    this.armorShop = {
      name: 'Zırh Satıcısı',
      x: ARMOR_SHOP_POS.x,
      z: ARMOR_SHOP_POS.z,
      mesh: armorNpc.root,
    };
  }

  update(time) {
    for (let i = 0; i < this.torchLights.length; i++) {
      this.torchLights[i].intensity = 1.7 + Math.sin(time * 8 + i * 2) * 0.22;
    }
  }
}
