import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { livePoseRegistry } from '../../lib/livePoseRegistry';
import { CoupleAvatarRig } from './CoupleAvatarRig';

function avgAngle(a: number, b: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * 0.5;
}

/**
 * Mengelola dua avatar realistis di dalam museum (Diri Sendiri + Pasangan):
 * - Menghitung titik temu genggaman tangan berdasarkan posisi render nyata kedua avatar.
 * - Menampilkan awan pesan lucu saat salah satu melepas genggaman tangan lebih dulu.
 */
export function AvatarPresenceLayer() {
  const hasEntered = useMuseumStore((s) => s.hasEntered);
  const activeRole = useMuseumStore((s) => s.activeRole);
  const activeDisplayName = useMuseumStore((s) => s.activeDisplayName);
  const partnerOnline = useMuseumStore((s) => s.partnerOnline);
  const partnerPoseReady = useMuseumStore((s) => s.partnerPoseReady);
  const partnerDisplayName = useMuseumStore((s) => s.partnerDisplayName);
  const viewMode = useMuseumStore((s) => s.viewMode);
  const focusedFrameIdx = useMuseumStore((s) => s.focusedFrameIdx);
  const handHoldState = useMuseumStore((s) => s.handHoldState);
  const releaseCloudNotice = useMuseumStore((s) => s.releaseCloudNotice);

  const glowRef = useRef<THREE.Sprite | null>(null);
  const meetTarget = useMemo(() => new THREE.Vector3(), []);

  const glowTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 228, 178, 0.75)');
    grad.addColorStop(0.45, 'rgba(235, 186, 112, 0.28)');
    grad.addColorStop(1, 'rgba(235, 186, 112, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  const isHolding = handHoldState === 'connected';
  const partnerRole = activeRole === 'dapa' ? 'najemy' : 'dapa';
  const showSelfAvatar = hasEntered && viewMode === 'third' && focusedFrameIdx === null;

  useFrame(({ clock }) => {
    if (!hasEntered || !partnerOnline || !isHolding || !livePoseRegistry.remote) {
      livePoseRegistry.handMeetActive = false;
      if (glowRef.current) glowRef.current.visible = false;
      return;
    }

    const loc = livePoseRegistry.renderedLocal;
    const rem = livePoseRegistry.renderedRemote || livePoseRegistry.remote;

    const midX = (loc.x + rem.x) * 0.5;
    const midZ = (loc.z + rem.z) * 0.5;
    const sharedYaw = avgAngle(loc.yaw, rem.yaw);
    const fwdX = -Math.sin(sharedYaw);
    const fwdZ = -Math.cos(sharedYaw);

    const isWalking =
      livePoseRegistry.local.isMoving || livePoseRegistry.remote.isMoving;
    const sway = isWalking ? Math.sin(clock.elapsedTime * 7.2) * 0.035 : 0;

    meetTarget.set(
      midX + fwdX * (0.14 + sway),
      0.86 + Math.abs(sway) * 0.2,
      midZ + fwdZ * (0.14 + sway)
    );
    livePoseRegistry.handMeetPoint.copy(meetTarget);
    livePoseRegistry.handMeetActive = true;

    if (glowRef.current) {
      glowRef.current.visible = focusedFrameIdx === null;
      glowRef.current.position.copy(meetTarget);
    }
  });

  if (!hasEntered || !activeRole) return null;

  return (
    <>
      <CoupleAvatarRig
        role={activeRole}
        displayName={activeDisplayName}
        isLocalPlayer
        visible={showSelfAvatar}
        poseSource={() => livePoseRegistry.local}
        handTarget={isHolding ? livePoseRegistry.handMeetPoint : null}
        handHoldActive={isHolding}
        showLabel={false}
        cloudText={
          releaseCloudNotice && releaseCloudNotice.speakerRole === activeRole
            ? releaseCloudNotice.text
            : null
        }
      />

      {partnerOnline && (
        <CoupleAvatarRig
          role={partnerRole}
          displayName={partnerDisplayName}
          isLocalPlayer={false}
          visible={focusedFrameIdx === null}
          poseSource={() => livePoseRegistry.remote}
          poseReady={partnerPoseReady}
          handTarget={isHolding ? livePoseRegistry.handMeetPoint : null}
          handHoldActive={isHolding}
          showLabel
          cloudText={
            releaseCloudNotice && releaseCloudNotice.speakerRole === partnerRole
              ? releaseCloudNotice.text
              : null
          }
        />
      )}

      <sprite ref={glowRef} scale={[0.14, 0.14, 0.14]} visible={false}>
        <spriteMaterial
          map={glowTex}
          transparent
          opacity={0.3}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </>
  );
}
