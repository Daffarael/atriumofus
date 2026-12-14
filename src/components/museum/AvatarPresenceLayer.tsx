import { useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { livePoseRegistry } from '../../lib/livePoseRegistry';
import { CoupleAvatarRig } from './CoupleAvatarRig';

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
  const sittingBenchId = useMuseumStore((s) => s.sittingBenchId);
  const releaseCloudNotice = useMuseumStore((s) => s.releaseCloudNotice);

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

  useFrame(() => {
    if (!hasEntered || !partnerOnline || (!isHolding && !sittingBenchId)) {
      livePoseRegistry.handMeetActive = false;
      livePoseRegistry.handLocked = false;
      livePoseRegistry.lockedRemote = null;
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
          poseSource={() =>
            (isHolding || Boolean(sittingBenchId)) && livePoseRegistry.lockedRemote
              ? livePoseRegistry.lockedRemote
              : livePoseRegistry.remote
          }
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
