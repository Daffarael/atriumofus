import { create } from 'zustand';
import { getActiveStorageMode } from '../config/env';
import { livePoseRegistry } from '../lib/livePoseRegistry';
import { generateMuseumLayout } from '../lib/museumLayoutGenerator';
import { MuseumRealtimeManager, type RealtimeEventType } from '../lib/realtimeSync';
import { getMuseumRepository } from '../lib/repository';
import { generateId } from '../lib/utils';
import type {
  CameraViewMode,
  Chapter,
  ControlMode,
  CoupleRole,
  ExhibitionBundle,
  GuestbookEntry,
  HandHoldState,
  Memory,
  MuseumLayout,
  MuseumSettings,
  PartnerPresenceState,
  QualityPreset,
  StorageMode,
} from '../types/museum';

export const SEAT_KISS_DURATION_MS = 3600;

export interface SeatAction {
  kind: 'massage' | 'kiss';
  by: CoupleRole;
  startedAt: number;
}

interface TeleportCommand {
  position: [number, number, number];
  lookAt: [number, number, number];
  nonce: number;
}

interface MuseumStoreState {
  storageMode: StorageMode;
  loading: boolean;
  error: string | null;
  bundle: ExhibitionBundle | null;
  layout: MuseumLayout | null;

  // Visitor & Experience state
  hasEntered: boolean;
  passcodeUnlocked: boolean;
  curatorUnlocked: boolean;
  activeRole: CoupleRole | null;
  activeDisplayName: string;
  sessionId: string;
  kickedReason: string | null;
  occupiedRoles: Record<CoupleRole, { sessionId: string; displayName: string; chapterTitle: string } | null>;
  partnerOnline: boolean;
  partnerPoseReady: boolean;
  partnerDisplayName: string;
  partnerChapterTitle: string;
  partnerDistance: number | null;
  viewMode: CameraViewMode;
  handHoldState: HandHoldState;
  handHoldStyle: 'hand' | 'arm';
  handConnectedAt: number;
  handLeadTimestamp: number;
  sittingBenchId: string | null;
  sittingYaw: number;
  sittingStartedAt: number;
  seatAction: SeatAction | null;
  watchTogetherBy: string | null;
  releaseCloudNotice: { text: string; speakerRole: CoupleRole; nonce: number } | null;

  quality: QualityPreset;
  controlMode: ControlMode;
  focusedFrameIdx: number | null;
  isGuidedTour: boolean;
  letterModalOpen: boolean;
  chapterDrawerOpen: boolean;
  helpModalOpen: boolean;

  // Real-time mobile touch & teleport channels (mutasi cepat di ref/state)
  joystickVector: { x: number; y: number };
  pendingLookDelta: { dx: number; dy: number };
  teleportCommand: TeleportCommand | null;
  currentChapterId: string | null;
  currentProgressZ: number;

  // Audio player state
  audioPlaying: boolean;
  audioMuted: boolean;
  audioVolume: number;

  // Actions
  initLoad: () => Promise<void>;
  verifyAndUnlockCode: (
    code: string,
    forceTakeover?: boolean
  ) => Promise<{ ok: boolean; status: 'ok' | 'curator' | 'invalid' | 'occupied'; role?: CoupleRole; displayName?: string; message?: string }>;
  signOutCurator: () => Promise<void>;
  enterMuseum: () => Promise<void>;
  switchAccountGate: () => void;
  unlockPasscode: () => void;
  setQuality: (q: QualityPreset) => void;
  setControlMode: (m: ControlMode) => void;
  setViewMode: (v: CameraViewMode) => void;
  toggleViewMode: () => void;
  requestOrAcceptHandHold: () => void;
  declineOrReleaseHandHold: () => void;
  sitOnBench: (benchId: string) => void;
  standFromBench: (fromRemote?: boolean) => void;
  triggerSeatAction: (kind: 'massage' | 'kiss') => void;
  clearReleaseCloudNotice: () => void;
  teleportToPartner: () => void;
  setPartnerDistance: (d: number | null) => void;
  requestPartnerSync: () => void;
  publishLocalPose: (
    pose: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      isMoving: boolean;
      walkingSpeed: number;
      isLeading: boolean;
      sittingBenchId?: string | null;
      sittingYaw?: number;
    },
    force?: boolean
  ) => void;
  focusFrame: (idx: number | null, fromRemoteSync?: boolean) => void;
  nextFrame: () => void;
  prevFrame: () => void;
  toggleGuidedTour: () => void;
  stopGuidedTour: () => void;
  setLetterModalOpen: (v: boolean) => void;
  setChapterDrawerOpen: (v: boolean) => void;
  setHelpModalOpen: (v: boolean) => void;
  setJoystickVector: (x: number, y: number) => void;
  addLookDelta: (dx: number, dy: number) => void;
  consumeLookDelta: () => { dx: number; dy: number };
  teleportTo: (position: [number, number, number], lookAt: [number, number, number]) => void;
  teleportToChapter: (chapterId: string) => void;
  teleportToSanctuary: () => void;
  setPlayerTelemetry: (z: number) => void;

  setAudioPlaying: (v: boolean) => void;
  toggleAudioMuted: () => void;
  setAudioVolume: (v: number) => void;

  // CRUD sync actions (used both in Guestbook & Curator Studio)
  saveSettings: (patch: Partial<MuseumSettings>) => Promise<void>;
  createChapter: (input: Omit<Chapter, 'id' | 'created_at'>) => Promise<Chapter>;
  updateChapter: (id: string, patch: Partial<Chapter>) => Promise<void>;
  deleteChapter: (id: string) => Promise<void>;
  createMemory: (input: Omit<Memory, 'id' | 'created_at'>) => Promise<Memory>;
  updateMemory: (id: string, patch: Partial<Memory>) => Promise<void>;
  deleteMemory: (id: string) => Promise<void>;
  submitGuestbook: (authorName: string, message: string) => Promise<GuestbookEntry>;
  deleteGuestbook: (id: string) => Promise<void>;
  importFullBundle: (bundle: ExhibitionBundle) => Promise<void>;
  resetPlaceholder: () => Promise<void>;
}

function buildReleaseCloudNotice(releasedBy: CoupleRole) {
  if (releasedBy === 'dapa') {
    return {
      text: 'gamau abaang genggam tangan dedeee lagii?',
      speakerRole: 'najemy' as CoupleRole,
      nonce: Date.now(),
    };
  }
  return {
    text: 'gamau dedeee genggam tangan abangg lagiii?',
    speakerRole: 'dapa' as CoupleRole,
    nonce: Date.now(),
  };
}

let realtimeMgr: MuseumRealtimeManager | null = null;

function ensureRealtimeManager(set: any, get: () => MuseumStoreState): MuseumRealtimeManager {
  if (realtimeMgr) return realtimeMgr;

  realtimeMgr = new MuseumRealtimeManager({
    onPresenceChange: (occupied) => {
      const nextOccupied: Record<
        CoupleRole,
        { sessionId: string; displayName: string; chapterTitle: string } | null
      > = {
        dapa: occupied.get('dapa') || null,
        najemy: occupied.get('najemy') || null,
      };
      const myRole = get().activeRole;
      const partnerRole: CoupleRole | null = myRole
        ? myRole === 'dapa'
          ? 'najemy'
          : 'dapa'
        : null;
      const partnerInfo = partnerRole ? nextOccupied[partnerRole] : null;
      const wasOnline = get().partnerOnline;

      if (!partnerInfo && wasOnline) {
        livePoseRegistry.remote = null;
        livePoseRegistry.lockedRemote = null;
        livePoseRegistry.renderedRemote = null;
        livePoseRegistry.handHoldStyle = 'hand';
        livePoseRegistry.handLocked = false;
        livePoseRegistry.handMeetActive = false;
      }

      set({
        occupiedRoles: nextOccupied,
        partnerOnline: Boolean(partnerInfo),
        partnerPoseReady: partnerInfo ? get().partnerPoseReady : false,
        partnerDisplayName: partnerInfo?.displayName || (partnerRole === 'dapa' ? 'Dapa' : 'Najemy'),
        partnerChapterTitle: partnerInfo?.chapterTitle || '',
        ...(partnerInfo
          ? {}
          : {
              handHoldState: 'none' as HandHoldState,
              handHoldStyle: 'hand' as const,
              handConnectedAt: 0,
              partnerDistance: null,
              watchTogetherBy: null,
            }),
      });

      if (!wasOnline && Boolean(partnerInfo) && get().hasEntered) {
        const loc = livePoseRegistry.local;
        get().publishLocalPose(
          {
            x: loc.x,
            y: loc.y,
            z: loc.z,
            yaw: loc.yaw,
            isMoving: loc.isMoving,
            walkingSpeed: loc.walkingSpeed,
            isLeading: loc.isLeading,
          },
          true
        );
      }
    },

    onPartnerPose: (pose: PartnerPresenceState) => {
      const myRole = get().activeRole;
      if (!myRole || pose.role === myRole) return;

      livePoseRegistry.remote = {
        x: pose.x,
        y: pose.y,
        z: pose.z,
        yaw: pose.yaw,
        isMoving: pose.isMoving,
        walkingSpeed: pose.walkingSpeed,
        isHoldingHands: pose.isHoldingHands,
        isLeading: Boolean(pose.isLeading),
        sittingBenchId: pose.sittingBenchId ?? null,
        sittingYaw: pose.sittingYaw ?? pose.yaw,
        updatedAt: Date.now(),
      };

      const cur = get();
      if (cur.handHoldState === 'connected' && pose.isLeading) {
        const recentlyClaimedLocal = Date.now() - livePoseRegistry.localLeadClaimedAt < 800;
        const dapaPriorityTie =
          myRole === 'najemy' && pose.isMoving && livePoseRegistry.local.isMoving;
        if (!recentlyClaimedLocal || dapaPriorityTie) {
          livePoseRegistry.handLeaderRole = pose.role;
        }
      }

      if (
        !cur.partnerOnline ||
        !cur.partnerPoseReady ||
        cur.partnerChapterTitle !== pose.chapterTitle ||
        cur.partnerDisplayName !== pose.displayName
      ) {
        set({
          partnerOnline: true,
          partnerPoseReady: true,
          partnerChapterTitle: pose.chapterTitle,
          partnerDisplayName: pose.displayName,
        });
      }
    },

    onChannelReady: () => {
      const st = get();
      if (st.hasEntered && st.activeRole) {
        realtimeMgr?.sendEvent('sync_request', {});
        const loc = livePoseRegistry.local;
        st.publishLocalPose(
          {
            x: loc.x,
            y: loc.y,
            z: loc.z,
            yaw: loc.yaw,
            isMoving: loc.isMoving,
            walkingSpeed: loc.walkingSpeed,
            isLeading: loc.isLeading,
          },
          true
        );
      }
    },

    onEvent: (fromRole: CoupleRole, type: RealtimeEventType, payload: Record<string, any>) => {
      const state = get();
      if (type === 'sync_request') {
        // Pasangan baru masuk dan menunggu posisi kita: balas langsung tanpa menunggu heartbeat
        if (state.hasEntered && state.activeRole && fromRole !== state.activeRole) {
          const loc = livePoseRegistry.local;
          state.publishLocalPose(
            {
              x: loc.x,
              y: loc.y,
              z: loc.z,
              yaw: loc.yaw,
              isMoving: loc.isMoving,
              walkingSpeed: loc.walkingSpeed,
              isLeading: loc.isLeading,
            },
            true
          );
        }
        return;
      }
      if (type === 'session_takeover') {
        if (
          state.activeRole &&
          payload.targetRole === state.activeRole &&
          payload.newSessionId !== state.sessionId
        ) {
          realtimeMgr?.leaveRoom();
          livePoseRegistry.remote = null;
          livePoseRegistry.lockedRemote = null;
          livePoseRegistry.handLocked = false;
          livePoseRegistry.handMeetActive = false;
          set({
            hasEntered: false,
            passcodeUnlocked: false,
            activeRole: null,
            handHoldState: 'none',
            partnerOnline: false,
            focusedFrameIdx: null,
            kickedReason: 'Sesi akun Anda baru saja diambil alih oleh jendela atau laptop lain.',
          });
        }
        return;
      }

      if (!state.activeRole || fromRole === state.activeRole) return;

      if (type === 'hand_request' || type === 'hand_accept') {
        const leader = (payload.leaderRole as CoupleRole) || fromRole;
        const nextStyle: 'hand' | 'arm' = payload.style === 'arm' ? 'arm' : 'hand';
        livePoseRegistry.handLeaderRole = leader;
        livePoseRegistry.handHoldStyle = nextStyle;
        set({
          handHoldState: 'connected',
          handHoldStyle: nextStyle,
          viewMode: 'third',
          releaseCloudNotice: null,
        });
      } else if (type === 'hand_release') {
        livePoseRegistry.handMeetActive = false;
        livePoseRegistry.handLocked = false;
        livePoseRegistry.lockedRemote = null;
        livePoseRegistry.handHoldStyle = 'hand';
        const releaser = payload.releasedBy as CoupleRole | undefined;
        const cloud =
          state.handHoldState === 'connected' && (releaser === 'dapa' || releaser === 'najemy')
            ? buildReleaseCloudNotice(releaser)
            : state.releaseCloudNotice;
        set({
          handHoldState: 'none',
          handHoldStyle: 'hand',
          handConnectedAt: 0,
          watchTogetherBy: null,
          releaseCloudNotice: cloud,
        });
      } else if (type === 'focus_memory') {
        if (state.handHoldState === 'connected' && typeof payload.idx === 'number') {
          set({
            focusedFrameIdx: payload.idx,
            letterModalOpen: false,
            isGuidedTour: false,
            watchTogetherBy: state.partnerDisplayName,
          });
        }
      } else if (type === 'close_memory') {
        if (state.handHoldState === 'connected') {
          set({ focusedFrameIdx: null, watchTogetherBy: null });
        }
      } else if (type === 'sit_bench') {
        if (typeof payload.benchId === 'string') {
          const seatYaw = typeof payload.seatYaw === 'number' ? payload.seatYaw : 0;
          livePoseRegistry.local.sittingBenchId = payload.benchId;
          livePoseRegistry.local.sittingYaw = seatYaw;
          set({
            sittingBenchId: payload.benchId,
            sittingYaw: seatYaw,
            sittingStartedAt: Date.now(),
            viewMode: 'third',
            focusedFrameIdx: null,
          });
        }
      } else if (type === 'stand_bench') {
        if (state.sittingBenchId && (!payload.benchId || payload.benchId === state.sittingBenchId)) {
          get().standFromBench(true);
        }
      } else if (type === 'seat_action') {
        if (state.sittingBenchId) {
          if (payload.kind === 'massage_stop') {
            if (state.seatAction?.kind === 'massage') set({ seatAction: null });
          } else if (payload.kind === 'massage' || payload.kind === 'kiss') {
            set({
              seatAction: { kind: payload.kind, by: fromRole, startedAt: Date.now() },
            });
          }
        }
      }
    },
  });

  realtimeMgr.startObserver();
  return realtimeMgr;
}

export const useMuseumStore = create<MuseumStoreState>((set, get) => ({
  storageMode: getActiveStorageMode(),
  loading: true,
  error: null,
  bundle: null,
  layout: null,

  hasEntered: false,
  passcodeUnlocked: false,
  curatorUnlocked: false,
  activeRole: null,
  activeDisplayName: 'Pengunjung',
  sessionId: generateId('sess'),
  kickedReason: null,
  occupiedRoles: { dapa: null, najemy: null },
  partnerOnline: false,
  partnerPoseReady: false,
  partnerDisplayName: 'Najemy',
  partnerChapterTitle: '',
  partnerDistance: null,
  viewMode: 'first',
  handHoldState: 'none',
  handHoldStyle: 'hand',
  handConnectedAt: 0,
  handLeadTimestamp: 0,
  sittingBenchId: null,
  sittingYaw: 0,
  sittingStartedAt: 0,
  seatAction: null,
  watchTogetherBy: null,
  releaseCloudNotice: null,

  quality: 'balanced',
  controlMode: 'drag', // Default ramah semua pengguna (kursor terlihat + klik & geser)
  focusedFrameIdx: null,
  isGuidedTour: false,
  letterModalOpen: false,
  chapterDrawerOpen: false,
  helpModalOpen: false,

  joystickVector: { x: 0, y: 0 },
  pendingLookDelta: { dx: 0, dy: 0 },
  teleportCommand: null,
  currentChapterId: null,
  currentProgressZ: 2.4,

  audioPlaying: false,
  audioMuted: false,
  audioVolume: 0.42,

  initLoad: async () => {
    set({ loading: true, error: null });
    ensureRealtimeManager(set, get);
    try {
      const repo = getMuseumRepository();
      const [bundle, adminEmail] = await Promise.all([
        repo.loadExhibition(),
        repo.getCurrentAdminEmail().catch(() => null),
      ]);
      const layout = generateMuseumLayout(bundle.chapters, bundle.memories);
      set({
        bundle,
        layout,
        loading: false,
        passcodeUnlocked: false,
        curatorUnlocked: Boolean(adminEmail),
        currentChapterId: bundle.chapters[0]?.id ?? null,
      });
    } catch (err: any) {
      set({
        loading: false,
        error: err?.message || 'Gagal memuat data pameran museum.',
      });
    }
  },

  verifyAndUnlockCode: async (code, forceTakeover = false) => {
    const repo = getMuseumRepository();
    if (code.trim() === 'dapanajemy3015') {
      await repo.signInCuratorWithCode(code.trim());
      set({ curatorUnlocked: true, kickedReason: null });
      return { ok: true, status: 'curator' };
    }
    const res = await repo.verifyGalleryCode(code);
    if (!res.valid || !res.role) {
      return {
        ok: false,
        status: 'invalid',
        message: 'Kode masuk tidak cocok. Pastikan kamu memakai kode Dapa atau Najemy.',
      };
    }

    const mgr = ensureRealtimeManager(set, get);
    const existing = get().occupiedRoles[res.role];
    const mySess = get().sessionId;

    if (existing && existing.sessionId !== mySess && !forceTakeover) {
      return {
        ok: false,
        status: 'occupied',
        role: res.role,
        displayName: res.displayName || (res.role === 'dapa' ? 'Dapa' : 'Najemy'),
        message: `Sesi untuk ${res.displayName} saat ini sedang aktif di tab/laptop lain (maksimal 1 koneksi per orang).`,
      };
    }

    if (existing && existing.sessionId !== mySess && forceTakeover) {
      mgr.sendEvent(
        'session_takeover',
        { targetRole: res.role, newSessionId: mySess },
        res.role
      );
    }

    const partnerRole: CoupleRole = res.role === 'dapa' ? 'najemy' : 'dapa';
    const partnerSlot = get().occupiedRoles[partnerRole];

    set({
      passcodeUnlocked: true,
      activeRole: res.role,
      activeDisplayName: res.displayName || (res.role === 'dapa' ? 'Dapa' : 'Najemy'),
      kickedReason: null,
      partnerOnline: Boolean(partnerSlot),
      partnerDisplayName: partnerSlot?.displayName || (partnerRole === 'dapa' ? 'Dapa' : 'Najemy'),
      partnerChapterTitle: partnerSlot?.chapterTitle || '',
    });

    return {
      ok: true,
      status: 'ok',
      role: res.role,
      displayName: res.displayName || undefined,
    };
  },

  signOutCurator: async () => {
    const repo = getMuseumRepository();
    await repo.signOutAdmin();
    set({ curatorUnlocked: false });
  },

  enterMuseum: async () => {
    const { bundle, activeRole, activeDisplayName, sessionId, currentChapterId } = get();
    if (!activeRole) return;
    const mgr = ensureRealtimeManager(set, get);
    const chapTitle =
      bundle?.chapters.find((c) => c.id === currentChapterId)?.title || 'Foyer Pembuka';

    await mgr.enterRoom({
      role: activeRole,
      displayName: activeDisplayName,
      sessionId,
      chapterTitle: chapTitle,
    });

    // Spawn agak berdampingan kalau masuk berdua agar tidak bertumpuk tepat di satu titik
    const spawnX = activeRole === 'dapa' ? -0.55 : 0.55;
    livePoseRegistry.local = {
      x: spawnX,
      y: 0,
      z: 2.4,
      yaw: 0,
      isMoving: false,
      walkingSpeed: 0,
      isHoldingHands: false,
      isLeading: false,
      updatedAt: Date.now(),
    };
    livePoseRegistry.renderedLocal = { x: spawnX, z: 2.4, yaw: 0 };

    set({
      hasEntered: true,
      audioPlaying: Boolean(bundle?.settings.audio_url || '/audio/romansa-ke-masa-depan.mp3'),
      teleportCommand: {
        position: [spawnX, 1.65, 2.4],
        lookAt: [0, 1.65, -4],
        nonce: Date.now(),
      },
    });

    get().publishLocalPose(
      {
        x: spawnX,
        y: 0,
        z: 2.4,
        yaw: 0,
        isMoving: false,
        walkingSpeed: 0,
        isLeading: false,
      },
      true
    );
    realtimeMgr?.sendEvent('sync_request', {});
  },

  switchAccountGate: () => {
    realtimeMgr?.leaveRoom();
    livePoseRegistry.remote = null;
    livePoseRegistry.lockedRemote = null;
    livePoseRegistry.renderedRemote = null;
    livePoseRegistry.handHoldStyle = 'hand';
    livePoseRegistry.handLocked = false;
    livePoseRegistry.handMeetActive = false;
    set({
      hasEntered: false,
      passcodeUnlocked: false,
      activeRole: null,
      handHoldState: 'none',
      handHoldStyle: 'hand',
      handConnectedAt: 0,
      sittingBenchId: null,
      sittingStartedAt: 0,
      seatAction: null,
      partnerOnline: false,
      partnerPoseReady: false,
      partnerDistance: null,
      focusedFrameIdx: null,
      watchTogetherBy: null,
    });
  },

  unlockPasscode: () => set({ passcodeUnlocked: true }),
  setQuality: (quality) => set({ quality }),
  setControlMode: (controlMode) => set({ controlMode }),
  setViewMode: (viewMode) => set({ viewMode }),
  toggleViewMode: () =>
    set((s) => ({ viewMode: s.viewMode === 'first' ? 'third' : 'first' })),

  requestOrAcceptHandHold: () => {
    const { partnerOnline, handHoldState, handHoldStyle, handConnectedAt, activeRole } = get();
    if (!partnerOnline || !activeRole) return;
    const now = Date.now();

    if (handHoldState !== 'connected') {
      // Klik H pertama saat belum gandengan -> mulai gandengan tangan biasa ('hand')
      livePoseRegistry.handLeaderRole = activeRole;
      livePoseRegistry.handHoldStyle = 'hand';
      livePoseRegistry.localLeadClaimedAt = now;
      set({
        handHoldState: 'connected',
        handHoldStyle: 'hand',
        handConnectedAt: now,
        viewMode: 'third',
        releaseCloudNotice: null,
      });
      realtimeMgr?.sendEvent('hand_accept', { leaderRole: activeRole, style: 'hand' });
      return;
    }

    // Jika klik H kedua kali secara cepat (< 420 ms) tepat setelah mulai gandengan -> upgrade ke gandeng lengan ('arm')!
    if (handHoldStyle === 'hand' && handConnectedAt > 0 && now - handConnectedAt < 420) {
      livePoseRegistry.handHoldStyle = 'arm';
      set({
        handHoldStyle: 'arm',
        handConnectedAt: 0,
        viewMode: 'third',
        releaseCloudNotice: null,
      });
      realtimeMgr?.sendEvent('hand_accept', {
        leaderRole: livePoseRegistry.handLeaderRole,
        style: 'arm',
      });
      return;
    }

    // Klik H saat sudah bergandengan -> lepas genggaman + tampilkan awan pesan
    livePoseRegistry.handMeetActive = false;
    livePoseRegistry.handLocked = false;
    livePoseRegistry.lockedRemote = null;
    livePoseRegistry.handHoldStyle = 'hand';
    const cloud = buildReleaseCloudNotice(activeRole);
    set({
      handHoldState: 'none',
      handHoldStyle: 'hand',
      handConnectedAt: 0,
      sittingBenchId: null,
      sittingStartedAt: 0,
      watchTogetherBy: null,
      releaseCloudNotice: cloud,
    });
    realtimeMgr?.sendEvent('hand_release', { releasedBy: activeRole });
  },

  declineOrReleaseHandHold: () => {
    const { handHoldState, activeRole } = get();
    livePoseRegistry.handMeetActive = false;
    livePoseRegistry.handLocked = false;
    livePoseRegistry.lockedRemote = null;
    livePoseRegistry.handHoldStyle = 'hand';
    if (handHoldState === 'connected' && activeRole) {
      const cloud = buildReleaseCloudNotice(activeRole);
      set({
        handHoldState: 'none',
        handHoldStyle: 'hand',
        handConnectedAt: 0,
        watchTogetherBy: null,
        releaseCloudNotice: cloud,
      });
      realtimeMgr?.sendEvent('hand_release', { releasedBy: activeRole });
    } else {
      set({ handHoldState: 'none', handHoldStyle: 'hand', handConnectedAt: 0, watchTogetherBy: null });
      realtimeMgr?.sendEvent('hand_release', {});
    }
  },

  clearReleaseCloudNotice: () => set({ releaseCloudNotice: null }),

  sitOnBench: (benchId: string) => {
    const { layout, activeRole, sittingBenchId, partnerOnline, handHoldState, partnerDistance } =
      get();
    if (!layout || !activeRole) return;
    if (sittingBenchId === benchId) {
      get().standFromBench(false);
      return;
    }
    const bench = layout.benches.find((b) => b.id === benchId);
    if (!bench) return;

    let seatYaw = bench.rotationY;
    if (!bench.hasBackrest) {
      // Pada bangku galeri tanpa sandaran, cek apakah ada foto di kedua dinding pada Z tersebut
      const leftFrame = layout.frames.find(
        (f) => f.side === 'left' && Math.abs(f.position[2] - bench.position[2]) < 1.2
      );
      const rightFrame = layout.frames.find(
        (f) => f.side === 'right' && Math.abs(f.position[2] - bench.position[2]) < 1.2
      );
      if (leftFrame && rightFrame) {
        seatYaw = Math.sin(livePoseRegistry.local.yaw) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    }

    const now = Date.now();
    livePoseRegistry.local.sittingBenchId = bench.id;
    livePoseRegistry.local.sittingYaw = seatYaw;

    set({
      sittingBenchId: bench.id,
      sittingYaw: seatYaw,
      sittingStartedAt: now,
      viewMode: 'third',
      focusedFrameIdx: null,
      helpModalOpen: false,
      chapterDrawerOpen: false,
    });

    if (
      partnerOnline &&
      (handHoldState === 'connected' || (partnerDistance !== null && partnerDistance < 6.5))
    ) {
      realtimeMgr?.sendEvent('sit_bench', { benchId: bench.id, seatYaw });
    }
  },

  standFromBench: (fromRemote = false) => {
    const { sittingBenchId, partnerOnline, handHoldState } = get();
    if (!sittingBenchId) return;
    const partnerSameBench =
      livePoseRegistry.remote?.sittingBenchId === sittingBenchId || handHoldState === 'connected';

    livePoseRegistry.local.sittingBenchId = null;
    set({ sittingBenchId: null, sittingStartedAt: 0, seatAction: null });

    if (!fromRemote && partnerOnline && partnerSameBench) {
      realtimeMgr?.sendEvent('stand_bench', { benchId: sittingBenchId });
    }
  },

  triggerSeatAction: (kind) => {
    const { sittingBenchId, activeRole, partnerOnline, seatAction } = get();
    if (!sittingBenchId || !activeRole || !partnerOnline) return;
    const remote = livePoseRegistry.remote;
    const remoteSeatedHere =
      remote?.sittingBenchId === sittingBenchId ||
      livePoseRegistry.lockedRemote?.sittingBenchId === sittingBenchId;
    if (!remoteSeatedHere) return;

    if (kind === 'massage') {
      // Pijat tangan hanya bisa dilakukan Dapa; tekan lagi untuk berhenti
      if (activeRole !== 'dapa') return;
      if (seatAction?.kind === 'massage') {
        set({ seatAction: null });
        realtimeMgr?.sendEvent('seat_action', { kind: 'massage_stop' });
        return;
      }
      set({ seatAction: { kind: 'massage', by: activeRole, startedAt: Date.now() } });
      realtimeMgr?.sendEvent('seat_action', { kind: 'massage' });
      return;
    }

    if (seatAction?.kind === 'kiss' && Date.now() - seatAction.startedAt < SEAT_KISS_DURATION_MS) {
      return;
    }
    set({ seatAction: { kind: 'kiss', by: activeRole, startedAt: Date.now() } });
    realtimeMgr?.sendEvent('seat_action', { kind: 'kiss' });
  },

  teleportToPartner: () => {
    const remote = livePoseRegistry.remote;
    if (!remote) return;
    const role = get().activeRole;
    const sideOffset = role === 'dapa' ? -0.95 : 0.95;
    const rightX = Math.cos(remote.yaw);
    const rightZ = -Math.sin(remote.yaw);
    const destX = remote.x + rightX * sideOffset;
    const destZ = remote.z + rightZ * sideOffset;
    get().teleportTo([destX, 1.65, destZ], [remote.x, 1.55, remote.z]);
  },

  setPartnerDistance: (partnerDistance) => {
    if (get().partnerDistance !== partnerDistance) {
      set({ partnerDistance });
    }
  },

  requestPartnerSync: () => {
    realtimeMgr?.sendEvent('sync_request', {});
  },

  publishLocalPose: (pose, force = false) => {
    const { activeRole, activeDisplayName, sessionId, bundle, currentChapterId, focusedFrameIdx, handHoldState } =
      get();
    if (!activeRole || !realtimeMgr) return;

    const chapterTitle =
      bundle?.chapters.find((c) => c.id === currentChapterId)?.title ||
      (currentChapterId === 'golden-sanctuary' ? 'The Golden Sanctuary' : 'Foyer Pembuka');

    realtimeMgr.updateChapterPresence(chapterTitle);
    realtimeMgr.sendPose(
      {
        role: activeRole,
        displayName: activeDisplayName,
        sessionId,
        x: Number(pose.x.toFixed(3)),
        y: Number(pose.y.toFixed(3)),
        z: Number(pose.z.toFixed(3)),
        yaw: Number(pose.yaw.toFixed(4)),
        isMoving: pose.isMoving,
        walkingSpeed: pose.walkingSpeed,
        chapterTitle,
        focusedFrameIdx,
        isHoldingHands: handHoldState === 'connected',
        isLeading: pose.isLeading,
        sittingBenchId: pose.sittingBenchId ?? get().sittingBenchId,
        sittingYaw: pose.sittingYaw ?? get().sittingYaw,
        partnerRole: activeRole === 'dapa' ? 'najemy' : 'dapa',
        updatedAt: Date.now(),
      },
      force
    );
  },

  focusFrame: (idx, fromRemoteSync = false) => {
    const { handHoldState, isGuidedTour } = get();
    set({
      focusedFrameIdx: idx,
      isGuidedTour: idx === null ? false : isGuidedTour,
      letterModalOpen: false,
      watchTogetherBy: fromRemoteSync ? get().watchTogetherBy : null,
    });
    if (!fromRemoteSync && handHoldState === 'connected') {
      if (idx !== null) {
        realtimeMgr?.sendEvent('focus_memory', { idx });
      } else {
        realtimeMgr?.sendEvent('close_memory', {});
      }
    }
  },

  nextFrame: () => {
    const { layout, focusedFrameIdx } = get();
    if (!layout || layout.frames.length === 0) return;
    if (focusedFrameIdx === null) {
      get().focusFrame(0);
    } else if (focusedFrameIdx + 1 < layout.frames.length) {
      get().focusFrame(focusedFrameIdx + 1);
    } else {
      // Selesai foto terakhir -> arahkan langsung ke Golden Sanctuary!
      get().focusFrame(null);
      set({ isGuidedTour: false });
      get().teleportToSanctuary();
    }
  },

  prevFrame: () => {
    const { layout, focusedFrameIdx } = get();
    if (!layout || layout.frames.length === 0) return;
    if (focusedFrameIdx === null) {
      get().focusFrame(layout.frames.length - 1);
    } else if (focusedFrameIdx > 0) {
      get().focusFrame(focusedFrameIdx - 1);
    }
  },

  toggleGuidedTour: () => {
    const { isGuidedTour, layout } = get();
    if (!layout || layout.frames.length === 0) return;
    if (!isGuidedTour) {
      set({
        isGuidedTour: true,
        focusedFrameIdx: get().focusedFrameIdx ?? 0,
        chapterDrawerOpen: false,
        letterModalOpen: false,
      });
    } else {
      set({ isGuidedTour: false });
    }
  },

  stopGuidedTour: () => set({ isGuidedTour: false }),
  setLetterModalOpen: (v) => set({ letterModalOpen: v, focusedFrameIdx: v ? null : get().focusedFrameIdx, isGuidedTour: false }),
  setChapterDrawerOpen: (v) => set({ chapterDrawerOpen: v }),
  setHelpModalOpen: (v) => set({ helpModalOpen: v }),

  setJoystickVector: (x, y) => set({ joystickVector: { x, y } }),
  addLookDelta: (dx, dy) =>
    set((s) => ({
      pendingLookDelta: {
        dx: s.pendingLookDelta.dx + dx,
        dy: s.pendingLookDelta.dy + dy,
      },
    })),
  consumeLookDelta: () => {
    const d = get().pendingLookDelta;
    if (d.dx !== 0 || d.dy !== 0) {
      set({ pendingLookDelta: { dx: 0, dy: 0 } });
    }
    return d;
  },

  teleportTo: (position, lookAt) => {
    livePoseRegistry.local.sittingBenchId = null;
    set({
      sittingBenchId: null,
      sittingStartedAt: 0,
      seatAction: null,
      focusedFrameIdx: null,
      isGuidedTour: false,
      chapterDrawerOpen: false,
      letterModalOpen: false,
      teleportCommand: { position, lookAt, nonce: Date.now() },
    });
  },

  teleportToChapter: (chapterId) => {
    const { layout } = get();
    if (!layout) return;
    const arch = layout.archways.find((a) => a.chapter.id === chapterId);
    if (!arch) {
      get().teleportTo([0, 1.65, 2.4], [0, 1.65, -4]);
      return;
    }
    const zSpot = arch.zCenter + 2.2;
    get().teleportTo([0, 1.65, zSpot], [0, 1.65, arch.zCenter - 5]);
  },

  teleportToSanctuary: () => {
    const { layout } = get();
    if (!layout) return;
    const targetZ = layout.corridorEndZ - 2.0;
    get().teleportTo(
      [1.85, 1.65, targetZ],
      [-0.2, 1.65, layout.sanctuaryCenterZ - 1.5]
    );
  },

  setPlayerTelemetry: (z) => {
    const { layout } = get();
    if (!layout) return;
    let activeChap: string | null = layout.archways[0]?.chapter.id ?? null;
    for (const arch of layout.archways) {
      if (z <= arch.zCenter + 0.5) {
        activeChap = arch.chapter.id;
      }
    }
    set({ currentProgressZ: z, currentChapterId: activeChap });
  },

  setAudioPlaying: (v) => set({ audioPlaying: v }),
  toggleAudioMuted: () => set((s) => ({ audioMuted: !s.audioMuted })),
  setAudioVolume: (v) => set({ audioVolume: Math.max(0, Math.min(1, v)) }),

  saveSettings: async (patch) => {
    const repo = getMuseumRepository();
    const updated = await repo.saveSettings(patch);
    const prev = get().bundle;
    if (prev) {
      const nextBundle = { ...prev, settings: updated };
      set({ bundle: nextBundle });
    }
  },

  createChapter: async (input) => {
    const repo = getMuseumRepository();
    const created = await repo.createChapter(input);
    const prev = get().bundle;
    if (prev) {
      const chapters = [...prev.chapters, created].sort((a, b) => a.sort_order - b.sort_order);
      const nextBundle = { ...prev, chapters };
      set({
        bundle: nextBundle,
        layout: generateMuseumLayout(chapters, nextBundle.memories),
      });
    }
    return created;
  },

  updateChapter: async (id, patch) => {
    const repo = getMuseumRepository();
    const updated = await repo.updateChapter(id, patch);
    const prev = get().bundle;
    if (prev) {
      const chapters = prev.chapters
        .map((c) => (c.id === id ? updated : c))
        .sort((a, b) => a.sort_order - b.sort_order);
      const nextBundle = { ...prev, chapters };
      set({
        bundle: nextBundle,
        layout: generateMuseumLayout(chapters, nextBundle.memories),
      });
    }
  },

  deleteChapter: async (id) => {
    const repo = getMuseumRepository();
    await repo.deleteChapter(id);
    const prev = get().bundle;
    if (prev) {
      const chapters = prev.chapters.filter((c) => c.id !== id);
      const memories = prev.memories.filter((m) => m.chapter_id !== id);
      const nextBundle = { ...prev, chapters, memories };
      set({
        bundle: nextBundle,
        layout: generateMuseumLayout(chapters, memories),
      });
    }
  },

  createMemory: async (input) => {
    const repo = getMuseumRepository();
    const created = await repo.createMemory(input);
    const prev = get().bundle;
    if (prev) {
      const memories = [...prev.memories, created].sort((a, b) => a.sort_order - b.sort_order);
      const nextBundle = { ...prev, memories };
      set({
        bundle: nextBundle,
        layout: generateMuseumLayout(nextBundle.chapters, memories),
      });
    }
    return created;
  },

  updateMemory: async (id, patch) => {
    const repo = getMuseumRepository();
    const updated = await repo.updateMemory(id, patch);
    const prev = get().bundle;
    if (prev) {
      const memories = prev.memories
        .map((m) => (m.id === id ? updated : m))
        .sort((a, b) => a.sort_order - b.sort_order);
      const nextBundle = { ...prev, memories };
      set({
        bundle: nextBundle,
        layout: generateMuseumLayout(nextBundle.chapters, memories),
      });
    }
  },

  deleteMemory: async (id) => {
    const repo = getMuseumRepository();
    await repo.deleteMemory(id);
    const prev = get().bundle;
    if (prev) {
      const memories = prev.memories.filter((m) => m.id !== id);
      const nextBundle = { ...prev, memories };
      set({
        bundle: nextBundle,
        layout: generateMuseumLayout(nextBundle.chapters, memories),
        focusedFrameIdx: null,
      });
    }
  },

  submitGuestbook: async (authorName, message) => {
    const repo = getMuseumRepository();
    const entry = await repo.addGuestbookEntry(authorName, message);
    const prev = get().bundle;
    if (prev) {
      set({ bundle: { ...prev, guestbook: [entry, ...prev.guestbook] } });
    }
    return entry;
  },

  deleteGuestbook: async (id) => {
    const repo = getMuseumRepository();
    await repo.deleteGuestbookEntry(id);
    const prev = get().bundle;
    if (prev) {
      set({
        bundle: {
          ...prev,
          guestbook: prev.guestbook.filter((g) => g.id !== id),
        },
      });
    }
  },

  importFullBundle: async (bundle) => {
    const repo = getMuseumRepository();
    const saved = await repo.importBundle(bundle);
    set({
      bundle: saved,
      layout: generateMuseumLayout(saved.chapters, saved.memories),
    });
  },

  resetPlaceholder: async () => {
    const repo = getMuseumRepository();
    const seed = await repo.resetToPlaceholder();
    set({
      bundle: seed,
      layout: generateMuseumLayout(seed.chapters, seed.memories),
      focusedFrameIdx: null,
    });
  },
}));
