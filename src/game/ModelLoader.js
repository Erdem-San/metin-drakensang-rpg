import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const MODEL_PATHS = {
  knight: '/models/Knight.glb',
  barbarian: '/models/Barbarian.glb',
  mage: '/models/Mage.glb',
  rogue: '/models/Rogue_Hooded.glb',
  skel_minion: '/models/Skeleton_Minion.glb',
  skel_warrior: '/models/Skeleton_Warrior.glb',
  skel_mage: '/models/Skeleton_Mage.glb',
};

class ModelLoaderManager {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();
  }

  async preloadAll() {
    const entries = Object.entries(MODEL_PATHS);
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const gltf = await this.loader.loadAsync(url);
          gltf.scene.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          this.cache.set(key, gltf);
        } catch (err) {
          console.warn(`Failed to load model ${key}:`, err);
        }
      })
    );
  }

  instantiate(key, scale = 1.0, tintHex = null) {
    const gltf = this.cache.get(key);
    if (!gltf) return null;

    const cloned = SkeletonUtils.clone(gltf.scene);
    cloned.scale.setScalar(scale);

    const materials = [];
    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          obj.material = obj.material.clone();
          if (tintHex !== null) {
            obj.material.color.lerp(new THREE.Color(tintHex), 0.35);
          }
          materials.push(obj.material);
        }
      }
    });

    const mixer = new THREE.AnimationMixer(cloned);
    const clips = gltf.animations || [];

    const findClip = (patterns) => {
      for (const p of patterns) {
        const found = clips.find((c) => c.name.toLowerCase().includes(p));
        if (found) return mixer.clipAction(found);
      }
      return clips[0] ? mixer.clipAction(clips[0]) : null;
    };

    const actions = {
      idle: findClip(['idle']),
      walk: findClip(['running_a', 'walking_a', 'run', 'walk']),
      attack: findClip(
        key === 'mage'
          ? ['spellcast_shoot', 'spellcast_raise', '1h_melee_attack_slice', 'attack']
          : key === 'rogue'
            ? ['dualwield_melee_attack_slice', '1h_melee_attack_slice', 'attack', 'slice']
            : ['1h_melee_attack_slice', 'attack', 'slice', 'chop', 'hit']
      ),
      death: findClip(['death_a', 'death']),
    };

    if (actions.idle) {
      actions.idle.play();
    }

    let currentAction = actions.idle;

    const playAnim = (name, loopOnce = false) => {
      const next = actions[name] || actions.idle;
      if (!next || next === currentAction) return;
      if (currentAction) currentAction.fadeOut(0.14);
      next.reset();
      if (loopOnce) {
        next.setLoop(THREE.LoopOnce, 1);
        next.clampWhenFinished = true;
      } else {
        next.setLoop(THREE.LoopRepeat, Infinity);
      }
      next.fadeIn(0.14).play();
      currentAction = next;
    };

    return {
      scene: cloned,
      mixer,
      actions,
      materials,
      playAnim,
    };
  }
}

export const modelLoader = new ModelLoaderManager();
