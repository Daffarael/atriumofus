import * as THREE from 'three';

export interface LiveAvatarPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  isMoving: boolean;
  walkingSpeed: number;
  isHoldingHands: boolean;
  isLeading: boolean;
  updatedAt: number;
}

/**
 * Penyimpanan koordinat 60 FPS di luar state React/Zustand agar gerakan avatar diri
 * maupun pasangan selalu mulus tanpa membebani re-render UI DOM.
 */
export const livePoseRegistry = {
  local: {
    x: 0,
    y: 0,
    z: 2.4,
    yaw: Math.PI, // menghadap -Z saat awal? Di avatar +Z model menghadap ke depan (yaw PI -> melihat -Z)
    isMoving: false,
    walkingSpeed: 0,
    isHoldingHands: false,
    isLeading: false,
    updatedAt: 0,
  } as LiveAvatarPose,

  remote: null as LiveAvatarPose | null,

  // Titik pertemuan telapak tangan saat menggenggam tangan untuk efek cahaya halus
  handMeetPoint: new THREE.Vector3(),
  handMeetActive: false,
};
