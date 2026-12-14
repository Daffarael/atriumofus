import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useKeyboardControls } from '../../hooks/useKeyboardControls';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { livePoseRegistry } from '../../lib/livePoseRegistry';
import type { MuseumLayout, PlacedBench } from '../../types/museum';

const EYE_HEIGHT = 1.50;
const PLAYER_RADIUS = 0.21;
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
    if (c.circle) {
      const dx = x - c.circle.x;
      const dz = z - c.circle.z;
      const rSum = c.circle.radius + radius;
      if (dx * dx + dz * dz < rSum * rSum) {
        return true;
      }
      continue;
    }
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
  const partnerOnline = useMuseumStore((s) => s.partnerOnline);
  const handHoldState = useMuseumStore((s) => s.handHoldState);
  const sittingBenchId = useMuseumStore((s) => s.sittingBenchId);
  const sittingYaw = useMuseumStore((s) => s.sittingYaw);
  const sittingStartedAt = useMuseumStore((s) => s.sittingStartedAt);
  const standFromBench = useMuseumStore((s) => s.standFromBench);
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
  const smoothRemotePosRef = useRef(new THREE.Vector3());
  const smoothRemoteYawRef = useRef(0);
  const smoothRemoteInitRef = useRef(false);
  const wasConnectedRef = useRef(false);
  const pairPullRef = useRef(0);
  const armStyleBlendRef = useRef(0);
  const connectStartLocalRef = useRef({ x: 0, z: 0, yaw: 0 });
  const wasSittingBenchRef = useRef<PlacedBench | null>(null);
  const lastSittingYawRef = useRef(0);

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
    wasSittingBenchRef.current = null;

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
      const st = useMuseumStore.getState();
      const holding = st.handHoldState === 'connected';
      if (holding && st.activeRole) {
        livePoseRegistry.handLeaderRole = st.activeRole;
        livePoseRegistry.localLeadClaimedAt = Date.now();
      }
      const leading = holding && st.activeRole === livePoseRegistry.handLeaderRole;
      livePoseRegistry.local = {
        x: standPos.current.x,
        y: 0,
        z: standPos.current.z,
        yaw: avatarYawRef.current,
        isMoving: false,
        walkingSpeed: 0,
        isHoldingHands: holding,
        isLeading: leading,
        sittingBenchId: st.sittingBenchId,
        sittingYaw: st.sittingYaw,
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
          isLeading: leading,
          sittingBenchId: st.sittingBenchId,
          sittingYaw: st.sittingYaw,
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
      const holding = handHoldState === 'connected';
      const leading = holding && activeRole === livePoseRegistry.handLeaderRole;
      livePoseRegistry.local = {
        x: standPos.current.x,
        y: 0,
        z: standPos.current.z,
        yaw: avatarYawRef.current,
        isMoving: false,
        walkingSpeed: 0,
        isHoldingHands: holding,
        isLeading: leading,
        sittingBenchId,
        sittingYaw,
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
          isLeading: leading,
          sittingBenchId,
          sittingYaw,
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

    if (!hasEntered) return;

    const remote = livePoseRegistry.remote;
    if (!remote) {
      smoothRemoteInitRef.current = false;
    } else if (!smoothRemoteInitRef.current) {
      smoothRemotePosRef.current.set(remote.x, 0, remote.z);
      smoothRemoteYawRef.current = remote.yaw;
      smoothRemoteInitRef.current = true;
    } else {
      const rAlpha = 1 - Math.exp(-15 * dt);
      smoothRemotePosRef.current.x = THREE.MathUtils.lerp(
        smoothRemotePosRef.current.x,
        remote.x,
        rAlpha
      );
      smoothRemotePosRef.current.z = THREE.MathUtils.lerp(
        smoothRemotePosRef.current.z,
        remote.z,
        rAlpha
      );
      smoothRemoteYawRef.current = lerpAngle(smoothRemoteYawRef.current, remote.yaw, rAlpha);
    }

    // 2. Hitung rotasi pandangan kamera (Panah) & vektor gerak berjalan (WASD)
    const keys = keysRef.current;
    if (canWalkFree) {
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
    }

    const joy = useMuseumStore.getState().joystickVector;
    const moveForward = canWalkFree
      ? (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0) + joy.y
      : 0;
    const moveRight = canWalkFree ? (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + joy.x : 0;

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

    const isConnected = handHoldState === 'connected' && Boolean(remote) && Boolean(activeRole);

    let activeBench = sittingBenchId
      ? layout.benches.find((b) => b.id === sittingBenchId) || null
      : null;

    if (activeBench && canWalkFree && mag > 0.16 && Date.now() - sittingStartedAt > 380) {
      standFromBench(false);
      activeBench = null;
    }

    if (!activeBench && wasSittingBenchRef.current) {
      const prevBench = wasSittingBenchRef.current;
      const exitYaw = lastSittingYawRef.current;
      wasSittingBenchRef.current = null;
      const eFwdX = -Math.sin(exitYaw);
      const eFwdZ = -Math.cos(exitYaw);
      const eRightX = Math.cos(exitYaw);
      const eRightZ = -Math.sin(exitYaw);
      const sideLat = partnerOnline && activeRole ? (activeRole === 'dapa' ? -0.24 : 0.24) : 0;
      const stepOutX = prevBench.position[0] + eFwdX * 0.62 + eRightX * sideLat;
      const stepOutZ = prevBench.position[2] + eFwdZ * 0.62 + eRightZ * sideLat;
      if (!isColliding(stepOutX, stepOutZ, layout)) {
        standPos.current.x = stepOutX;
        standPos.current.z = stepOutZ;
      }
      avatarYawRef.current = exitYaw;
    }

    if (activeBench) {
      if (!wasSittingBenchRef.current || wasSittingBenchRef.current.id !== activeBench.id) {
        wasSittingBenchRef.current = activeBench;
        lastSittingYawRef.current = sittingYaw;
        yawRef.current = sittingYaw + Math.PI;
        pitchRef.current = -0.10;
      }
      lastSittingYawRef.current = sittingYaw;

      const sFwdX = -Math.sin(sittingYaw);
      const sFwdZ = -Math.cos(sittingYaw);
      const sRightX = Math.cos(sittingYaw);
      const sRightZ = -Math.sin(sittingYaw);

      const partnerSeatedHere =
        partnerOnline &&
        Boolean(remote) &&
        (remote?.sittingBenchId === activeBench.id || handHoldState === 'connected');
      const mySideSign = activeRole === 'dapa' ? -1 : 1;
      const seatLat = partnerSeatedHere ? 0.185 * mySideSign : 0;
      const myFwdOff = partnerSeatedHere ? (activeRole === 'dapa' ? 0.018 : 0.042) : 0.03;

      standPos.current.set(
        activeBench.position[0] + sRightX * seatLat + sFwdX * myFwdOff,
        EYE_HEIGHT,
        activeBench.position[2] + sRightZ * seatLat + sFwdZ * myFwdOff
      );
      avatarYawRef.current = sittingYaw;
      isMoving = false;
      walkingSpeed = 0;
      headBobRef.current = 0;
      livePoseRegistry.handMeetActive = false;

      if (partnerSeatedHere && remote) {
        const remFwdOff = activeRole === 'dapa' ? 0.042 : 0.018;
        const remX = activeBench.position[0] - sRightX * seatLat + sFwdX * remFwdOff;
        const remZ = activeBench.position[2] - sRightZ * seatLat + sFwdZ * remFwdOff;
        livePoseRegistry.lockedRemote = {
          x: remX,
          y: 0,
          z: remZ,
          yaw: sittingYaw,
          isMoving: false,
          walkingSpeed: 0,
          isHoldingHands: isConnected,
          isLeading: false,
          sittingBenchId: activeBench.id,
          sittingYaw,
          updatedAt: Date.now(),
        };
        livePoseRegistry.renderedRemote = { x: remX, z: remZ, yaw: sittingYaw };
        livePoseRegistry.handLocked = true;
      } else {
        livePoseRegistry.lockedRemote = null;
        livePoseRegistry.handLocked = false;
      }
      livePoseRegistry.renderedLocal = {
        x: standPos.current.x,
        z: standPos.current.z,
        yaw: sittingYaw,
      };
    } else if (!isConnected) {
      wasConnectedRef.current = false;
      pairPullRef.current = 0;
      armStyleBlendRef.current = 0;
      livePoseRegistry.lockedRemote = null;
      livePoseRegistry.handLocked = false;
      livePoseRegistry.handMeetActive = false;

      if (mag > 0.01) {
        if (mag > 1) {
          vx /= mag;
          vz /= mag;
        }
        const speed = keys.sprint ? SPRINT_SPEED : WALK_SPEED;
        const nextX = standPos.current.x + vx * speed * dt;
        if (!isColliding(nextX, standPos.current.z, layout)) {
          standPos.current.x = nextX;
        }
        const nextZ = standPos.current.z + vz * speed * dt;
        if (!isColliding(standPos.current.x, nextZ, layout)) {
          standPos.current.z = nextZ;
        }
        isMoving = true;
        walkingSpeed = speed;
        const targetMoveYaw = Math.atan2(-vx, -vz);
        avatarYawRef.current = lerpAngle(
          avatarYawRef.current,
          targetMoveYaw,
          1 - Math.exp(-12 * dt)
        );
        headBobRef.current += dt * (keys.sprint ? 10.5 : 7.5);
      } else {
        if (viewMode === 'first') {
          avatarYawRef.current = lerpAngle(
            avatarYawRef.current,
            yawRef.current,
            1 - Math.exp(-8 * dt)
          );
        }
        headBobRef.current = THREE.MathUtils.lerp(headBobRef.current, 0, dt * 6);
      }
    } else if (remote && activeRole) {
      // Mode Bergandengan Terkunci (0-lag Coupled Pair): kedua avatar bergerak sebagai satu kesatuan,
      // tidak mungkin terlepas sama sekali sampai salah satu menekan H.
      if (!wasConnectedRef.current) {
        wasConnectedRef.current = true;
        pairPullRef.current = 0;
        connectStartLocalRef.current = {
          x: standPos.current.x,
          z: standPos.current.z,
          yaw: avatarYawRef.current,
        };
      }

      pairPullRef.current = Math.min(1, pairPullRef.current + dt * 5.2);
      const pullEase = pairPullRef.current * pairPullRef.current * (3 - 2 * pairPullRef.current);

      const targetArmBlend = livePoseRegistry.handHoldStyle === 'arm' ? 1 : 0;
      armStyleBlendRef.current = THREE.MathUtils.lerp(
        armStyleBlendRef.current,
        targetArmBlend,
        1 - Math.exp(-14 * dt)
      );
      const pairSpacing = THREE.MathUtils.lerp(0.54, 0.38, armStyleBlendRef.current);
      const najemyBackOffset = THREE.MathUtils.lerp(0, 0.085, armStyleBlendRef.current);

      const dapaSimultaneousLead =
        activeRole === 'najemy' &&
        remote.isMoving &&
        remote.isLeading &&
        Date.now() - remote.updatedAt < 600;

      if (mag > 0.01 && !dapaSimultaneousLead) {
        livePoseRegistry.handLeaderRole = activeRole;
        livePoseRegistry.localLeadClaimedAt = Date.now();
      }

      const amLeader = livePoseRegistry.handLeaderRole === activeRole;
      // Vektor relatif dari Dapa ke Najemy (+1 untuk Dapa->Najemy, -1 untuk Najemy->Dapa)
      const pOffSign = activeRole === 'dapa' ? 1 : -1;

      if (amLeader) {
        isLeading = true;
        if (mag > 0.01) {
          if (mag > 1) {
            vx /= mag;
            vz /= mag;
          }
          const speed = keys.sprint ? SPRINT_SPEED : WALK_SPEED;
          const stepX = vx * speed * dt;
          const stepZ = vz * speed * dt;

          const curPRightX = Math.cos(avatarYawRef.current);
          const curPRightZ = -Math.sin(avatarYawRef.current);
          const curPFwdX = -Math.sin(avatarYawRef.current);
          const curPFwdZ = -Math.cos(avatarYawRef.current);
          const pOffX = (curPRightX * pairSpacing - curPFwdX * najemyBackOffset) * pOffSign;
          const pOffZ = (curPRightZ * pairSpacing - curPFwdZ * najemyBackOffset) * pOffSign;
          const partnerAlreadyBlocked = isColliding(
            standPos.current.x + pOffX,
            standPos.current.z + pOffZ,
            layout,
            0.19
          );

          const nextX = standPos.current.x + stepX;
          if (
            !isColliding(nextX, standPos.current.z, layout, 0.2) &&
            (partnerAlreadyBlocked ||
              !isColliding(nextX + pOffX, standPos.current.z + pOffZ, layout, 0.19))
          ) {
            standPos.current.x = nextX;
          }

          const nextZ = standPos.current.z + stepZ;
          if (
            !isColliding(standPos.current.x, nextZ, layout, 0.2) &&
            (partnerAlreadyBlocked ||
              !isColliding(standPos.current.x + pOffX, nextZ + pOffZ, layout, 0.19))
          ) {
            standPos.current.z = nextZ;
          }

          isMoving = true;
          walkingSpeed = speed;
          const targetMoveYaw = Math.atan2(-vx, -vz);
          avatarYawRef.current = lerpAngle(
            avatarYawRef.current,
            targetMoveYaw,
            1 - Math.exp(-12 * dt)
          );
          headBobRef.current += dt * (keys.sprint ? 10.5 : 7.5);
        } else {
          if (viewMode === 'first') {
            avatarYawRef.current = lerpAngle(
              avatarYawRef.current,
              yawRef.current,
              1 - Math.exp(-6 * dt)
            );
          }
          headBobRef.current = THREE.MathUtils.lerp(headBobRef.current, 0, dt * 6);
        }

        const pRightX = Math.cos(avatarYawRef.current);
        const pRightZ = -Math.sin(avatarYawRef.current);
        const pFwdX = -Math.sin(avatarYawRef.current);
        const pFwdZ = -Math.cos(avatarYawRef.current);
        const d2nX = pRightX * pairSpacing - pFwdX * najemyBackOffset;
        const d2nZ = pRightZ * pairSpacing - pFwdZ * najemyBackOffset;
        const targetPartnerX = standPos.current.x + d2nX * pOffSign;
        const targetPartnerZ = standPos.current.z + d2nZ * pOffSign;

        const rx =
          pullEase >= 1
            ? targetPartnerX
            : THREE.MathUtils.lerp(smoothRemotePosRef.current.x, targetPartnerX, pullEase);
        const rz =
          pullEase >= 1
            ? targetPartnerZ
            : THREE.MathUtils.lerp(smoothRemotePosRef.current.z, targetPartnerZ, pullEase);
        const ryaw =
          pullEase >= 1
            ? avatarYawRef.current
            : lerpAngle(smoothRemoteYawRef.current, avatarYawRef.current, pullEase);

        livePoseRegistry.lockedRemote = {
          x: rx,
          y: 0,
          z: rz,
          yaw: ryaw,
          isMoving: isMoving || pullEase < 0.98,
          walkingSpeed: isMoving ? walkingSpeed : WALK_SPEED,
          isHoldingHands: true,
          isLeading: false,
          updatedAt: Date.now(),
        };
      } else {
        isLeading = false;
        const ax = smoothRemotePosRef.current.x;
        const az = smoothRemotePosRef.current.z;
        const ayaw = smoothRemoteYawRef.current;

        const aRightX = Math.cos(ayaw);
        const aRightZ = -Math.sin(ayaw);
        const aFwdX = -Math.sin(ayaw);
        const aFwdZ = -Math.cos(ayaw);
        const d2nX = aRightX * pairSpacing - aFwdX * najemyBackOffset;
        const d2nZ = aRightZ * pairSpacing - aFwdZ * najemyBackOffset;
        const myTargetX = ax - d2nX * pOffSign;
        const myTargetZ = az - d2nZ * pOffSign;

        standPos.current.x =
          pullEase >= 1
            ? myTargetX
            : THREE.MathUtils.lerp(connectStartLocalRef.current.x, myTargetX, pullEase);
        standPos.current.z =
          pullEase >= 1
            ? myTargetZ
            : THREE.MathUtils.lerp(connectStartLocalRef.current.z, myTargetZ, pullEase);
        avatarYawRef.current =
          pullEase >= 1
            ? ayaw
            : lerpAngle(connectStartLocalRef.current.yaw, ayaw, pullEase);

        isMoving = remote.isMoving || pullEase < 0.98;
        walkingSpeed = remote.isMoving ? remote.walkingSpeed || WALK_SPEED : WALK_SPEED;
        headBobRef.current = isMoving
          ? headBobRef.current + dt * 7.5
          : THREE.MathUtils.lerp(headBobRef.current, 0, dt * 6);

        livePoseRegistry.lockedRemote = {
          x: ax,
          y: 0,
          z: az,
          yaw: ayaw,
          isMoving: remote.isMoving,
          walkingSpeed: remote.walkingSpeed,
          isHoldingHands: true,
          isLeading: true,
          updatedAt: Date.now(),
        };
      }

      const lockedRem = livePoseRegistry.lockedRemote;
      livePoseRegistry.renderedLocal = {
        x: standPos.current.x,
        z: standPos.current.z,
        yaw: avatarYawRef.current,
      };
      livePoseRegistry.renderedRemote = {
        x: lockedRem.x,
        z: lockedRem.z,
        yaw: lockedRem.yaw,
      };
      livePoseRegistry.handLocked = true;

      const pairDist = Math.hypot(
        standPos.current.x - lockedRem.x,
        standPos.current.z - lockedRem.z
      );
      if (pairDist <= 0.68) {
        const sharedYaw = lerpAngle(avatarYawRef.current, lockedRem.yaw, 0.5);
        const sFwdX = -Math.sin(sharedYaw);
        const sFwdZ = -Math.cos(sharedYaw);
        const sRightX = Math.cos(sharedYaw);
        const sRightZ = -Math.sin(sharedYaw);
        const midX = (standPos.current.x + lockedRem.x) * 0.5;
        const midZ = (standPos.current.z + lockedRem.z) * 0.5;
        const coupleWalking = isMoving || lockedRem.isMoving;
        const sway = coupleWalking
          ? Math.sin(state.clock.elapsedTime * 6.8) * 0.024
          : Math.sin(state.clock.elapsedTime * 1.4) * 0.003;

        livePoseRegistry.handMeetPoint.set(
          midX + sRightX * 0.015 + sFwdX * (0.015 + sway),
          0.822 + Math.abs(sway) * 0.04,
          midZ + sRightZ * 0.015 + sFwdZ * (0.015 + sway)
        );

        const dapaRootX = activeRole === 'dapa' ? standPos.current.x : lockedRem.x;
        const dapaRootZ = activeRole === 'dapa' ? standPos.current.z : lockedRem.z;
        const armSway = coupleWalking ? Math.sin(state.clock.elapsedTime * 6.8) * 0.012 : 0;
        livePoseRegistry.dapaArmCuffPoint.set(
          dapaRootX + sRightX * 0.211 + sFwdX * (-0.013 + armSway),
          1.131,
          dapaRootZ + sRightZ * 0.211 + sFwdZ * (-0.013 + armSway)
        );

        livePoseRegistry.handMeetYaw = sharedYaw;
        livePoseRegistry.handMeetActive = true;
      } else {
        livePoseRegistry.handMeetActive = false;
      }
    }

    if (viewMode === 'third') {
      const cosP = Math.cos(pitchRef.current);
      const camFwdX = -Math.sin(yawRef.current) * cosP;
      const camFwdY = Math.sin(pitchRef.current);
      const camFwdZ = -Math.cos(yawRef.current) * cosP;

      const partnerCamPos = livePoseRegistry.lockedRemote || remote;
      // Saat duduk di bangku atau berpegangan tangan, bingkai titik tengah pasangan
      const focusCenterX = activeBench
        ? activeBench.position[0]
        : isConnected && partnerCamPos
          ? (standPos.current.x + partnerCamPos.x) * 0.5
          : standPos.current.x + rightX * 0.16;
      const focusCenterZ = activeBench
        ? activeBench.position[2]
        : isConnected && partnerCamPos
          ? (standPos.current.z + partnerCamPos.z) * 0.5
          : standPos.current.z + rightZ * 0.16;

      pivotVec.set(focusCenterX, activeBench ? 0.84 : isConnected ? 1.02 : 1.08, focusCenterZ);

      const camDist = activeBench ? 2.45 : isConnected ? 2.75 : 2.3;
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
    const activeSeatId = activeBench ? activeBench.id : null;
    livePoseRegistry.local = {
      x: standPos.current.x,
      y: 0,
      z: standPos.current.z,
      yaw: avatarYawRef.current,
      isMoving,
      walkingSpeed,
      isHoldingHands: isConnected,
      isLeading,
      sittingBenchId: activeSeatId,
      sittingYaw,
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
        sittingBenchId: activeSeatId,
        sittingYaw,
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
