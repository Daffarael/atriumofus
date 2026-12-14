export type StorageMode = 'local' | 'cloud';
export type QualityPreset = 'high' | 'balanced';
export type ControlMode = 'drag' | 'fps';
export type CoupleRole = 'dapa' | 'najemy';
export type CameraViewMode = 'first' | 'third';
export type HandHoldState = 'none' | 'outgoing' | 'incoming' | 'connected';

export interface AccessPassSummary {
  role: CoupleRole;
  display_name: string;
  access_code: string;
}

export interface AccessVerifyResult {
  valid: boolean;
  role: CoupleRole | null;
  displayName: string | null;
}

export interface PartnerPresenceState {
  role: CoupleRole;
  displayName: string;
  sessionId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isMoving: boolean;
  walkingSpeed: number;
  chapterTitle: string;
  focusedFrameIdx: number | null;
  isHoldingHands: boolean;
  isLeading?: boolean;
  sittingBenchId?: string | null;
  sittingYaw?: number;
  partnerRole: CoupleRole | null;
  updatedAt: number;
}

export interface MuseumSettings {
  id: string;
  exhibition_title: string;
  exhibition_subtitle: string;
  foyer_intro: string;
  sender_name: string;
  recipient_name: string;
  finale_letter_title: string;
  finale_letter_body: string;
  audio_url: string | null;
  audio_title: string;
  visitor_passcode: string | null;
  dapa_access_code?: string | null;
  najemy_access_code?: string | null;
  updated_at: string;
}

export interface Chapter {
  id: string;
  title: string;
  subtitle: string;
  sort_order: number;
  created_at?: string;
}

export interface Memory {
  id: string;
  chapter_id: string;
  title: string;
  memory_date: string;
  location: string;
  description: string;
  image_url: string;
  cloudinary_public_id?: string | null;
  aspect_ratio: number; // width / height
  sort_order: number;
  is_featured: boolean;
  created_at?: string;
}

export interface GuestbookEntry {
  id: string;
  author_name: string;
  message: string;
  created_at: string;
}

export interface ExhibitionBundle {
  settings: MuseumSettings;
  chapters: Chapter[];
  memories: Memory[];
  guestbook: GuestbookEntry[];
}

// ------------------------------------------------------------------
// 3D PROCEDURAL LAYOUT TYPES
// ------------------------------------------------------------------

export interface PlacedFrame {
  memory: Memory;
  chapter: Chapter;
  globalIndex: number;
  position: [number, number, number];
  rotationY: number;
  side: 'left' | 'right' | 'finale';
  frameWidth: number;
  frameHeight: number;
  plaquePosition: [number, number, number];
  spotlightPos: [number, number, number];
  focusCameraPos: [number, number, number];
  focusLookAt: [number, number, number];
}

export interface CorridorBay {
  id: string;
  chapterId: string;
  zStart: number; // closer to +Z (entrance side)
  zEnd: number;   // further toward -Z
  zCenter: number;
  bayIndexInChapter: number;
  globalBayIndex: number;
  islandProp: 'none' | 'bench' | 'planter';
  plantVariant: 'potted_01' | 'potted_02' | 'pachira';
}

export interface ArchwayPlacement {
  id: string;
  chapter: Chapter;
  chapterNumber: number;
  zCenter: number;
  isMainEntrance?: boolean;
}

export interface PlacedBench {
  id: string;
  position: [number, number, number];
  rotationY: number;
  hasBackrest?: boolean;
}

export interface WallCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  blocksCamera?: boolean;
  circle?: { x: number; z: number; radius: number };
}

export interface MuseumLayout {
  foyerZStart: number; // +4.0
  foyerZEnd: number;   // -4.0
  bays: CorridorBay[];
  archways: ArchwayPlacement[];
  frames: PlacedFrame[];
  benches: PlacedBench[];
  corridorEndZ: number;
  sanctuaryCenterZ: number;
  sanctuaryZEnd: number;
  letterPedestalPos: [number, number, number];
  featuredFinalePos: [number, number, number] | null;
  colliders: WallCollider[];
  spawnPosition: [number, number, number];
}
