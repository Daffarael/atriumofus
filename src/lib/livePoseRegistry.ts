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
  sittingBenchId?: string | null;
  sittingYaw?: number;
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
    yaw: 0,
    isMoving: false,
    walkingSpeed: 0,
    isHoldingHands: false,
    isLeading: false,
    sittingBenchId: null,
    sittingYaw: 0,
    updatedAt: 0,
  } as LiveAvatarPose,

  remote: null as LiveAvatarPose | null,
  lockedRemote: null as LiveAvatarPose | null,

  renderedLocal: { x: 0, z: 2.4, yaw: 0 },
  renderedRemote: null as { x: number; z: number; yaw: number } | null,

  // Status penguncian pasangan saat bergandengan tangan (0-lag coupled pair)
  handLeaderRole: 'dapa' as 'dapa' | 'najemy',
  handHoldStyle: 'hand' as 'hand' | 'arm',
  localLeadClaimedAt: 0,
  handLocked: false,

  // Titik pertemuan telapak tangan / manset lengan Dapa saat menggenggam
  handMeetPoint: new THREE.Vector3(),
  dapaArmCuffPoint: new THREE.Vector3(),
  handMeetYaw: 0,
  handMeetActive: false,

  // Titik referensi tubuh Najemy saat duduk berdua (dipakai Dapa untuk merangkul bahu & memijit tangan)
  najemyHand: new THREE.Vector3(),
  najemyRightShoulder: new THREE.Vector3(),
  najemyRightElbow: new THREE.Vector3(),
  najemySeatRefsAt: 0,
};
