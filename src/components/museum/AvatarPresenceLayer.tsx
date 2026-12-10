import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { livePoseRegistry } from '../../lib/livePoseRegistry';
import { CoupleAvatarRig } from './CoupleAvatarRig';

/**
 * Mengelola dua avatar realistis di dalam museum (Diri Sendiri + Pasangan):
 * - Avatar diri tampil penuh saat sudut pandang Third-Person (atau saat Genggam Tangan aktif).
 * - Avatar pasangan selalu tampil begitu partner masuk ke ruang museum.
 * - Menghitung titik temu pergelangan tangan kedua avatar secara real-time saat bergandengan.
 */
export function AvatarPresenceLayer() {
  const hasEntered = useMuseumStore((s) => s.hasEntered);
  const activeRole = useMuseumStore((s) => s.activeRole);
  const activeDisplayName = useMuseumStore((s) => s.activeDisplayName);
  const partnerOnline = useMuseumStore((s) => s.partnerOnline);
  const partnerDisplayName = useMuseumStore((s) => s.partnerDisplayName);
  const viewMode = useMuseumStore((s) => s.viewMode);
  const focusedFrameIdx = useMuseumStore((s) => s.focusedFrameIdx);
  const handHoldState = useMuseumStore((s) => s.handHoldState);

  const glowRef = useRef<THREE.Sprite | null>(null);
  const meetTarget = useMemo(() => new THREE.Vector3(), []);

  const glowTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 228, 178, 0.9)');
    grad.addColorStop(0.45, 'rgba(235, 186, 112, 0.35)');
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

    const loc = livePoseRegistry.local;
    const rem = livePoseRegistry.remote;

    // Titik temu tangan sedikit di depan pinggul kedua pasangan pada ketinggian lengan santai (~0.94m)
    const midX = (loc.x + rem.x) * 0.5;
    const midZ = (loc.z + rem.z) * 0.5;
    const fwdX = -Math.sin(loc.yaw);
    const fwdZ = -Math.cos(loc.yaw);
    const sway = loc.isMoving || rem.isMoving ? Math.sin(clock.elapsedTime * 7.2) * 0.045 : 0;

    meetTarget.set(
      midX + fwdX * (0.14 + sway),
      0.84 + Math.abs(sway) * 0.25,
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
      {/* Avatar Diri Sendiri (terlihat saat Kamera 3rd-Person) */}
      <CoupleAvatarRig
        role={activeRole}
        displayName={activeDisplayName}
        isLocalPlayer
        visible={showSelfAvatar}
        poseSource={() => livePoseRegistry.local}
        handTarget={isHolding ? livePoseRegistry.handMeetPoint : null}
        handHoldActive={isHolding}
        showLabel={false}
      />

      {/* Avatar Pasangan Real-Time */}
      {partnerOnline && (
        <CoupleAvatarRig
          role={partnerRole}
          displayName={partnerDisplayName}
          isLocalPlayer={false}
          visible={focusedFrameIdx === null}
          poseSource={() => livePoseRegistry.remote}
          handTarget={isHolding ? livePoseRegistry.handMeetPoint : null}
          handHoldActive={isHolding}
          showLabel
        />
      )}

      {/* Pendar cahaya senja lembut di titik genggaman tangan */}
      <sprite ref={glowRef} scale={[0.24, 0.24, 0.24]} visible={false}>
        <spriteMaterial
          map={glowTex}
          transparent
          opacity={0.5}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </>
  );
}
