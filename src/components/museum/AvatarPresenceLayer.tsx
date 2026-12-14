import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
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

  const meetTarget = useMemo(() => new THREE.Vector3(), []);
  const requestPartnerSync = useMuseumStore((s) => s.requestPartnerSync);

  // Selama pasangan sudah online tapi posenya belum diterima, minta kirim ulang tiap 0,5 detik
  useEffect(() => {
    if (!hasEntered || !partnerOnline || partnerPoseReady) return;
    requestPartnerSync();
    const id = window.setInterval(requestPartnerSync, 500);
    return () => window.clearInterval(id);
  }, [hasEntered, partnerOnline, partnerPoseReady, requestPartnerSync]);

  const isHolding = handHoldState === 'connected';
  const partnerRole = activeRole === 'dapa' ? 'najemy' : 'dapa';
  const showSelfAvatar = hasEntered && viewMode === 'third' && focusedFrameIdx === null;

  useFrame(({ clock }) => {
    if (!hasEntered || !partnerOnline || !isHolding || !livePoseRegistry.remote) {
      livePoseRegistry.handMeetActive = false;
      return;
    }

    const loc = livePoseRegistry.renderedLocal;
    const rem = livePoseRegistry.renderedRemote || livePoseRegistry.remote;

    const midX = (loc.x + rem.x) * 0.5;
    const midZ = (loc.z + rem.z) * 0.5;
    const sharedYaw = avgAngle(loc.yaw, rem.yaw);
    const fwdX = -Math.sin(sharedYaw);
    const fwdZ = -Math.cos(sharedYaw);
    const rightX = Math.cos(sharedYaw);
    const rightZ = -Math.sin(sharedYaw);

    const isWalking =
      livePoseRegistry.local.isMoving || livePoseRegistry.remote.isMoving;
    const sway = isWalking
      ? Math.sin(clock.elapsedTime * 6.8) * 0.045
      : Math.sin(clock.elapsedTime * 1.4) * 0.006;

    meetTarget.set(
      midX + rightX * 0.015 + fwdX * (0.09 + sway),
      0.905 + Math.abs(sway) * 0.16,
      midZ + rightZ * 0.015 + fwdZ * (0.09 + sway)
    );
    livePoseRegistry.handMeetPoint.copy(meetTarget);
    livePoseRegistry.handMeetYaw = sharedYaw;
    livePoseRegistry.handMeetActive = true;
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
    </>
  );
}
