import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { livePoseRegistry, type LiveAvatarPose } from '../../lib/livePoseRegistry';
import { SEAT_KISS_DURATION_MS, useMuseumStore } from '../../hooks/useMuseumStore';
import type { CoupleRole } from '../../types/museum';

interface CoupleAvatarRigProps {
  role: CoupleRole;
  displayName: string;
  isLocalPlayer: boolean;
  visible: boolean;
  poseSource: () => LiveAvatarPose | null;
  poseReady?: boolean;
  handTarget?: THREE.Vector3 | null;
  handHoldActive: boolean;
  showLabel?: boolean;
  cloudText?: string | null;
}

function stripRootHorizontalMotion(clip: THREE.AnimationClip, tag: string): THREE.AnimationClip {
  const cloned = clip.clone();
  cloned.name = tag;
  cloned.tracks = cloned.tracks.map((track) => {
    if (track.name.endsWith('Hips.position') && track instanceof THREE.VectorKeyframeTrack) {
      const next = track.clone();
      const vals = next.values;
      if (vals.length >= 3) {
        const baseX = vals[0];
        const baseZ = vals[2];
        for (let i = 0; i < vals.length; i += 3) {
          vals[i] = baseX;
          vals[i + 2] = baseZ;
        }
      }
      return next;
    }
    return track;
  });
  return cloned;
}

function aimBoneTowardWorldPoint(
  upperBone: THREE.Object3D,
  childBone: THREE.Object3D,
  targetWorld: THREE.Vector3,
  blend: number,
  tmpA: THREE.Vector3,
  tmpB: THREE.Vector3,
  tmpDir: THREE.Vector3,
  tmpDesired: THREE.Vector3,
  tmpQ1: THREE.Quaternion,
  tmpQ2: THREE.Quaternion,
  tmpQ3: THREE.Quaternion
) {
  if (!upperBone.parent) return;
  upperBone.updateMatrixWorld(true);
  upperBone.getWorldPosition(tmpA);
  childBone.getWorldPosition(tmpB);
  tmpDir.subVectors(tmpB, tmpA);
  if (tmpDir.lengthSq() < 1e-6) return;
  tmpDir.normalize();

  tmpDesired.subVectors(targetWorld, tmpA);
  if (tmpDesired.lengthSq() < 1e-6) return;
  tmpDesired.normalize();

  tmpQ1.setFromUnitVectors(tmpDir, tmpDesired);
  upperBone.parent.getWorldQuaternion(tmpQ2);
  tmpQ2.invert();
  upperBone.getWorldQuaternion(tmpQ3);
  tmpQ1.multiply(tmpQ3);
  tmpQ2.multiply(tmpQ1);
  upperBone.quaternion.slerp(tmpQ2, blend);
}

function orientBoneBasisWorld(
  bone: THREE.Object3D,
  yWorld: THREE.Vector3,
  zHintWorld: THREE.Vector3,
  blend: number,
  xTmp: THREE.Vector3,
  yTmp: THREE.Vector3,
  zTmp: THREE.Vector3,
  mTmp: THREE.Matrix4,
  qWorldTmp: THREE.Quaternion,
  qParentInvTmp: THREE.Quaternion
) {
  if (!bone.parent) return;
  bone.parent.updateMatrixWorld(true);
  yTmp.copy(yWorld);
  if (yTmp.lengthSq() < 1e-6) return;
  yTmp.normalize();

  zTmp.copy(zHintWorld).addScaledVector(yTmp, -zHintWorld.dot(yTmp));
  if (zTmp.lengthSq() < 1e-6) return;
  zTmp.normalize();

  xTmp.crossVectors(yTmp, zTmp);
  if (xTmp.lengthSq() < 1e-6) return;
  xTmp.normalize();

  mTmp.makeBasis(xTmp, yTmp, zTmp);
  qWorldTmp.setFromRotationMatrix(mTmp);

  bone.parent.getWorldQuaternion(qParentInvTmp).invert();
  qWorldTmp.premultiply(qParentInvTmp);
  bone.quaternion.slerp(qWorldTmp, blend);
}

function solveTwoBoneElbowWorld(
  shoulderPos: THREE.Vector3,
  wristPos: THREE.Vector3,
  len1: number,
  len2: number,
  poleHintWorld: THREE.Vector3,
  elbowOut: THREE.Vector3,
  dirTmp: THREE.Vector3,
  bendTmp: THREE.Vector3
) {
  dirTmp.subVectors(wristPos, shoulderPos);
  const rawDist = dirTmp.length();
  if (rawDist < 1e-5) {
    elbowOut.copy(shoulderPos);
    return;
  }
  dirTmp.divideScalar(rawDist);

  const minReach = Math.abs(len1 - len2) + 0.02;
  const maxReach = (len1 + len2) * 0.997;
  const dist = THREE.MathUtils.clamp(rawDist, minReach, maxReach);
  if (rawDist > maxReach) {
    wristPos.copy(shoulderPos).addScaledVector(dirTmp, dist);
  }

  const cosA = THREE.MathUtils.clamp(
    (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist),
    -1,
    1
  );
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  bendTmp.copy(poleHintWorld).addScaledVector(dirTmp, -poleHintWorld.dot(dirTmp));
  if (bendTmp.lengthSq() < 1e-6) {
    bendTmp.set(0, 0, 1);
  } else {
    bendTmp.normalize();
  }

  elbowOut
    .copy(shoulderPos)
    .addScaledVector(dirTmp, len1 * cosA)
    .addScaledVector(bendTmp, len1 * sinA);
}

interface SeatPose {
  nh: number;
  ns: number;
  ns1: number;
  ns2: number;
  nn: number;
  nny: number;
  nhz: number;
  nhy: number;
  nhx: number;
  nsx: number;
  ns1x: number;
  ds1x: number;
  dh: number;
  ds: number;
  ds1: number;
  ds2: number;
  dn: number;
  dny: number;
  dhz: number;
  dhy: number;
  dhx: number;
  dsx: number;
}

// Sudut sendi hasil pencocokan langsung ke rangka 3D (n = Najemy, d = Dapa).
// h = pinggul, s/s1/s2 = tulang belakang, n = leher, h(z/y/x) = kepala (z miring, y menoleh, x mendongak/menunduk)
const SEAT_REST: SeatPose = {
  nh: -0.127,
  ns: -0.123,
  ns1: -0.093,
  ns2: -0.078,
  nn: -0.055,
  nny: 0.1,
  nhz: -0.028,
  nhy: 0.11,
  nhx: -0.037,
  nsx: 0,
  ns1x: 0,
  ds1x: 0,
  dh: 0,
  ds: -0.002,
  ds1: -0.013,
  ds2: 0,
  dn: 0,
  dny: -0.1,
  dhz: 0.001,
  dhy: -0.1,
  dhx: 0.02,
  dsx: 0,
};

// Dapa menunduk mencium kening Najemy (Najemy tenang bersandar sambil sedikit mendongak)
const SEAT_DAPA_KISS: SeatPose = {
  nh: -0.127,
  ns: -0.123,
  ns1: -0.093,
  ns2: -0.078,
  nn: -0.055,
  nny: 0.056,
  nhz: -0.18,
  nhy: 0.056,
  nhx: -0.25,
  nsx: 0,
  ns1x: 0,
  ds1x: 0,
  dh: 0,
  ds: 0.05,
  ds1: 0,
  ds2: 0,
  dn: 0.13,
  dny: -0.44,
  dhz: -0.2,
  dhy: -0.46,
  dhx: 0.06,
  dsx: 0.09,
};

// Najemy meluruskan punggung & mendekat lembut ke pipi kanan Dapa tanpa mengangkat pinggul/paha dari bangku; Dapa tetap diam tenang
const SEAT_NAJEMY_KISS: SeatPose = {
  nh: -0.18,
  ns: -0.22,
  ns1: -0.171,
  ns2: 0.046,
  nn: 0.18,
  nny: 0.65,
  nhz: 0.169,
  nhy: 0.65,
  nhx: -0.38,
  nsx: -0.029,
  ns1x: -0.08,
  ds1x: 0,
  dh: SEAT_REST.dh,
  ds: SEAT_REST.ds,
  ds1: SEAT_REST.ds1,
  ds2: SEAT_REST.ds2,
  dn: SEAT_REST.dn,
  dny: SEAT_REST.dny,
  dhz: SEAT_REST.dhz,
  dhy: SEAT_REST.dhy,
  dhx: SEAT_REST.dhx,
  dsx: SEAT_REST.dsx,
};

// Najemy menegak lembut memberi ruang & menoleh ke tangannya saat Dapa memijit
const SEAT_MASSAGE_N: SeatPose = {
  ...SEAT_REST,
  nh: 0.025,
  ns: 0.025,
  ns1: 0.015,
  ns2: 0,
  nn: 0.01,
  nny: 0.24,
  nhz: 0.02,
  nhy: 0.24,
  nhx: 0.14,
  nsx: 0.02,
};

const AXIS_Z = new THREE.Vector3(0, 0, 1);

/**
 * Avatar Manusia 3D Realistis:
 * - Memuat model GLB + animasi skeletal Idle & Walk halus.
 * - Mendukung genggaman tangan penuh (Arm -> ForeArm -> Hand -> Finger Curl) sehingga telapak saling bertaut rapat.
 * - Menampilkan awan pesan lucu di atas kepala saat salah satu melepaskan genggaman duluan.
 */
export function CoupleAvatarRig({
  role,
  displayName,
  isLocalPlayer,
  visible,
  poseSource,
  poseReady = true,
  handTarget,
  handHoldActive,
  showLabel = false,
  cloudText = null,
}: CoupleAvatarRigProps) {
  const modelUrl = role === 'dapa' ? '/models/avatars/dapa.glb?v=6' : '/models/avatars/najemy.glb?v=6';
  const idleUrl =
    role === 'dapa' ? '/models/avatars/anim-male-idle.glb' : '/models/avatars/anim-female-idle.glb';
  const walkUrl = '/models/avatars/anim-walk.glb';

  const avatarGltf = useGLTF(modelUrl);
  const idleGltf = useGLTF(idleUrl);
  const walkGltf = useGLTF(walkUrl);

  const rootGroupRef = useRef<THREE.Group | null>(null);
  const currentPosRef = useRef(new THREE.Vector3(0, 0, 2.4));
  const currentYawRef = useRef(Math.PI);
  const initializedPosRef = useRef(false);
  const activeActionRef = useRef<'idle' | 'walk'>('idle');
  const claspBlendRef = useRef(0);
  const sitBlendRef = useRef(0);
  const leanBlendRef = useRef(0);
  const massageBlendRef = useRef(0);
  const massageClockRef = useRef(0);

  const vEmbrace = useMemo(() => new THREE.Vector3(), []);
  const vMassage = useMemo(() => new THREE.Vector3(), []);
  const vFing2 = useMemo(() => new THREE.Vector3(), []);
  const vPalm2 = useMemo(() => new THREE.Vector3(), []);
  const vPole2 = useMemo(() => new THREE.Vector3(), []);

  const vA = useMemo(() => new THREE.Vector3(), []);
  const vB = useMemo(() => new THREE.Vector3(), []);
  const vC = useMemo(() => new THREE.Vector3(), []);
  const vDir = useMemo(() => new THREE.Vector3(), []);
  const vDes = useMemo(() => new THREE.Vector3(), []);
  const vElbow = useMemo(() => new THREE.Vector3(), []);
  const vWrist = useMemo(() => new THREE.Vector3(), []);
  const vPalm = useMemo(() => new THREE.Vector3(), []);
  const vFwd = useMemo(() => new THREE.Vector3(), []);
  const vRight = useMemo(() => new THREE.Vector3(), []);
  const vUp = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const vPole = useMemo(() => new THREE.Vector3(), []);
  const vFingY = useMemo(() => new THREE.Vector3(), []);
  const vPalmZ = useMemo(() => new THREE.Vector3(), []);
  const vBasisX = useMemo(() => new THREE.Vector3(), []);
  const vBasisY = useMemo(() => new THREE.Vector3(), []);
  const vBasisZ = useMemo(() => new THREE.Vector3(), []);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q1 = useMemo(() => new THREE.Quaternion(), []);
  const q2 = useMemo(() => new THREE.Quaternion(), []);
  const q3 = useMemo(() => new THREE.Quaternion(), []);

  const { clonedScene, bones } = useMemo(() => {
    const cloned = cloneSkinned(avatarGltf.scene);
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat && 'envMapIntensity' in mat) {
            (mat as THREE.MeshStandardMaterial).envMapIntensity = 0.68;
          }
        }
      }
    });

    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    box.getSize(size);
    // Kompensasi selisih postur idle (~0.8 cm) sehingga tinggi berdiri aktual Dapa 162 cm (+1 cm dari Najemy 161 cm)
    const desiredHeight = role === 'dapa' ? 1.628 : 1.61;
    const scale = desiredHeight / Math.max(0.5, size.y);
    cloned.scale.setScalar(scale);

    cloned.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(cloned);
    cloned.position.y = -b2.min.y;

    const side = role === 'dapa' ? 'Right' : 'Left';
    const outerSide = role === 'dapa' ? 'Left' : 'Right';
    const getFingerBones = (handSide: string, suffix: string) =>
      ['Index', 'Middle', 'Ring', 'Pinky']
        .map((f) => cloned.getObjectByName(`${handSide}Hand${f}${suffix}`))
        .filter((b): b is THREE.Object3D => Boolean(b));

    const proximalBones = getFingerBones(side, '1');
    const middleBones = getFingerBones(side, '2');
    const distalBones = getFingerBones(side, '3');
    const thumb1 = cloned.getObjectByName(`${side}HandThumb1`) || null;
    const thumb2 = cloned.getObjectByName(`${side}HandThumb2`) || null;
    const thumb3 = cloned.getObjectByName(`${side}HandThumb3`) || null;
    const index1 = cloned.getObjectByName(`${side}HandIndex1`) || null;
    const pinky1 = cloned.getObjectByName(`${side}HandPinky1`) || null;

    const outerProximalBones = getFingerBones(outerSide, '1');
    const outerMiddleBones = getFingerBones(outerSide, '2');
    const outerDistalBones = getFingerBones(outerSide, '3');

    const leftUpLeg = cloned.getObjectByName('LeftUpLeg') || null;
    const rightUpLeg = cloned.getObjectByName('RightUpLeg') || null;
    const leftLeg = cloned.getObjectByName('LeftLeg') || null;
    const rightLeg = cloned.getObjectByName('RightLeg') || null;
    const leftFoot = cloned.getObjectByName('LeftFoot') || null;
    const rightFoot = cloned.getObjectByName('RightFoot') || null;
    const hips = cloned.getObjectByName('Hips') || null;
    const spine = cloned.getObjectByName('Spine') || null;
    const spine1 = cloned.getObjectByName('Spine1') || null;
    const spine2 = cloned.getObjectByName('Spine2') || null;
    const neck = cloned.getObjectByName('Neck') || null;
    const head = cloned.getObjectByName('Head') || null;
    const arm = cloned.getObjectByName(`${side}Arm`) || null;
    const foreArm = cloned.getObjectByName(`${side}ForeArm`) || null;
    const hand = cloned.getObjectByName(`${side}Hand`) || null;
    const outerArm = cloned.getObjectByName(`${outerSide}Arm`) || null;
    const outerForeArm = cloned.getObjectByName(`${outerSide}ForeArm`) || null;
    const outerHand = cloned.getObjectByName(`${outerSide}Hand`) || null;

    const allFingerBones = [
      ...proximalBones,
      ...middleBones,
      ...distalBones,
      ...outerProximalBones,
      ...outerMiddleBones,
      ...outerDistalBones,
      thumb1,
      thumb2,
      thumb3,
    ].filter((b): b is THREE.Object3D => Boolean(b));

    const allResetBones = [
      ...allFingerBones,
      hips,
      leftUpLeg,
      rightUpLeg,
      leftLeg,
      rightLeg,
      leftFoot,
      rightFoot,
      spine,
      spine1,
      spine2,
      neck,
      head,
      arm,
      foreArm,
      hand,
      outerArm,
      outerForeArm,
      outerHand,
    ].filter((b): b is THREE.Object3D => Boolean(b));

    for (const rb of allResetBones) {
      rb.userData.restQuat = rb.quaternion.clone();
      rb.userData.restPos = rb.position.clone();
    }

    return {
      clonedScene: cloned,
      bones: {
        arm,
        foreArm,
        hand,
        outerArm,
        outerForeArm,
        outerHand,
        hips,
        leftUpLeg,
        rightUpLeg,
        leftLeg,
        rightLeg,
        leftFoot,
        rightFoot,
        spine,
        spine1,
        spine2,
        neck,
        head,
        proximalBones,
        middleBones,
        distalBones,
        outerProximalBones,
        outerMiddleBones,
        outerDistalBones,
        thumb1,
        thumb2,
        thumb3,
        index1,
        pinky1,
        allFingerBones,
        allResetBones,
      },
    };
  }, [avatarGltf.scene, role]);

  const animSetup = useMemo(() => {
    const mixer = new THREE.AnimationMixer(clonedScene);
    const rawIdle = idleGltf.animations[0];
    const rawWalk = walkGltf.animations[0];

    const idleClip = rawIdle ? stripRootHorizontalMotion(rawIdle, 'idle') : null;
    const walkClip = rawWalk ? stripRootHorizontalMotion(rawWalk, 'walk') : null;

    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;

    if (idleAction) {
      idleAction.enabled = true;
      idleAction.play();
    }
    return { mixer, idleAction, walkAction };
  }, [clonedScene, idleGltf.animations, walkGltf.animations]);

  useEffect(() => {
    animSetup.mixer.update(0.016);
    return () => {
      animSetup.mixer.stopAllAction();
    };
  }, [animSetup]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const pose = poseSource();
    if (!rootGroupRef.current) return;

    for (const rb of bones.allResetBones) {
      if (rb.userData.restQuat) {
        rb.quaternion.copy(rb.userData.restQuat as THREE.Quaternion);
      }
      if (rb.userData.restPos) {
        rb.position.copy(rb.userData.restPos as THREE.Vector3);
      }
    }

    if (!pose) {
      initializedPosRef.current = false;
      claspBlendRef.current = 0;
      sitBlendRef.current = 0;
      leanBlendRef.current = 0;
      massageBlendRef.current = 0;
      rootGroupRef.current.visible = false;
      animSetup.mixer.update(dt);
      return;
    }

    rootGroupRef.current.visible = visible;

    const isDapa = role === 'dapa';
    const isSitting = Boolean(pose.sittingBenchId);
    const partnerPose = isLocalPlayer
      ? livePoseRegistry.lockedRemote || livePoseRegistry.remote
      : livePoseRegistry.local;
    const isSittingTogether =
      isSitting &&
      Boolean(partnerPose?.sittingBenchId && partnerPose.sittingBenchId === pose.sittingBenchId);

    sitBlendRef.current = THREE.MathUtils.lerp(
      sitBlendRef.current,
      isSitting ? 1 : 0,
      1 - Math.exp(-12 * dt)
    );
    leanBlendRef.current = THREE.MathUtils.lerp(
      leanBlendRef.current,
      isSittingTogether ? 1 : 0,
      1 - Math.exp(-9 * dt)
    );
    const sitYDrop = THREE.MathUtils.lerp(0, isDapa ? -0.342 : -0.378, sitBlendRef.current);

    const seatAction = useMuseumStore.getState().seatAction;
    let kissEnv = 0;
    let kissSet = SEAT_DAPA_KISS;
    let najemyCheekKissEnv = 0;
    if (isSittingTogether && seatAction?.kind === 'kiss') {
      const kt = (Date.now() - seatAction.startedAt) / SEAT_KISS_DURATION_MS;
      if (kt >= 0 && kt < 1) {
        kissEnv = Math.min(
          THREE.MathUtils.smoothstep(kt, 0, 0.3),
          1 - THREE.MathUtils.smoothstep(kt, 0.72, 1)
        );
        kissSet = seatAction.by === 'dapa' ? SEAT_DAPA_KISS : SEAT_NAJEMY_KISS;
        if (seatAction.by === 'najemy') {
          najemyCheekKissEnv = kissEnv;
        }
      }
    }

    const massageTarget = isSittingTogether && seatAction?.kind === 'massage' ? 1 : 0;
    massageBlendRef.current = THREE.MathUtils.lerp(
      massageBlendRef.current,
      massageTarget,
      1 - Math.exp(-7 * dt)
    );
    const mb = massageBlendRef.current;
    massageClockRef.current += dt * (0.4 + 0.6 * mb);

    const targetModelYaw = pose.yaw + Math.PI;
    if (!initializedPosRef.current) {
      currentPosRef.current.set(pose.x, 0, pose.z);
      currentYawRef.current = targetModelYaw;
      initializedPosRef.current = true;
    } else if (isLocalPlayer || isSitting || (handHoldActive && livePoseRegistry.handLocked)) {
      currentPosRef.current.set(pose.x, 0, pose.z);
      currentYawRef.current = targetModelYaw;
    } else {
      const lerpAlpha = 1 - Math.exp(-15 * dt);
      currentPosRef.current.x = THREE.MathUtils.lerp(currentPosRef.current.x, pose.x, lerpAlpha);
      currentPosRef.current.z = THREE.MathUtils.lerp(currentPosRef.current.z, pose.z, lerpAlpha);

      let diff = targetModelYaw - currentYawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      currentYawRef.current += diff * lerpAlpha;
    }

    const nkFactor = !isDapa ? najemyCheekKissEnv * leanBlendRef.current : 0;

    rootGroupRef.current.position.set(currentPosRef.current.x, sitYDrop, currentPosRef.current.z);
    rootGroupRef.current.rotation.y = currentYawRef.current;
    rootGroupRef.current.updateMatrixWorld(true);

    // Simpan posisi render aktual untuk perhitungan titik genggam tangan 0-lag
    const renderedYaw = currentYawRef.current - Math.PI;
    if (isLocalPlayer) {
      livePoseRegistry.renderedLocal = {
        x: currentPosRef.current.x,
        z: currentPosRef.current.z,
        yaw: renderedYaw,
      };
    } else {
      livePoseRegistry.renderedRemote = {
        x: currentPosRef.current.x,
        z: currentPosRef.current.z,
        yaw: renderedYaw,
      };
    }

    const nextAnim = pose.isMoving ? 'walk' : 'idle';
    if (nextAnim !== activeActionRef.current) {
      const prev =
        activeActionRef.current === 'walk' ? animSetup.walkAction : animSetup.idleAction;
      const next = nextAnim === 'walk' ? animSetup.walkAction : animSetup.idleAction;
      if (next) {
        next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
        if (prev) {
          prev.crossFadeTo(next, 0.22, true);
        }
      }
      activeActionRef.current = nextAnim;
    }

    if (animSetup.walkAction && nextAnim === 'walk') {
      const speedScale = THREE.MathUtils.clamp((pose.walkingSpeed || 3.5) / 3.5, 0.75, 1.45);
      animSetup.walkAction.setEffectiveTimeScale(speedScale);
    }

    animSetup.mixer.update(dt);

    // Pose Duduk Berdua & Bersandar Hangat (Lengan Dapa merangkul bahu Najemy, tatapan & kaki natural)
    const s = sitBlendRef.current;
    if (s > 0.005) {
      claspBlendRef.current = 0;
      const l = leanBlendRef.current;

      // Reset kaki penuh (1.0) ke bind pose simetris agar paha/lutut tenang & tidak bergoyang oleh idle berdiri,
      // sedangkan tubuh atas tetap menyisakan napas halus (0.95)
      const legSymBones = [
        bones.leftUpLeg,
        bones.rightUpLeg,
        bones.leftLeg,
        bones.rightLeg,
        bones.leftFoot,
        bones.rightFoot,
      ];
      for (const lb of legSymBones) {
        if (lb && lb.userData.restQuat) {
          lb.quaternion.slerp(lb.userData.restQuat as THREE.Quaternion, s);
        }
      }
      const torsoSymBones = [
        bones.spine,
        bones.spine1,
        bones.spine2,
        bones.neck,
        bones.head,
      ];
      for (const tb of torsoSymBones) {
        if (tb && tb.userData.restQuat) {
          tb.quaternion.slerp(tb.userData.restQuat as THREE.Quaternion, s * 0.95);
        }
      }
      if (bones.hips && bones.hips.userData.restQuat) {
        bones.hips.quaternion.slerp(bones.hips.userData.restQuat as THREE.Quaternion, s);
      }

      // Pose sandaran, pijat (Najemy menegak lembut memberi ruang) & ciuman (Dapa diam saat pipinya dicium Najemy)
      const pref = isDapa ? 'd' : 'n';
      const uMsg = THREE.MathUtils.smoothstep(Math.min(1, mb * 1.6), 0, 1);
      const sp = (suffix: string) => {
        const key = (pref + suffix) as keyof SeatPose;
        const base =
          !isDapa
            ? SEAT_REST[key] + (SEAT_MASSAGE_N[key] - SEAT_REST[key]) * uMsg * (1 - kissEnv)
            : SEAT_REST[key];
        return (base + (kissSet[key] - base) * kissEnv) * l;
      };

      // Kaki tetap menapak solid di bangku & lantai (tidak naik saat cium pipi)
      const thighFlex = isDapa ? 1.46 : 1.56;
      const kneeFlex = isDapa ? -1.44 : -1.52;
      const legSplay = isDapa ? 0.06 : -0.028;
      const hipTilt = sp('h');
      if (bones.hips) bones.hips.rotateZ(hipTilt);
      if (bones.leftUpLeg) {
        bones.leftUpLeg.rotateX(thighFlex * s);
        bones.leftUpLeg.rotateZ(legSplay * s);
        bones.leftUpLeg.quaternion.premultiply(q1.setFromAxisAngle(AXIS_Z, -hipTilt));
      }
      if (bones.rightUpLeg) {
        bones.rightUpLeg.rotateX(thighFlex * s);
        bones.rightUpLeg.rotateZ(-legSplay * s);
        bones.rightUpLeg.quaternion.premultiply(q1.setFromAxisAngle(AXIS_Z, -hipTilt));
      }
      if (bones.leftLeg) {
        bones.leftLeg.rotateX(kneeFlex * s);
        if (!isDapa) bones.leftLeg.rotateZ(0.03 * s);
      }
      if (bones.rightLeg) {
        bones.rightLeg.rotateX(kneeFlex * s);
        if (!isDapa) bones.rightLeg.rotateZ(0.03 * s);
      }

      // Punggung bersandar & tegap natural: hanya tubuh atas Najemy yang menegak meraih pipi Dapa (pinggul tetap di bangku)
      if (nkFactor > 0.002) {
        const stretchY = 0.015 * nkFactor;
        for (const sb of [bones.spine, bones.spine1, bones.spine2, bones.neck]) {
          if (sb) sb.position.y += stretchY;
        }
      }
      if (bones.spine) {
        bones.spine.rotateX(-0.05 * s + sp('sx'));
        bones.spine.rotateZ(sp('s'));
      }
      if (bones.spine1) {
        bones.spine1.rotateX(-0.04 * s + sp('s1x'));
        bones.spine1.rotateZ(sp('s1'));
      }
      if (bones.spine2) bones.spine2.rotateZ(sp('s2'));
      if (bones.neck) {
        bones.neck.rotateZ(sp('n'));
        bones.neck.rotateY(sp('ny'));
      }
      if (bones.head) {
        const massageLookDown = isDapa ? 0.14 * mb * (1 - kissEnv) : 0;
        const massageTurn = isDapa ? -0.14 * mb * (1 - kissEnv) : 0;
        bones.head.rotateZ(sp('hz'));
        bones.head.rotateY(sp('hy') + massageTurn);
        bones.head.rotateX(sp('hx') + massageLookDown);
      }

      rootGroupRef.current.updateMatrixWorld(true);

      vFwd.set(-Math.sin(renderedYaw), 0, -Math.cos(renderedYaw));
      vRight.set(Math.cos(renderedYaw), 0, -Math.sin(renderedYaw));
      const outerSign = isDapa ? -1 : 1;
      const thighClearanceY = isDapa ? 0.148 : 0.118;

      // Tangan luar dikunci mengikuti posisi live tulang paha (UpLeg -> Leg) setiap frame
      // sehingga saat karakter bernapas/bergoyang, tangan ikut bergerak 1:1 bersama paha (tidak pernah hilang-timbul)
      const outerUpLeg = isDapa ? bones.leftUpLeg : bones.rightUpLeg;
      const outerLeg = isDapa ? bones.leftLeg : bones.rightLeg;
      if (bones.outerArm && bones.outerForeArm && bones.outerHand && outerUpLeg && outerLeg) {
        outerUpLeg.getWorldPosition(vDir);
        outerLeg.getWorldPosition(vDes);
        vWrist
          .lerpVectors(vDir, vDes, isDapa ? 0.54 : 0.48)
          .addScaledVector(vUp, thighClearanceY)
          .addScaledVector(vRight, outerSign * (isDapa ? 0.014 : 0.008));

        bones.outerArm.getWorldPosition(vA);
        bones.outerForeArm.getWorldPosition(vB);
        bones.outerHand.getWorldPosition(vC);
        const oLen1 = Math.max(0.18, vA.distanceTo(vB));
        const oLen2 = Math.max(0.18, vB.distanceTo(vC));

        vPole
          .copy(vRight)
          .multiplyScalar(outerSign * 0.55)
          .addScaledVector(vFwd, -0.8)
          .addScaledVector(vUp, -0.24)
          .normalize();
        solveTwoBoneElbowWorld(vA, vWrist, oLen1, oLen2, vPole, vElbow, vDir, vDes);

        aimBoneTowardWorldPoint(
          bones.outerArm,
          bones.outerForeArm,
          vElbow,
          0.96 * s,
          vA,
          vB,
          vDir,
          vDes,
          q1,
          q2,
          q3
        );
        bones.outerArm.updateMatrixWorld(true);
        aimBoneTowardWorldPoint(
          bones.outerForeArm,
          bones.outerHand,
          vWrist,
          0.97 * s,
          vA,
          vB,
          vDir,
          vDes,
          q1,
          q2,
          q3
        );
        bones.outerForeArm.updateMatrixWorld(true);

        vFingY
          .copy(vFwd)
          .multiplyScalar(0.92)
          .addScaledVector(vRight, -outerSign * 0.24)
          .addScaledVector(vUp, isDapa ? -0.1 : -0.05)
          .normalize();
        vPalmZ.copy(vUp).multiplyScalar(-1).addScaledVector(vFingY, vUp.dot(vFingY)).normalize();
        orientBoneBasisWorld(
          bones.outerHand,
          vFingY,
          vPalmZ,
          0.92 * s,
          vBasisX,
          vBasisY,
          vBasisZ,
          m4,
          q1,
          q2
        );
        for (const b of bones.outerProximalBones) b.rotateX(0.12 * s);
        for (const b of bones.outerMiddleBones) b.rotateX(0.18 * s);
        for (const b of bones.outerDistalBones) b.rotateX(0.12 * s);
      }

      // Tangan dalam:
      // - Dapa merangkul bahu luar Najemy dari belakang saat duduk berdua
      // - Najemy (dan saat duduk sendiri) meletakkan tangan dalam rapi di atas pahanya sendiri (terkunci 1:1 ke tulang paha)
      const innerUpLeg = isDapa ? bones.rightUpLeg : bones.leftUpLeg;
      const innerLeg = isDapa ? bones.rightLeg : bones.leftLeg;
      if (bones.arm && bones.foreArm && bones.hand) {
        bones.arm.getWorldPosition(vA);
        bones.foreArm.getWorldPosition(vB);
        bones.hand.getWorldPosition(vC);
        const iLen1 = Math.max(0.18, vA.distanceTo(vB));
        const iLen2 = Math.max(0.18, vB.distanceTo(vC));

        if (isDapa && isSittingTogether && partnerPose) {
          // Lintasan 2 tahap (belakang punggung -> celah tengah -> depan tangan Najemy) agar tidak pernah menembus tubuh Najemy
          const refsFresh = Date.now() - livePoseRegistry.najemySeatRefsAt < 300;
          if (refsFresh) {
            vEmbrace
              .lerpVectors(
                livePoseRegistry.najemyRightShoulder,
                livePoseRegistry.najemyRightElbow,
                0.24
              )
              .addScaledVector(vRight, 0.084)
              .addScaledVector(vUp, 0.004)
              .addScaledVector(vFwd, -0.052);
            vMassage.copy(livePoseRegistry.najemyHand);
          } else {
            vEmbrace
              .set(partnerPose.x, 0.895, partnerPose.z)
              .addScaledVector(vRight, 0.11)
              .addScaledVector(vFwd, -0.08);
            vMassage
              .set(partnerPose.x, 0.728, partnerPose.z)
              .addScaledVector(vRight, -0.12)
              .addScaledVector(vFwd, 0.19);
          }
          // Telapak Dapa sedikit di atas punggung tangan Najemy yang terulur, mengusap lembut tanpa menembus jari atau celana
          const rubPhase = massageClockRef.current * 6.8;
          vMassage
            .addScaledVector(vUp, 0.032 + Math.sin(rubPhase * 0.5) * 0.0025)
            .addScaledVector(vRight, -0.042 + Math.cos(rubPhase) * 0.006)
            .addScaledVector(vFwd, 0.002 + Math.sin(rubPhase) * 0.01);

          // Titik antara di belakang celah antara Dapa dan Najemy (0..0.5 tarik di belakang, 0.5..1 maju ke depan pangkuan)
          vPalm
            .copy(vA)
            .addScaledVector(vRight, 0.047)
            .addScaledVector(vUp, -0.15)
            .addScaledVector(vFwd, -0.135);
          if (mb < 0.5) {
            vWrist.lerpVectors(vEmbrace, vPalm, THREE.MathUtils.smoothstep(mb * 2, 0, 1));
          } else {
            vWrist.lerpVectors(vPalm, vMassage, THREE.MathUtils.smoothstep((mb - 0.5) * 2, 0, 1));
          }

          vPole
            .copy(vFwd)
            .multiplyScalar(-0.94)
            .addScaledVector(vUp, -0.18)
            .addScaledVector(vRight, -0.15);
          vPole2
            .copy(vFwd)
            .multiplyScalar(-0.42)
            .addScaledVector(vUp, -0.85)
            .addScaledVector(vRight, 0.1);
          vPole.lerp(vPole2, mb).normalize();
          solveTwoBoneElbowWorld(vA, vWrist, iLen1, iLen2, vPole, vElbow, vDir, vDes);

          aimBoneTowardWorldPoint(
            bones.arm,
            bones.foreArm,
            vElbow,
            0.96 * l,
            vA,
            vB,
            vDir,
            vDes,
            q1,
            q2,
            q3
          );
          bones.arm.updateMatrixWorld(true);
          aimBoneTowardWorldPoint(
            bones.foreArm,
            bones.hand,
            vWrist,
            0.97 * l,
            vA,
            vB,
            vDir,
            vDes,
            q1,
            q2,
            q3
          );
          bones.foreArm.updateMatrixWorld(true);

          // Orientasi tangan: melingkari permukaan luar lengan atas Najemy <-> telapak rata lembut di atas tangan Najemy
          vFingY
            .copy(vFwd)
            .multiplyScalar(0.8)
            .addScaledVector(vRight, -0.18)
            .addScaledVector(vUp, -0.56)
            .normalize();
          vPalmZ
            .copy(vRight)
            .multiplyScalar(-0.88)
            .addScaledVector(vUp, -0.45)
            .addScaledVector(vFwd, 0.15);
          vPalmZ.addScaledVector(vFingY, -vPalmZ.dot(vFingY)).normalize();

          vFing2
            .copy(vFwd)
            .multiplyScalar(0.78)
            .addScaledVector(vRight, 0.58)
            .addScaledVector(vUp, -0.05)
            .normalize();
          vPalm2.copy(vUp).multiplyScalar(-1);
          vPalm2.addScaledVector(vFing2, -vPalm2.dot(vFing2)).normalize();

          vFingY.lerp(vFing2, mb).normalize();
          vPalmZ.lerp(vPalm2, mb);
          vPalmZ.addScaledVector(vFingY, -vPalmZ.dot(vFingY)).normalize();
          orientBoneBasisWorld(
            bones.hand,
            vFingY,
            vPalmZ,
            0.92 * l,
            vBasisX,
            vBasisY,
            vBasisZ,
            m4,
            q1,
            q2
          );
          const squeeze = Math.sin(rubPhase * 0.5) * 0.025 * mb;
          const proxCurl = (0.24 * (1 - mb) + (0.08 + squeeze) * mb) * l;
          const midCurl = (0.32 * (1 - mb) + (0.1 + squeeze) * mb) * l;
          const distCurl = (0.24 * (1 - mb) + 0.07 * mb) * l;
          for (const b of bones.proximalBones) b.rotateX(proxCurl);
          for (const b of bones.middleBones) b.rotateX(midCurl);
          for (const b of bones.distalBones) b.rotateX(distCurl);
          if (bones.thumb1) bones.thumb1.rotateZ(Math.sin(rubPhase) * 0.08 * mb);
        } else if (innerUpLeg && innerLeg) {
          innerUpLeg.getWorldPosition(vDir);
          innerLeg.getWorldPosition(vDes);
          vPalm
            .lerpVectors(vDir, vDes, isDapa ? 0.54 : 0.48)
            .addScaledVector(vUp, thighClearanceY)
            .addScaledVector(vRight, -outerSign * (isDapa ? 0.014 : 0.008));

          if (!isDapa && isSittingTogether && mb > 0.005) {
            // Najemy mengulurkan tangan kirinya dengan rileks di atas pangkuan agar nyaman dipijit Dapa tanpa menembus celana
            vMassage
              .lerpVectors(vDir, vDes, 0.52)
              .addScaledVector(vUp, 0.185)
              .addScaledVector(vRight, -0.045);
            vWrist.lerpVectors(vPalm, vMassage, mb);
          } else {
            vWrist.copy(vPalm);
          }

          vPole
            .copy(vRight)
            .multiplyScalar(-outerSign * 0.24)
            .addScaledVector(vFwd, -0.88)
            .addScaledVector(vUp, -0.28)
            .normalize();
          solveTwoBoneElbowWorld(vA, vWrist, iLen1, iLen2, vPole, vElbow, vDir, vDes);

          aimBoneTowardWorldPoint(
            bones.arm,
            bones.foreArm,
            vElbow,
            0.96 * s,
            vA,
            vB,
            vDir,
            vDes,
            q1,
            q2,
            q3
          );
          bones.arm.updateMatrixWorld(true);
          aimBoneTowardWorldPoint(
            bones.foreArm,
            bones.hand,
            vWrist,
            0.97 * s,
            vA,
            vB,
            vDir,
            vDes,
            q1,
            q2,
            q3
          );
          bones.foreArm.updateMatrixWorld(true);

          const handTiltOut = !isDapa && isSittingTogether ? outerSign * (0.24 - 0.58 * mb) : outerSign * 0.24;
          vFingY
            .copy(vFwd)
            .multiplyScalar(0.93)
            .addScaledVector(vRight, handTiltOut)
            .addScaledVector(vUp, -0.05)
            .normalize();
          vPalmZ.copy(vUp).multiplyScalar(-1).addScaledVector(vFingY, vUp.dot(vFingY)).normalize();
          orientBoneBasisWorld(
            bones.hand,
            vFingY,
            vPalmZ,
            0.92 * s,
            vBasisX,
            vBasisY,
            vBasisZ,
            m4,
            q1,
            q2
          );
          const fBlend = !isDapa && isSittingTogether ? 1 - 0.3 * mb : 1;
          for (const b of bones.proximalBones) b.rotateX(0.12 * s * fBlend);
          for (const b of bones.middleBones) b.rotateX(0.18 * s * fBlend);
          for (const b of bones.distalBones) b.rotateX(0.12 * s * fBlend);
        }
      }

      // Simpan titik tubuh Najemy agar Dapa bisa merangkul bahunya & memijit tangannya tepat di posisi aslinya
      if (!isDapa && bones.hand && bones.outerArm && bones.outerForeArm) {
        rootGroupRef.current.updateMatrixWorld(true);
        bones.hand.getWorldPosition(livePoseRegistry.najemyHand);
        bones.outerArm.getWorldPosition(livePoseRegistry.najemyRightShoulder);
        bones.outerForeArm.getWorldPosition(livePoseRegistry.najemyRightElbow);
        livePoseRegistry.najemySeatRefsAt = Date.now();
      }
      return;
    }

    // Genggam Tangan Penuh: 2-Bone Arm IK + Orientasi Telapak Berhadapan + Tekukan Jari & Ibu Jari Realistis
    if (!handHoldActive || !livePoseRegistry.handMeetActive || !handTarget) {
      claspBlendRef.current = 0;
      return;
    }

    if (bones.arm && bones.foreArm && bones.hand) {
      claspBlendRef.current = THREE.MathUtils.lerp(
        claspBlendRef.current,
        1,
        1 - Math.exp(-16 * dt)
      );
      const blend = claspBlendRef.current;

      const isDapa = role === 'dapa';
      const sideSign = isDapa ? -1 : 1;
      const meetYaw = livePoseRegistry.handMeetYaw;
      vFwd.set(-Math.sin(meetYaw), 0, -Math.cos(meetYaw));
      vRight.set(Math.cos(meetYaw), 0, -Math.sin(meetYaw));

      // Ukur posisi bahu & panjang lengan riil dari pose animasi saat ini
      bones.arm.getWorldPosition(vA);
      bones.foreArm.getWorldPosition(vB);
      bones.hand.getWorldPosition(vC);
      const len1 = Math.max(0.18, vA.distanceTo(vB));
      const len2 = Math.max(0.18, vB.distanceTo(vC));

      if (livePoseRegistry.handHoldStyle === 'arm') {
        // MODE 2x H: Najemy mengait & menggenggam lengan kanan Dapa (arm-in-arm) tepat di manset siku
        if (isDapa) {
          // Dapa menawarkan lengan kanan tenang & rileks sedikit terbuka dari rusuk agar lengan Najemy masuk rapi
          vElbow
            .copy(vA)
            .addScaledVector(vRight, 0.08)
            .addScaledVector(vUp, -0.238)
            .addScaledVector(vFwd, -0.012);
          vWrist
            .copy(vElbow)
            .addScaledVector(vRight, -0.015)
            .addScaledVector(vUp, -0.216)
            .addScaledVector(vFwd, 0.035);

          aimBoneTowardWorldPoint(
            bones.arm,
            bones.foreArm,
            vElbow,
            0.96 * blend,
            vA,
            vB,
            vDir,
            vDes,
            q1,
            q2,
            q3
          );
          bones.arm.updateMatrixWorld(true);

          aimBoneTowardWorldPoint(
            bones.foreArm,
            bones.hand,
            vWrist,
            0.96 * blend,
            vA,
            vB,
            vDir,
            vDes,
            q1,
            q2,
            q3
          );
          bones.foreArm.updateMatrixWorld(true);
        } else {
          // Najemy menyelipkan lengan kiri dari belakang siku Dapa lalu memeluk manset depan lengan Dapa
          const cuff = livePoseRegistry.dapaArmCuffPoint;
          vWrist
            .copy(cuff)
            .addScaledVector(vRight, -0.048)
            .addScaledVector(vUp, -0.01)
            .addScaledVector(vFwd, 0.068);

          vPole
            .copy(vRight)
            .multiplyScalar(-0.4)
            .addScaledVector(vUp, -0.8)
            .addScaledVector(vFwd, -0.8)
            .normalize();

          solveTwoBoneElbowWorld(vA, vWrist, len1, len2, vPole, vElbow, vDir, vDes);

          aimBoneTowardWorldPoint(
            bones.arm,
            bones.foreArm,
            vElbow,
            0.98 * blend,
            vA,
            vB,
            vDir,
            vDes,
            q1,
            q2,
            q3
          );
          bones.arm.updateMatrixWorld(true);

          aimBoneTowardWorldPoint(
            bones.foreArm,
            bones.hand,
            vWrist,
            0.99 * blend,
            vA,
            vB,
            vDir,
            vDes,
            q1,
            q2,
            q3
          );
          bones.foreArm.updateMatrixWorld(true);

          // Punggung tangan Najemy menghadap depan, telapak menempel pas di permukaan depan manset lengan Dapa,
          // keempat jari melingkar ke sisi kanan lengan, dan ibu jari menunjuk ke atas sepanjang lengan baju Dapa
          vFingY
            .copy(vRight)
            .multiplyScalar(0.97)
            .addScaledVector(vUp, 0.08)
            .addScaledVector(vFwd, 0.22)
            .normalize();
          vPalmZ
            .copy(vRight)
            .multiplyScalar(-0.22)
            .addScaledVector(vUp, -0.05)
            .addScaledVector(vFwd, -0.97);
          vPalmZ.addScaledVector(vFingY, -vPalmZ.dot(vFingY)).normalize();

          orientBoneBasisWorld(
            bones.hand,
            vFingY,
            vPalmZ,
            0.97 * blend,
            vBasisX,
            vBasisY,
            vBasisZ,
            m4,
            q1,
            q2
          );

          if (bones.index1) bones.index1.rotateZ(-0.035 * blend);
          if (bones.pinky1) bones.pinky1.rotateZ(0.035 * blend);

          for (const b of bones.proximalBones) b.rotateX(0.35 * blend);
          for (const b of bones.middleBones) b.rotateX(0.45 * blend);
          for (const b of bones.distalBones) b.rotateX(0.33 * blend);

          if (bones.thumb1) {
            bones.thumb1.rotateZ(0.1 * blend);
            bones.thumb1.rotateX(-0.22 * blend);
          }
          if (bones.thumb2) bones.thumb2.rotateX(0.05 * blend);
          if (bones.thumb3) bones.thumb3.rotateX(0.05 * blend);
        }
        return;
      }

      // Garis lengan lurus natural dari bahu langsung ke titik genggaman (tanpa siku/pergelangan membengkok)
      vPalm.copy(handTarget).addScaledVector(vUp, isDapa ? 0 : -0.008);
      vFingY.subVectors(vPalm, vA).normalize();

      // Telapak tangan saling berhadapan rapat
      if (isDapa) {
        vPalmZ
          .copy(vFwd)
          .multiplyScalar(-0.99)
          .addScaledVector(vUp, -0.06)
          .addScaledVector(vRight, 0.04);
      } else {
        vPalmZ
          .copy(vFwd)
          .multiplyScalar(0.99)
          .addScaledVector(vUp, 0.06)
          .addScaledVector(vRight, -0.04);
      }
      vPalmZ.addScaledVector(vFingY, -vPalmZ.dot(vFingY)).normalize();

      // Jarak telapak mengikuti ketebalan mesh riil (~3.1 cm Dapa + ~2.2 cm Najemy) agar kulit menempel rapat tanpa tembus
      vPalm
        .addScaledVector(vPalmZ, isDapa ? -0.029 : -0.027)
        .addScaledVector(vRight, 0.02 * sideSign);

      // Pergelangan tangan segaris lurus dengan lengan atas-bawah
      vWrist.copy(vPalm).addScaledVector(vFingY, -(isDapa ? 0.046 : 0.044));

      // Pole murni ke belakang agar siku tidak pernah melengkung ke samping
      vPole.copy(vFwd).multiplyScalar(-1);

      solveTwoBoneElbowWorld(vA, vWrist, len1, len2, vPole, vElbow, vDir, vDes);

      aimBoneTowardWorldPoint(
        bones.arm,
        bones.foreArm,
        vElbow,
        0.98 * blend,
        vA,
        vB,
        vDir,
        vDes,
        q1,
        q2,
        q3
      );
      bones.arm.updateMatrixWorld(true);

      // Arahkan lengan bawah tanpa memelintir manset siku jaket
      aimBoneTowardWorldPoint(
        bones.foreArm,
        bones.hand,
        vWrist,
        0.99 * blend,
        vA,
        vB,
        vDir,
        vDes,
        q1,
        q2,
        q3
      );
      bones.foreArm.updateMatrixWorld(true);

      bones.foreArm.getWorldPosition(vB);
      bones.hand.getWorldPosition(vC);
      vDir.subVectors(vC, vB);
      if (vDir.lengthSq() > 1e-6) {
        vFingY.copy(vDir).normalize();
        vPalmZ.addScaledVector(vFingY, -vPalmZ.dot(vFingY)).normalize();
      }

      // Putar orientasi telapak tangan lurus segaris dengan lengan bawah
      orientBoneBasisWorld(
        bones.hand,
        vFingY,
        vPalmZ,
        0.97 * blend,
        vBasisX,
        vBasisY,
        vBasisZ,
        m4,
        q1,
        q2
      );

      // Rapikan jari ke dalam (adduksi ringan) dan tekuk melingkar pas di luar punggung tangan pasangan
      const adduct = (isDapa ? 0.04 : -0.04) * blend;
      if (bones.index1) bones.index1.rotateZ(adduct);
      if (bones.pinky1) bones.pinky1.rotateZ(-adduct);

      const proxAngle = (isDapa ? 0.24 : 0.18) * blend;
      const midAngle = (isDapa ? 0.62 : 0.5) * blend;
      const distAngle = (isDapa ? 0.52 : 0.44) * blend;

      for (const b of bones.proximalBones) b.rotateX(proxAngle);
      for (const b of bones.middleBones) b.rotateX(midAngle);
      for (const b of bones.distalBones) b.rotateX(distAngle);

      const tSign = isDapa ? 1 : -1;
      if (isDapa) {
        if (bones.thumb1) {
          bones.thumb1.rotateZ(0.28 * tSign * blend);
          bones.thumb1.rotateX(0.12 * blend);
        }
        if (bones.thumb2) {
          bones.thumb2.rotateZ(0.14 * tSign * blend);
          bones.thumb2.rotateX(0.2 * blend);
        }
        if (bones.thumb3) {
          bones.thumb3.rotateZ(0.05 * tSign * blend);
          bones.thumb3.rotateX(0.14 * blend);
        }
      } else {
        // Ibu jari Najemy beristirahat lembut di tepi atas-luar genggaman agar tidak menembus buku jari Dapa
        if (bones.thumb1) {
          bones.thumb1.rotateZ(-0.04 * tSign * blend);
          bones.thumb1.rotateX(-0.08 * blend);
        }
        if (bones.thumb2) {
          bones.thumb2.rotateX(0.02 * blend);
        }
        if (bones.thumb3) {
          bones.thumb3.rotateX(0.04 * blend);
        }
      }
    }
  });

  const isShown = visible && poseReady;

  return (
    <group ref={rootGroupRef} visible={isShown}>
      <primitive object={clonedScene} />

      {/* Awan Pesan Lucu di Atas Kepala Avatar Saat Genggaman Dilepas Duluan */}
      {cloudText && isShown && (
        <Html position={[0, 1.98, 0]} center>
          <div className="pointer-events-none select-none flex flex-col items-center animate-bounce">
            <div className="relative max-w-[230px] rounded-[28px] border border-[#e3d6c3] bg-[#fffdf9] px-4 py-2.5 text-center text-xs font-medium leading-snug text-[#3b2d22] shadow-xl">
              {/* Tonjolan awan lembut di tepi atas */}
              <span className="absolute -top-2 left-6 size-4 rounded-full bg-[#fffdf9] border-t border-l border-[#e3d6c3]" />
              <span className="absolute -top-2.5 left-12 size-5 rounded-full bg-[#fffdf9] border-t border-[#e3d6c3]" />
              <span className="absolute -top-1.5 right-7 size-4 rounded-full bg-[#fffdf9] border-t border-r border-[#e3d6c3]" />
              <span className="relative z-10">{cloudText}</span>
            </div>
            {/* Ekor bulat kecil ala awan pikiran */}
            <span className="mt-1 size-2.5 rounded-full border border-[#e3d6c3] bg-[#fffdf9] shadow-xs" />
            <span className="mt-0.5 size-1.5 rounded-full border border-[#e3d6c3] bg-[#fffdf9] shadow-xs" />
          </div>
        </Html>
      )}

      {/* Nama tipis elegan di atas kepala pasangan */}
      {showLabel && isShown && (
        <Html position={[0, 1.73, 0]} center>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-[#e3d6c3]/60 bg-[#3b2d22]/85 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#faf6ef] shadow-md backdrop-blur-sm">
            {displayName}
          </div>
        </Html>
      )}
    </group>
  );
}

useGLTF.preload('/models/avatars/dapa.glb?v=6');
useGLTF.preload('/models/avatars/najemy.glb?v=6');
useGLTF.preload('/models/avatars/anim-male-idle.glb');
useGLTF.preload('/models/avatars/anim-female-idle.glb');
useGLTF.preload('/models/avatars/anim-walk.glb');
