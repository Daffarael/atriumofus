import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { livePoseRegistry, type LiveAvatarPose } from '../../lib/livePoseRegistry';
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

  const vA = useMemo(() => new THREE.Vector3(), []);
  const vB = useMemo(() => new THREE.Vector3(), []);
  const vDir = useMemo(() => new THREE.Vector3(), []);
  const vDes = useMemo(() => new THREE.Vector3(), []);
  const vElbow = useMemo(() => new THREE.Vector3(), []);
  const vWrist = useMemo(() => new THREE.Vector3(), []);
  const vPalmAim = useMemo(() => new THREE.Vector3(), []);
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
    const desiredHeight = 1.61;
    const scale = desiredHeight / Math.max(0.5, size.y);
    cloned.scale.setScalar(scale);

    cloned.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(cloned);
    cloned.position.y = -b2.min.y;

    const side = role === 'dapa' ? 'Right' : 'Left';
    const fingerCurlBones = [
      `${side}HandIndex1`,
      `${side}HandIndex2`,
      `${side}HandMiddle1`,
      `${side}HandMiddle2`,
      `${side}HandRing1`,
      `${side}HandRing2`,
      `${side}HandPinky1`,
      `${side}HandPinky2`,
    ]
      .map((name) => cloned.getObjectByName(name))
      .filter((b): b is THREE.Object3D => Boolean(b));

    const thumbBones = [`${side}HandThumb1`, `${side}HandThumb2`]
      .map((name) => cloned.getObjectByName(name))
      .filter((b): b is THREE.Object3D => Boolean(b));

    return {
      clonedScene: cloned,
      bones: {
        arm: cloned.getObjectByName(`${side}Arm`) || null,
        foreArm: cloned.getObjectByName(`${side}ForeArm`) || null,
        hand: cloned.getObjectByName(`${side}Hand`) || null,
        middle1: cloned.getObjectByName(`${side}HandMiddle1`) || null,
        fingerCurlBones,
        thumbBones,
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

    if (!pose) {
      initializedPosRef.current = false;
      rootGroupRef.current.visible = false;
      animSetup.mixer.update(dt);
      return;
    }

    rootGroupRef.current.visible = visible;

    const targetModelYaw = pose.yaw + Math.PI;
    if (!initializedPosRef.current) {
      currentPosRef.current.set(pose.x, 0, pose.z);
      currentYawRef.current = targetModelYaw;
      initializedPosRef.current = true;
    } else if (isLocalPlayer) {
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

    rootGroupRef.current.position.copy(currentPosRef.current);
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

    // Genggam Tangan Penuh: Arm -> ForeArm -> Hand (telapak tepat bertemu) + jari menekuk menggenggam
    if (handHoldActive && handTarget && bones.arm && bones.foreArm && bones.hand) {
      bones.arm.getWorldPosition(vA);

      // Pergelangan tangan berhenti ~4 cm di sisi masing-masing sebelum titik pusat genggaman agar telapak bertaut pas
      vDir.subVectors(vA, handTarget);
      vDir.y = 0;
      if (vDir.lengthSq() > 1e-5) {
        vDir.normalize();
      }
      vWrist.copy(handTarget).addScaledVector(vDir, 0.042);

      // Siku menekuk turun natural
      vElbow.lerpVectors(vA, vWrist, 0.5);
      vElbow.y -= 0.09;

      aimBoneTowardWorldPoint(
        bones.arm,
        bones.foreArm,
        vElbow,
        0.95,
        vA,
        vB,
        vDir,
        vDes,
        q1,
        q2,
        q3
      );
      aimBoneTowardWorldPoint(
        bones.foreArm,
        bones.hand,
        vWrist,
        0.98,
        vA,
        vB,
        vDir,
        vDes,
        q1,
        q2,
        q3
      );

      // Arahkan telapak tangan langsung menaut ke tengah genggaman (sedikit melewati titik tengah)
      if (bones.middle1) {
        vPalmAim.copy(handTarget);
        vPalmAim.y -= 0.015;
        aimBoneTowardWorldPoint(
          bones.hand,
          bones.middle1,
          vPalmAim,
          0.92,
          vA,
          vB,
          vDir,
          vDes,
          q1,
          q2,
          q3
        );
      }

      // Tekuk keempat jari & ibu jari agar tangan benar-benar mengepal/menggenggam lembut
      for (const fBone of bones.fingerCurlBones) {
        fBone.rotation.x = Math.min(1.05, fBone.rotation.x + 0.65);
      }
      for (const tBone of bones.thumbBones) {
        tBone.rotation.x = Math.min(0.85, tBone.rotation.x + 0.42);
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
