import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { LiveAvatarPose } from '../../lib/livePoseRegistry';
import type { CoupleRole } from '../../types/museum';

interface CoupleAvatarRigProps {
  role: CoupleRole;
  displayName: string;
  isLocalPlayer: boolean;
  visible: boolean;
  poseSource: () => LiveAvatarPose | null;
  handTarget?: THREE.Vector3 | null;
  handHoldActive: boolean;
  showLabel?: boolean;
}

/**
 * Mengunci translasi horizontal (X/Z) pada Hips agar klip Walk berjalan akurat di tempat
 * mengikuti posisi fisika PlayerRig tanpa menggeser model keluar dari kolidernya.
 */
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

/**
 * Memutar tulang 3D secara analitis dalam ruang parent agar sendi anak menunjuk ke titik dunia `targetWorld`.
 */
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

/**
 * Avatar Manusia 3D Realistis (Proporsi Manusia Nyata Non-Kartun):
 * - Memuat model GLB + animasi skeletal Idle & Walk halus.
 * - Mendukung alignment lengan otomatis saat fitur "Genggam Tangan" aktif.
 */
export function CoupleAvatarRig({
  role,
  displayName,
  isLocalPlayer,
  visible,
  poseSource,
  handTarget,
  handHoldActive,
  showLabel = false,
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

  // Vector sementara bebas-alokasi untuk 60fps loop
  const vA = useMemo(() => new THREE.Vector3(), []);
  const vB = useMemo(() => new THREE.Vector3(), []);
  const vDir = useMemo(() => new THREE.Vector3(), []);
  const vDes = useMemo(() => new THREE.Vector3(), []);
  const vElbow = useMemo(() => new THREE.Vector3(), []);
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

    // Pastikan tinggi avatar sama-sama tepat 161 cm untuk Dapa dan Najemy
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    box.getSize(size);
    const desiredHeight = 1.61;
    const scale = desiredHeight / Math.max(0.5, size.y);
    cloned.scale.setScalar(scale);

    cloned.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(cloned);
    cloned.position.y = -b2.min.y;

    return {
      clonedScene: cloned,
      bones: {
        rightArm: cloned.getObjectByName('RightArm') || null,
        rightForeArm: cloned.getObjectByName('RightForeArm') || null,
        rightHand: cloned.getObjectByName('RightHand') || null,
        leftArm: cloned.getObjectByName('LeftArm') || null,
        leftForeArm: cloned.getObjectByName('LeftForeArm') || null,
        leftHand: cloned.getObjectByName('LeftHand') || null,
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
    return () => {
      animSetup.mixer.stopAllAction();
    };
  }, [animSetup]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const pose = poseSource();
    if (!pose || !rootGroupRef.current) return;

    // 1. Posisi & Rotasi mulus
    const targetModelYaw = pose.yaw + Math.PI; // Model menghadap +Z -> rotasi +PI = -Z
    if (!initializedPosRef.current) {
      currentPosRef.current.set(pose.x, 0, pose.z);
      currentYawRef.current = targetModelYaw;
      initializedPosRef.current = true;
    } else if (isLocalPlayer) {
      currentPosRef.current.set(pose.x, 0, pose.z);
      currentYawRef.current = targetModelYaw;
    } else {
      const lerpAlpha = 1 - Math.exp(-14 * dt);
      currentPosRef.current.x = THREE.MathUtils.lerp(currentPosRef.current.x, pose.x, lerpAlpha);
      currentPosRef.current.z = THREE.MathUtils.lerp(currentPosRef.current.z, pose.z, lerpAlpha);

      // Shortest-angle interpolation untuk yaw
      let diff = targetModelYaw - currentYawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      currentYawRef.current += diff * lerpAlpha;
    }

    rootGroupRef.current.position.copy(currentPosRef.current);
    rootGroupRef.current.rotation.y = currentYawRef.current;
    rootGroupRef.current.updateMatrixWorld(true);

    // 2. Transisi animasi Idle <-> Walk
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

    // 3. Procedural Arm Alignment saat Genggam Tangan (Dapa = Lengan Kanan, Najemy = Lengan Kiri)
    if (handHoldActive && handTarget) {
      const armBone = role === 'dapa' ? bones.rightArm : bones.leftArm;
      const foreBone = role === 'dapa' ? bones.rightForeArm : bones.leftForeArm;
      const handBone = role === 'dapa' ? bones.rightHand : bones.leftHand;

      if (armBone && foreBone && handBone) {
        armBone.getWorldPosition(vA);
        // Siku ditekuk turun natural menuju titik pertemuan tangan di antara berdua
        vElbow.lerpVectors(vA, handTarget, 0.52);
        vElbow.y -= 0.08;

        aimBoneTowardWorldPoint(
          armBone,
          foreBone,
          vElbow,
          0.92,
          vA,
          vB,
          vDir,
          vDes,
          q1,
          q2,
          q3
        );
        aimBoneTowardWorldPoint(
          foreBone,
          handBone,
          handTarget,
          0.95,
          vA,
          vB,
          vDir,
          vDes,
          q1,
          q2,
          q3
        );
      }
    }
  });

  return (
    <group ref={rootGroupRef} visible={visible}>
      <primitive object={clonedScene} />

      {/* Nama tipis elegan di atas kepala pasangan saat sedang terlihat bersama */}
      {showLabel && visible && (
        <Html position={[0, 1.73, 0]} center>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-[#c59b62]/45 bg-[#17120e]/85 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#f5ecde] shadow-md backdrop-blur-sm">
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
