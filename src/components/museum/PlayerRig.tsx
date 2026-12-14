import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useKeyboardControls } from '../../hooks/useKeyboardControls';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { livePoseRegistry } from '../../lib/livePoseRegistry';
import type { MuseumLayout } from '../../types/museum';

const EYE_HEIGHT = 1.50;
const PLAYER_RADIUS = 0.42;
const WALK_SPEED = 3.5;
const SPRINT_SPEED = 5.4;
const LOOK_YAW_SPEED = 2.3;
const LOOK_PITCH_SPEED = 1.9;
const PITCH_MIN = -1.05;
const PITCH_MAX = 1.05;

function isColliding(
  x: number,
  z: number,
  layout: MuseumLayout,
  radius = PLAYER_RADIUS,
  cameraOnly = false
): boolean {
  for (const c of layout.colliders) {
    if (cameraOnly && c.blocksCamera === false) continue;
    if (
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    ) {
      return true;
    }
  }
  return false;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Pengendali gerak & kamera manusia pertama (1st-Person) dan orang ketiga (3rd-Person):
 * - Tekan V atau tombol HUD untuk berpindah antara Mata Sendiri <-> Melihat Karakter 3D Penuh.
 * - Mode Gandengan ('connected'): menuntun langkah berdua sejajar, otomatis ke 3rd-Person,
 *   dan tetap mendukung klik foto, Teleport antar Bab, serta Guided Tour.
 */
export function PlayerRig({ layout }: { layout: MuseumLayout }) {
  const { camera, gl } = useThree();
  const hasEntered = useMuseumStore((s) => s.hasEntered);
  const activeRole = useMuseumStore((s) => s.activeRole);
  const controlMode = useMuseumStore((s) => s.controlMode);
  const viewMode = useMuseumStore((s) => s.viewMode);
  const handHoldState = useMuseumStore((s) => s.handHoldState);
  const focusedFrameIdx = useMuseumStore((s) => s.focusedFrameIdx);
  const isGuidedTour = useMuseumStore((s) => s.isGuidedTour);
  const letterModalOpen = useMuseumStore((s) => s.letterModalOpen);
  const chapterDrawerOpen = useMuseumStore((s) => s.chapterDrawerOpen);
  const helpModalOpen = useMuseumStore((s) => s.helpModalOpen);
  const teleportCommand = useMuseumStore((s) => s.teleportCommand);
  const nextFrame = useMuseumStore((s) => s.nextFrame);
  const setPlayerTelemetry = useMuseumStore((s) => s.setPlayerTelemetry);
  const publishLocalPose = useMuseumStore((s) => s.publishLocalPose);
  const setPartnerDistance = useMuseumStore((s) => s.setPartnerDistance);

  const canWalkFree =
    hasEntered &&
    focusedFrameIdx === null &&
    !letterModalOpen &&
    !chapterDrawerOpen &&
    !helpModalOpen;
  const keysRef = useKeyboardControls(canWalkFree);

  // Posisi berdiri & orientasi pandang independen dari kamera fokus
  const standPos = useRef(new THREE.Vector3(...layout.spawnPosition));
  const yawRef = useRef(0); // 0 berarti kamera menghadap -Z
  const pitchRef = useRef(-0.04);
  const avatarYawRef = useRef(0);
  const camPosSmoothRef = useRef(new THREE.Vector3(...layout.spawnPosition));
  const headBobRef = useRef(0);
  const lastTelemetryTime = useRef(0);
  const lastPoseHeartbeatRef = useRef(0);
  const wasMovingRef = useRef(false);
  const lastNonceRef = useRef<number | null>(null);
  const wasFocusedRef = useRef(false);

  const euler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), []);
  const targetFocusPos = useMemo(() => new THREE.Vector3(), []);
  const targetLookAtVec = useMemo(() => new THREE.Vector3(), []);
  const tempMat = useMemo(() => new THREE.Matrix4(), []);
  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const pivotVec = useMemo(() => new THREE.Vector3(), []);
  const desiredCamVec = useMemo(() => new THREE.Vector3(), []);

  // Inisialisasi posisi awal menghadap -Z
  useEffect(() => {
    standPos.current.set(...layout.spawnPosition);
    camPosSmoothRef.current.set(...layout.spawnPosition);
    camera.position.set(...layout.spawnPosition);
    euler.set(pitchRef.current, yawRef.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);
  }, []);

  // Eksekusi perintah Teleport (dari daftar Bab / Ruang Akhir / Samperin Pasangan)
  useEffect(() => {
    if (!teleportCommand || teleportCommand.nonce === lastNonceRef.current) return;
    lastNonceRef.current = teleportCommand.nonce;

    standPos.current.set(...teleportCommand.position);
    const dx = teleportCommand.lookAt[0] - teleportCommand.position[0];
    const dy = teleportCommand.lookAt[1] - teleportCommand.position[1];
    const dz = teleportCommand.lookAt[2] - teleportCommand.position[2];
    const horizDist = Math.hypot(dx, dz) || 1;
    yawRef.current = Math.atan2(-dx, -dz);
    avatarYawRef.current = yawRef.current;
    pitchRef.current = THREE.MathUtils.clamp(Math.atan2(dy, horizDist), -0.6, 0.6);

    camPosSmoothRef.current.set(...teleportCommand.position);
    camera.position.set(...teleportCommand.position);
    euler.set(pitchRef.current, yawRef.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);
    setPlayerTelemetry(standPos.current.z);

    const syncStaticPose = (force = false) => {
      livePoseRegistry.local = {
        x: standPos.current.x,
        y: 0,
        z: standPos.current.z,
        yaw: avatarYawRef.current,
        isMoving: false,
        walkingSpeed: 0,
        isHoldingHands: useMuseumStore.getState().handHoldState === 'connected',
        isLeading: false,
        updatedAt: Date.now(),
      };
      publishLocalPose(
        {
          x: standPos.current.x,
          y: 0,
          z: standPos.current.z,
          yaw: avatarYawRef.current,
          isMoving: false,
          walkingSpeed: 0,
          isLeading: false,
        },
        force
      );
    };

    syncStaticPose(true);
  }, [teleportCommand, camera, euler, setPlayerTelemetry, publishLocalPose]);

  // Timer otomatis untuk mode Guided Tour
  useEffect(() => {
    if (!isGuidedTour || focusedFrameIdx === null) return;
    const timer = window.setInterval(() => {
      nextFrame();
    }, 7500);
    return () => window.clearInterval(timer);
  }, [isGuidedTour, focusedFrameIdx, nextFrame]);

  // Event Mouse Look (Mode 'drag' dan Mode 'fps')
  useEffect(() => {
    const dom = gl.domElement;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (!canWalkFree) return;
      if (controlMode === 'fps') {
        if (document.pointerLockElement !== dom) {
          dom.requestPointerLock?.();
        }
        return;
      }
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!canWalkFree) return;
      if (controlMode === 'fps') {
        if (document.pointerLockElement === dom) {
          yawRef.current -= e.movementX * 0.0022;
          pitchRef.current = THREE.MathUtils.clamp(
            pitchRef.current - e.movementY * 0.0022,
            PITCH_MIN,
            PITCH_MAX
          );
        }
        return;
      }
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      yawRef.current += dx * 0.0036;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current + dy * 0.0032,
        PITCH_MIN,
        PITCH_MAX
      );
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (!canWalkFree) return;
      e.preventDefault();
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current - e.deltaY * 0.0012,
        PITCH_MIN,
        PITCH_MAX
      );
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      if (document.pointerLockElement === dom) {
        document.exitPointerLock?.();
      }
    };
  }, [gl, canWalkFree, controlMode]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    const emitIdleHeartbeat = (elapsed: number, interval: number) => {
      wasMovingRef.current = false;
      livePoseRegistry.local = {
        x: standPos.current.x,
        y: 0,
        z: standPos.current.z,
        yaw: avatarYawRef.current,
        isMoving: false,
        walkingSpeed: 0,
        isHoldingHands: handHoldState === 'connected',
        isLeading: false,
        updatedAt: Date.now(),
      };
      if (hasEntered && elapsed - lastPoseHeartbeatRef.current > interval) {
        lastPoseHeartbeatRef.current = elapsed;
        publishLocalPose({
          x: standPos.current.x,
          y: 0,
          z: standPos.current.z,
          yaw: avatarYawRef.current,
          isMoving: false,
          walkingSpeed: 0,
          isLeading: false,
        });
      }
    };

    // 1. Jika sedang memfokuskan foto (Focus Inspect / Guided Tour)
    if (focusedFrameIdx !== null && layout.frames[focusedFrameIdx]) {
      if (!wasFocusedRef.current && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      wasFocusedRef.current = true;

      const frame = layout.frames[focusedFrameIdx];
      targetFocusPos.set(...frame.focusCameraPos);
      targetLookAtVec.set(...frame.focusLookAt);

      camera.position.lerp(targetFocusPos, 1 - Math.exp(-5.5 * dt));

      tempMat.lookAt(camera.position, targetLookAtVec, camera.up);
      tempQuat.setFromRotationMatrix(tempMat);
      camera.quaternion.slerp(tempQuat, 1 - Math.exp(-6.5 * dt));

      standPos.current.set(frame.focusCameraPos[0], EYE_HEIGHT, frame.focusCameraPos[2]);
      const ldx = frame.focusLookAt[0] - frame.focusCameraPos[0];
      const ldz = frame.focusLookAt[2] - frame.focusCameraPos[2];
      yawRef.current = Math.atan2(-ldx, -ldz);
      avatarYawRef.current = yawRef.current;
      pitchRef.current = 0;

      emitIdleHeartbeat(state.clock.elapsedTime, 0.35);
      return;
    }

    if (wasFocusedRef.current) {
      wasFocusedRef.current = false;
      camPosSmoothRef.current.copy(camera.position);
    }

    if (!canWalkFree) {
      emitIdleHeartbeat(state.clock.elapsedTime, 0.45);
      return;
    }

    // 2. Hitung rotasi pandangan kamera (Panah) & vektor gerak berjalan (WASD)
    const keys = keysRef.current;
    const lookYaw = (keys.lookLeft ? 1 : 0) - (keys.lookRight ? 1 : 0);
    const lookPitch = (keys.lookUp ? 1 : 0) - (keys.lookDown ? 1 : 0);
    if (lookYaw !== 0) {
      yawRef.current += lookYaw * LOOK_YAW_SPEED * dt;
    }
    if (lookPitch !== 0) {
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current + lookPitch * LOOK_PITCH_SPEED * dt,
        PITCH_MIN,
        PITCH_MAX
      );
    }

    const joy = useMuseumStore.getState().joystickVector;

    const moveForward = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0) + joy.y;
    const moveRight = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + joy.x;

    const fwdX = -Math.sin(yawRef.current);
    const fwdZ = -Math.cos(yawRef.current);
    const rightX = Math.cos(yawRef.current);
    const rightZ = -Math.sin(yawRef.current);

    let vx = fwdX * moveForward + rightX * moveRight;
    let vz = fwdZ * moveForward + rightZ * moveRight;
    const mag = Math.hypot(vx, vz);

    let isMoving = false;
    let walkingSpeed = 0;
    let isLeading = false;

    const remote = livePoseRegistry.remote;
    const isConnected = handHoldState === 'connected' && Boolean(remote);

    if (mag > 0.01) {
      if (mag > 1) {
        vx /= mag;
        vz /= mag;
      }
      const speed = keys.sprint ? SPRINT_SPEED : WALK_SPEED;
      const stepX = vx * speed * dt;
      const stepZ = vz * speed * dt;

      const nextX = standPos.current.x + stepX;
      if (!isColliding(nextX, standPos.current.z, layout)) {
        standPos.current.x = nextX;
      }

      const nextZ = standPos.current.z + stepZ;
      if (!isColliding(standPos.current.x, nextZ, layout)) {
        standPos.current.z = nextZ;
      }

      isMoving = true;
      walkingSpeed = speed;
      isLeading = isConnected;

      const targetMoveYaw = Math.atan2(-vx, -vz);
      avatarYawRef.current = lerpAngle(avatarYawRef.current, targetMoveYaw, 1 - Math.exp(-12 * dt));
      headBobRef.current += dt * (keys.sprint ? 10.5 : 7.5);
    } else if (isConnected && remote) {
      // Saat menggenggam tangan, selalu rapatkan posisi tepat berdampingan (Dapa kiri, Najemy kanan)
      const remoteFresh = Date.now() - remote.updatedAt < 2500;
      const pairSpacing = 0.5;
      const sideSign = activeRole === 'dapa' ? -1 : 1;
      const partnerRightX = Math.cos(remote.yaw);
      const partnerRightZ = -Math.sin(remote.yaw);

      const destX = remote.x + partnerRightX * pairSpacing * sideSign;
      const destZ = remote.z + partnerRightZ * pairSpacing * sideSign;
      const gapToDest = Math.hypot(destX - standPos.current.x, destZ - standPos.current.z);

      let yawDiff = remote.yaw - avatarYawRef.current;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

      // Najemy selalu merapat ke Dapa. Dapa ikut merapat bila jarak melebihi jangkauan tangan
      // atau data pasangan sudah basi (tab pasangan tidak aktif), supaya genggaman tidak pernah lepas.
      const remoteStale = Date.now() - remote.updatedAt > 1200;
      const dapaShouldClose =
        activeRole === 'dapa' && (gapToDest > 0.55 || (remoteStale && gapToDest > 0.04));
      const shouldFollowPartner =
        (remote.isLeading && remoteFresh) ||
        (!remote.isLeading &&
          ((activeRole === 'najemy' && (gapToDest > 0.04 || Math.abs(yawDiff) > 0.04)) ||
            dapaShouldClose));

      if (shouldFollowPartner) {
        const followAlpha = 1 - Math.exp(-(activeRole === 'dapa' && !remote.isLeading ? 9 : 14) * dt);
        const lerpX = THREE.MathUtils.lerp(standPos.current.x, destX, followAlpha);
        const lerpZ = THREE.MathUtils.lerp(standPos.current.z, destZ, followAlpha);

        if (!isColliding(lerpX, standPos.current.z, layout, 0.34)) {
          standPos.current.x = lerpX;
        }
        if (!isColliding(standPos.current.x, lerpZ, layout, 0.34)) {
          standPos.current.z = lerpZ;
        }
        avatarYawRef.current = lerpAngle(avatarYawRef.current, remote.yaw, followAlpha);
        isMoving = remote.isMoving || gapToDest > 0.14;
        walkingSpeed = remote.isMoving ? remote.walkingSpeed : 3.2;
      } else if (viewMode === 'first' && activeRole === 'dapa') {
        avatarYawRef.current = lerpAngle(avatarYawRef.current, yawRef.current, 1 - Math.exp(-6 * dt));
      }
      headBobRef.current = THREE.MathUtils.lerp(headBobRef.current, 0, dt * 6);
    } else {
      // Di mode 3rd-Person, biarkan tubuh tetap menghadap posenya saat diam agar W A S D / mouse bisa memutar kamera melihat bagian depan & samping karakter
      if (viewMode === 'first') {
        avatarYawRef.current = lerpAngle(avatarYawRef.current, yawRef.current, 1 - Math.exp(-8 * dt));
      }
      headBobRef.current = THREE.MathUtils.lerp(headBobRef.current, 0, dt * 6);
    }

    // Tali genggaman: selama bergandengan, jarak ke pasangan TIDAK boleh melebihi batas.
    // Berlaku walau terhalang dinding/pagar, supaya tangan tidak pernah terlepas.
    if (isConnected && remote) {
      const ldx = standPos.current.x - remote.x;
      const ldz = standPos.current.z - remote.z;
      const ldist = Math.hypot(ldx, ldz);
      const leashMax = mag > 0.01 ? 1.0 : 0.7;
      if (ldist > 3) {
        const sSign = activeRole === 'dapa' ? -1 : 1;
        standPos.current.x = remote.x + Math.cos(remote.yaw) * 0.5 * sSign;
        standPos.current.z = remote.z - Math.sin(remote.yaw) * 0.5 * sSign;
        avatarYawRef.current = remote.yaw;
      } else if (ldist > leashMax) {
        const k = leashMax / ldist;
        standPos.current.x = remote.x + ldx * k;
        standPos.current.z = remote.z + ldz * k;
      }
    }
    if (viewMode === 'third') {
      const cosP = Math.cos(pitchRef.current);
      const camFwdX = -Math.sin(yawRef.current) * cosP;
      const camFwdY = Math.sin(pitchRef.current);
      const camFwdZ = -Math.cos(yawRef.current) * cosP;

      // Saat berpegangan tangan, bingkai titik tengah pasangan sehingga kedua tubuh & genggaman tangan terlihat utuh
      const focusCenterX =
        isConnected && remote
          ? (standPos.current.x + remote.x) * 0.5
          : standPos.current.x + rightX * 0.16;
      const focusCenterZ =
        isConnected && remote
          ? (standPos.current.z + remote.z) * 0.5
          : standPos.current.z + rightZ * 0.16;

      pivotVec.set(focusCenterX, isConnected ? 1.02 : 1.08, focusCenterZ);

      const camDist = isConnected ? 2.75 : 2.3;
      desiredCamVec.set(
        pivotVec.x - camFwdX * camDist,
        THREE.MathUtils.clamp(pivotVec.y - camFwdY * camDist + 0.34, 0.25, 4.35),
        pivotVec.z - camFwdZ * camDist
      );

      // Jaga kamera hanya tertahan dinding penuh & pilar (bukan bangku/podium rendah), agar bisa orbit 360° melihat depan karakter
      let safeT = 0;
      for (let step = 1; step <= 8; step++) {
        const t = step / 8;
        const sx = THREE.MathUtils.lerp(pivotVec.x, desiredCamVec.x, t);
        const sz = THREE.MathUtils.lerp(pivotVec.z, desiredCamVec.z, t);
        if (isColliding(sx, sz, layout, 0.2, true)) {
          break;
        }
        safeT = t;
      }

      targetFocusPos.lerpVectors(pivotVec, desiredCamVec, Math.max(0.45, safeT));
      camPosSmoothRef.current.lerp(targetFocusPos, 1 - Math.exp(-10 * dt));
      camera.position.copy(camPosSmoothRef.current);

      targetLookAtVec.set(
        pivotVec.x + camFwdX * 3.5,
        THREE.MathUtils.clamp(pivotVec.y + camFwdY * 3.5, -2.5, 6.2),
        pivotVec.z + camFwdZ * 3.5
      );
      tempMat.lookAt(camera.position, targetLookAtVec, camera.up);
      tempQuat.setFromRotationMatrix(tempMat);
      camera.quaternion.slerp(tempQuat, 1 - Math.exp(-12 * dt));
    } else {
      const bobOffset = mag > 0.05 ? Math.sin(headBobRef.current) * 0.018 : 0;
      camera.position.set(standPos.current.x, EYE_HEIGHT + bobOffset, standPos.current.z);
      camPosSmoothRef.current.copy(camera.position);

      euler.set(pitchRef.current, yawRef.current, 0, 'YXZ');
      camera.quaternion.setFromEuler(euler);
    }

    // 4. Perbarui pose lokal & broadcast real-time
    livePoseRegistry.local = {
      x: standPos.current.x,
      y: 0,
      z: standPos.current.z,
      yaw: avatarYawRef.current,
      isMoving,
      walkingSpeed,
      isHoldingHands: isConnected,
      isLeading,
      updatedAt: Date.now(),
    };

    const elapsed = state.clock.elapsedTime;
    const movingChanged = wasMovingRef.current !== isMoving;
    wasMovingRef.current = isMoving;

    if (isMoving || movingChanged || elapsed - lastPoseHeartbeatRef.current > 0.35) {
      lastPoseHeartbeatRef.current = elapsed;
      publishLocalPose({
        x: standPos.current.x,
        y: 0,
        z: standPos.current.z,
        yaw: avatarYawRef.current,
        isMoving,
        walkingSpeed,
        isLeading,
      });
    }

    // 5. Telemetri Bab & Jarak dengan Pasangan (200ms)
    if (elapsed - lastTelemetryTime.current > 0.2) {
      lastTelemetryTime.current = elapsed;
      setPlayerTelemetry(standPos.current.z);

      if (livePoseRegistry.remote) {
        const dist = Math.hypot(
          livePoseRegistry.remote.x - standPos.current.x,
          livePoseRegistry.remote.z - standPos.current.z
        );
        setPartnerDistance(Number(dist.toFixed(2)));
      } else {
        setPartnerDistance(null);
      }
    }
  });

  return null;
}
