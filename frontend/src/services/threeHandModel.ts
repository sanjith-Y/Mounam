/**
 * threeHandModel.ts
 * MOUNAM 3D Two-Hand ISL Engine
 * Rigged Realistic Human Hand & Forearm Model
 * Uses GLTF/GLB skinned human hand meshes with exact Armature-space Forward Kinematics,
 * seamless elliptical forearm-to-wrist connection, dark sleeve cuffs, and PBR skin materials.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface FingerJoints {
  base: THREE.Group;
  mcp: THREE.Object3D;
  pip: THREE.Object3D;
  dip: THREE.Object3D;
  tipMesh?: THREE.Object3D;
}

export interface HandRig {
  root: THREE.Group;
  forearm: THREE.Group;
  wrist: THREE.Group;
  palm: THREE.Group;
  isLeft: boolean;
  fingers: {
    thumb: FingerJoints;
    index: FingerJoints;
    middle: FingerJoints;
    ring: FingerJoints;
    pinky: FingerJoints;
  };
  setPose: (pose: Partial<HandPoseState>, lerpFactor?: number) => void;
  getPose: () => HandPoseState;
  resetPose: () => void;
  dispose: () => void;
}

export interface HandPoseState {
  position: [number, number, number];
  rotation: [number, number, number]; // pitch, yaw, roll in radians
  wristFlex: [number, number]; // [flexion/extension, abduction/adduction]
  thumb: [number, number, number];
  index: [number, number, number];
  middle: [number, number, number];
  ring: [number, number, number];
  pinky: [number, number, number];
  spread: [number, number, number, number, number]; // thumb, index, middle, ring, pinky
  thumbOpposition: number;
}

/**
 * Default Neutral Rest Pose (coordinates in ISL animation space, uniformly scaled by POS_SCALE = 0.20)
 * Hands enter naturally from bottom corners with clear, relaxed, separated fingers.
 */
export const DEFAULT_REST_POSE_RIGHT: HandPoseState = {
  position: [0.60, -0.22, 0],
  rotation: [-0.14, -0.10, 0.14],
  wristFlex: [0.04, 0],
  thumb: [0.12, 0.12, 0.06],
  index: [0.16, 0.20, 0.12],
  middle: [0.20, 0.24, 0.14],
  ring: [0.24, 0.28, 0.16],
  pinky: [0.28, 0.32, 0.18],
  spread: [0, 0.05, 0, -0.05, -0.10],
  thumbOpposition: 0.15,
};

export const DEFAULT_REST_POSE_LEFT: HandPoseState = {
  position: [-0.60, -0.22, 0],
  rotation: [-0.14, 0.10, -0.14],
  wristFlex: [0.04, 0],
  thumb: [0.12, 0.12, 0.06],
  index: [0.16, 0.20, 0.12],
  middle: [0.20, 0.24, 0.14],
  ring: [0.24, 0.28, 0.16],
  pinky: [0.28, 0.32, 0.18],
  spread: [0, -0.05, 0, 0.05, 0.10],
  thumbOpposition: 0.15,
};

const POS_SCALE = 0.20;

/** Create procedural epidermal texture with subtle pore & dermal micro-grain */
function createSkinTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#dc9d78');
  grad.addColorStop(0.5, '#d1916d');
  grad.addColorStop(1, '#c5835f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const imgData = ctx.getImageData(0, 0, 512, 512);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 6;
    imgData.data[i] = Math.min(255, Math.max(0, imgData.data[i] + noise));
    imgData.data[i + 1] = Math.min(255, Math.max(0, imgData.data[i + 1] + noise * 0.8));
    imgData.data[i + 2] = Math.min(255, Math.max(0, imgData.data[i + 2] + noise * 0.6));
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

const sharedSkinTexture = typeof document !== 'undefined' ? createSkinTexture() : null;

/**
 * Creates an authentic human hand model powered by realistic GLTF skinned mesh
 * with Armature-space forward kinematic finger articulation, flush forearm, and sleeve cuff.
 */
export function createRealisticHand(isLeft: boolean): HandRig {
  const disposables: Array<{ dispose: () => void }> = [];

  // Natural Human PBR Skin Material
  const skinMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xd1916d,
    map: sharedSkinTexture,
    roughness: 0.56,
    metalness: 0.01,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
    reflectivity: 0.40,
  });
  disposables.push(skinMaterial);

  // Dark Navy Sleeve Material
  const sleeveMaterial = new THREE.MeshStandardMaterial({
    color: 0x111625,
    roughness: 0.92,
    metalness: 0.05,
  });
  disposables.push(sleeveMaterial);

  const root = new THREE.Group();
  root.name = isLeft ? 'LeftHandRoot' : 'RightHandRoot';
  root.scale.setScalar(0.76);

  const armGroup = new THREE.Group();
  armGroup.name = 'ArmGroup';
  root.add(armGroup);

  const wrist = new THREE.Group();
  wrist.name = 'WristGroup';
  armGroup.add(wrist);

  const palm = new THREE.Group();
  palm.name = 'PalmGroup';
  wrist.add(palm);

  const createDummyFinger = (name: string): FingerJoints => {
    const base = new THREE.Group();
    base.name = `${name}_Base`;
    const mcp = new THREE.Group();
    const pip = new THREE.Group();
    const dip = new THREE.Group();
    base.add(mcp);
    mcp.add(pip);
    pip.add(dip);
    palm.add(base);
    return { base, mcp, pip, dip };
  };

  const fingers: HandRig['fingers'] = {
    thumb: createDummyFinger('Thumb'),
    index: createDummyFinger('Index'),
    middle: createDummyFinger('Middle'),
    ring: createDummyFinger('Ring'),
    pinky: createDummyFinger('Pinky'),
  };

  let currentPose: HandPoseState = JSON.parse(
    JSON.stringify(isLeft ? DEFAULT_REST_POSE_LEFT : DEFAULT_REST_POSE_RIGHT)
  );
  // Pre-scale stored currentPose.position to world units
  currentPose.position = [
    currentPose.position[0] * POS_SCALE,
    currentPose.position[1] * POS_SCALE,
    currentPose.position[2] * POS_SCALE,
  ];

  const lerp = (start: number, end: number, t: number) => start + (end - start) * t;

  let boneMap: Record<string, THREE.Bone> = {};
  let restData: Record<string, { pos: THREE.Vector3; quat: THREE.Quaternion }> = {};
  let isModelLoaded = false;

  const loader = new GLTFLoader();
  const modelFile = isLeft ? '/models/generic-hand/left.glb' : '/models/generic-hand/right.glb';

  loader.load(
    modelFile,
    (gltf) => {
      const handScene = gltf.scene;

      let loadedMesh: THREE.SkinnedMesh | null = null;
      handScene.traverse((child) => {
        if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
          loadedMesh = child as THREE.SkinnedMesh;
          loadedMesh.material = skinMaterial;
          loadedMesh.castShadow = true;
          loadedMesh.receiveShadow = true;
          loadedMesh.frustumCulled = false;
        }
      });

      if (!loadedMesh) return;
      const targetMesh: THREE.SkinnedMesh = loadedMesh;

      const bones = targetMesh.skeleton.bones;
      bones.forEach((b: THREE.Bone) => {
        boneMap[b.name] = b;
        restData[b.name] = {
          pos: b.position.clone(),
          quat: b.quaternion.clone(),
        };
      });

      // Attach seamless elliptical Forearm & Dark Navy Sleeve Cuff directly to the Wrist Bone
      // In wrist bone local coordinates:
      // +Z points toward the elbow, X width matches thumb-to-pinky (~0.025r), Y matches dorsal-palmar (~0.018r).
      const wristBone = boneMap['wrist'];
      if (wristBone) {
        const armLen = 0.24;
        // Tuck top 12mm smoothly inside the wrist cuff (radiusBottom 0.0175 < wrist 0.0188) to eliminate seam edge
        const armGeo = new THREE.CylinderGeometry(0.027, 0.0175, armLen, 32);
        armGeo.scale(1.36, 1.0, 0.96);
        disposables.push(armGeo);

        const armMesh = new THREE.Mesh(armGeo, skinMaterial);
        armMesh.castShadow = true;
        armMesh.receiveShadow = true;
        armMesh.rotation.x = Math.PI / 2;
        armMesh.position.set(0, 0, 0.010 + armLen / 2);
        wristBone.add(armMesh);

        // Soft transitional wrist collar blend ring so there is no sharp ledge
        const wristJoinGeo = new THREE.CylinderGeometry(0.0192, 0.0182, 0.024, 32);
        wristJoinGeo.scale(1.36, 1.0, 0.96);
        disposables.push(wristJoinGeo);
        const wristJoinMesh = new THREE.Mesh(wristJoinGeo, skinMaterial);
        wristJoinMesh.rotation.x = Math.PI / 2;
        wristJoinMesh.position.set(0, 0, 0.018);
        wristBone.add(wristJoinMesh);

        // Dark navy sweater cuff entering from bottom corners
        const cuffLen = 0.16;
        const cuffGeo = new THREE.CylinderGeometry(0.033, 0.0275, cuffLen, 32);
        cuffGeo.scale(1.36, 1.0, 0.98);
        disposables.push(cuffGeo);

        const cuffMesh = new THREE.Mesh(cuffGeo, sleeveMaterial);
        cuffMesh.castShadow = true;
        cuffMesh.rotation.x = Math.PI / 2;
        cuffMesh.position.set(0, 0, 0.010 + armLen - 0.02 + cuffLen / 2);
        wristBone.add(cuffMesh);

        // Ribbed sleeve cuff rim
        const collarGeo = new THREE.TorusGeometry(0.028, 0.004, 12, 32);
        collarGeo.scale(1.36, 0.98, 1.0);
        disposables.push(collarGeo);
        const collarMesh = new THREE.Mesh(collarGeo, sleeveMaterial);
        collarMesh.position.set(0, 0, 0.010 + armLen - 0.02);
        wristBone.add(collarMesh);
      }

      // Orient hand: wrist at bottom, fingers upright (+Y), palms turned cleanly 3/4 toward camera
      const handCenterPivot = new THREE.Group();
      handCenterPivot.name = 'HandCenterPivot';
      // Offset handScene so the wrist bone sits cleanly at pivot origin
      if (wristBone) {
        handScene.position.set(
          -wristBone.position.x,
          -wristBone.position.y,
          -wristBone.position.z
        );
      }
      handCenterPivot.add(handScene);
      handCenterPivot.rotation.set(0, isLeft ? 1.10 : -1.10, Math.PI);
      wrist.add(handCenterPivot);

      isModelLoaded = true;

      // Apply current pose immediately once mesh finishes loading
      applyCurrentPoseToBones();
    },
    undefined,
    (err) => {
      console.warn('Could not load GLTF hand:', err);
    }
  );

  /**
   * Exact Armature-space Forward Kinematics for a finger chain.
   * Pre-multiplies Armature-space rotation Q_arm with each bone's rest quaternion,
   * and rotates joint offset vectors by the identical Q_arm so skinned vertices
   * bend smoothly with zero twisting or pinching.
   */
  function applyFingerFK(
    names: [string, string, string, string, string],
    angles: [number, number, number],
    spreadAngle: number = 0
  ) {
    const [, proxName, interName, distName, tipName] = names;
    const bProx = boneMap[proxName];
    const bInter = boneMap[interName];
    const bDist = boneMap[distName];
    const bTip = boneMap[tipName];
    if (!bProx || !bInter || !bDist || !bTip || !restData[proxName]) return;

    const [th1, th2, th3] = angles;
    const pProx = restData[proxName].pos;
    const pInter = restData[interName].pos;
    const pDist = restData[distName].pos;
    const pTip = restData[tipName].pos;

    const v1 = pInter.clone().sub(pProx);
    const v2 = pDist.clone().sub(pInter);
    const v3 = pTip.clone().sub(pDist);

    // Bone's true anatomical flexion axis (local X) and abduction axis (local Y) in Armature space
    const flexAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(restData[proxName].quat).normalize();
    const spreadAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(restData[proxName].quat).normalize();

    const qSpread = new THREE.Quaternion().setFromAxisAngle(spreadAxis, spreadAngle);
    // Palmar flexion is negative rotation around local X for both left & right WebXR hand rigs
    const q1 = qSpread.clone().multiply(new THREE.Quaternion().setFromAxisAngle(flexAxis, -th1));
    const q2 = qSpread.clone().multiply(new THREE.Quaternion().setFromAxisAngle(flexAxis, -(th1 + th2)));
    const q3 = qSpread.clone().multiply(new THREE.Quaternion().setFromAxisAngle(flexAxis, -(th1 + th2 + th3)));

    bProx.quaternion.copy(q1).multiply(restData[proxName].quat);

    const v1Rot = v1.clone().applyQuaternion(q1);
    bInter.position.copy(pProx).add(v1Rot);
    bInter.quaternion.copy(q2).multiply(restData[interName].quat);

    const v2Rot = v2.clone().applyQuaternion(q2);
    bDist.position.copy(bInter.position).add(v2Rot);
    bDist.quaternion.copy(q3).multiply(restData[distName].quat);

    const v3Rot = v3.clone().applyQuaternion(q3);
    bTip.position.copy(bDist.position).add(v3Rot);
    bTip.quaternion.copy(q3).multiply(restData[tipName].quat);
  }

  function applyThumbFK(angles: [number, number, number], opposition: number = 0) {
    const bThumbProx = boneMap['thumb-phalanx-proximal'];
    const bThumbDist = boneMap['thumb-phalanx-distal'];
    const bThumbTip = boneMap['thumb-tip'];
    if (!bThumbProx || !bThumbDist || !bThumbTip || !restData['thumb-phalanx-proximal']) return;

    const pP = restData['thumb-phalanx-proximal'].pos;
    const pD = restData['thumb-phalanx-distal'].pos;
    const pT = restData['thumb-tip'].pos;
    const vt1 = pD.clone().sub(pP);
    const vt2 = pT.clone().sub(pD);

    const flexAxis = new THREE.Vector3(1, 0, 0)
      .applyQuaternion(restData['thumb-phalanx-proximal'].quat)
      .normalize();
    const oppAxis = new THREE.Vector3(0, 1, 0)
      .applyQuaternion(restData['thumb-phalanx-proximal'].quat)
      .normalize();

    const qOpp = new THREE.Quaternion().setFromAxisAngle(
      oppAxis,
      (isLeft ? -1 : 1) * opposition * 0.35
    );
    const q1 = qOpp.clone().multiply(new THREE.Quaternion().setFromAxisAngle(flexAxis, -angles[0]));
    const q2 = qOpp
      .clone()
      .multiply(new THREE.Quaternion().setFromAxisAngle(flexAxis, -(angles[0] + angles[1])));

    bThumbProx.quaternion.copy(q1).multiply(restData['thumb-phalanx-proximal'].quat);
    bThumbDist.position.copy(pP).add(vt1.clone().applyQuaternion(q1));
    bThumbDist.quaternion.copy(q2).multiply(restData['thumb-phalanx-distal'].quat);
    bThumbTip.position.copy(bThumbDist.position).add(vt2.clone().applyQuaternion(q2));
    bThumbTip.quaternion.copy(q2).multiply(restData['thumb-tip'].quat);
  }

  const fingerList: Array<{
    key: 'index' | 'middle' | 'ring' | 'pinky';
    names: [string, string, string, string, string];
    idx: number;
  }> = [
    {
      key: 'index',
      names: [
        'index-finger-metacarpal',
        'index-finger-phalanx-proximal',
        'index-finger-phalanx-intermediate',
        'index-finger-phalanx-distal',
        'index-finger-tip',
      ],
      idx: 1,
    },
    {
      key: 'middle',
      names: [
        'middle-finger-metacarpal',
        'middle-finger-phalanx-proximal',
        'middle-finger-phalanx-intermediate',
        'middle-finger-phalanx-distal',
        'middle-finger-tip',
      ],
      idx: 2,
    },
    {
      key: 'ring',
      names: [
        'ring-finger-metacarpal',
        'ring-finger-phalanx-proximal',
        'ring-finger-phalanx-intermediate',
        'ring-finger-phalanx-distal',
        'ring-finger-tip',
      ],
      idx: 3,
    },
    {
      key: 'pinky',
      names: [
        'pinky-finger-metacarpal',
        'pinky-finger-phalanx-proximal',
        'pinky-finger-phalanx-intermediate',
        'pinky-finger-phalanx-distal',
        'pinky-finger-tip',
      ],
      idx: 4,
    },
  ];

  function applyCurrentPoseToBones() {
    root.position.set(...currentPose.position);
    armGroup.rotation.set(...currentPose.rotation);
    wrist.rotation.set(currentPose.wristFlex[0], 0, currentPose.wristFlex[1]);

    if (!isModelLoaded) return;

    fingerList.forEach(({ key, names, idx }) => {
      applyFingerFK(names, currentPose[key], currentPose.spread[idx] || 0);
    });
    applyThumbFK(currentPose.thumb, currentPose.thumbOpposition);
  }

  const setPose = (newPose: Partial<HandPoseState>, factor: number = 1.0) => {
    // 1. Uniformly scale target positions from ISL animation space into meter-scale scene coordinates
    if (newPose.position) {
      const targetX = newPose.position[0] * POS_SCALE;
      const targetY = newPose.position[1] * POS_SCALE;
      const targetZ = newPose.position[2] * POS_SCALE;

      currentPose.position[0] = lerp(currentPose.position[0], targetX, factor);
      currentPose.position[1] = lerp(currentPose.position[1], targetY, factor);
      currentPose.position[2] = lerp(currentPose.position[2], targetZ, factor);
      root.position.set(...currentPose.position);
    }

    // 2. Forearm / Overall Orientation
    if (newPose.rotation) {
      currentPose.rotation[0] = lerp(currentPose.rotation[0], newPose.rotation[0], factor);
      currentPose.rotation[1] = lerp(currentPose.rotation[1], newPose.rotation[1], factor);
      currentPose.rotation[2] = lerp(currentPose.rotation[2], newPose.rotation[2], factor);
      armGroup.rotation.set(...currentPose.rotation);
    }

    // 3. Wrist Flexion
    if (newPose.wristFlex) {
      currentPose.wristFlex[0] = lerp(currentPose.wristFlex[0], newPose.wristFlex[0], factor);
      currentPose.wristFlex[1] = lerp(currentPose.wristFlex[1], newPose.wristFlex[1], factor);
      wrist.rotation.x = currentPose.wristFlex[0];
      wrist.rotation.z = currentPose.wristFlex[1];
    }

    // 4. Finger Spread
    if (newPose.spread) {
      newPose.spread.forEach((val, idx) => {
        currentPose.spread[idx] = lerp(currentPose.spread[idx], val, factor);
      });
    }

    // 5. Four Fingers
    fingerList.forEach(({ key, names, idx }) => {
      const angles = newPose[key];
      if (angles) {
        currentPose[key][0] = lerp(currentPose[key][0], angles[0], factor);
        currentPose[key][1] = lerp(currentPose[key][1], angles[1], factor);
        currentPose[key][2] = lerp(currentPose[key][2], angles[2], factor);
      }
      if (isModelLoaded) {
        applyFingerFK(names, currentPose[key], currentPose.spread[idx] || 0);
      }
    });

    // 6. Thumb
    if (newPose.thumb) {
      currentPose.thumb[0] = lerp(currentPose.thumb[0], newPose.thumb[0], factor);
      currentPose.thumb[1] = lerp(currentPose.thumb[1], newPose.thumb[1], factor);
      currentPose.thumb[2] = lerp(currentPose.thumb[2], newPose.thumb[2], factor);
    }
    if (newPose.thumbOpposition !== undefined) {
      currentPose.thumbOpposition = lerp(currentPose.thumbOpposition, newPose.thumbOpposition, factor);
    }
    if (isModelLoaded && (newPose.thumb || newPose.thumbOpposition !== undefined)) {
      applyThumbFK(currentPose.thumb, currentPose.thumbOpposition);
    }
  };

  const getPose = (): HandPoseState => JSON.parse(JSON.stringify(currentPose));

  const resetPose = () => {
    setPose(isLeft ? DEFAULT_REST_POSE_LEFT : DEFAULT_REST_POSE_RIGHT, 1.0);
  };

  resetPose();

  const dispose = () => {
    disposables.forEach((item) => {
      try {
        item.dispose();
      } catch (err) {
        // ignore
      }
    });
  };

  return {
    root,
    forearm: armGroup,
    wrist,
    palm,
    isLeft,
    fingers,
    setPose,
    getPose,
    resetPose,
    dispose,
  };
}
