import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { CoupleRole, PartnerPresenceState } from '../types/museum';
import { getMuseumRepository } from './repository';
import { CloudMuseumRepository } from './repository/cloudAdapter';

export type RealtimeEventType =
  | 'hand_request'
  | 'hand_accept'
  | 'hand_release'
  | 'focus_memory'
  | 'close_memory'
  | 'session_takeover'
  | 'sync_request'
  | 'sit_bench'
  | 'stand_bench'
  | 'seat_action';

export interface RealtimeCallbacks {
  onPresenceChange: (occupied: Map<CoupleRole, { sessionId: string; displayName: string; chapterTitle: string }>) => void;
  onPartnerPose: (pose: PartnerPresenceState) => void;
  onEvent: (fromRole: CoupleRole, type: RealtimeEventType, payload: Record<string, any>) => void;
  onChannelReady?: () => void;
}

interface LocalBroadcastMessage {
  kind: 'hello' | 'heartbeat' | 'pose' | 'bye' | 'event';
  sessionId: string;
  role?: CoupleRole;
  displayName?: string;
  chapterTitle?: string;
  pose?: PartnerPresenceState;
  eventType?: RealtimeEventType;
  payload?: Record<string, any>;
}

const CHANNEL_NAME = 'atrium-couple-room-v1';

/**
 * Pengelola sinkronisasi 2 orang (Dapa & Najemy):
 * - Mode Lokal: memakai BroadcastChannel antartab browser agar langsung bisa dites berdua di laptop!
 * - Mode Online: memakai Supabase Realtime (Presence + Broadcast) agar bisa bertemu jarak jauh dari laptop masing-masing!
 */
export class MuseumRealtimeManager {
  private callbacks: RealtimeCallbacks;
  private localChannel: BroadcastChannel | null = null;
  private supaChannel: RealtimeChannel | null = null;
  private heartbeatTimer: number | null = null;
  private occupiedMap = new Map<
    CoupleRole,
    { sessionId: string; displayName: string; chapterTitle: string; seenAt: number }
  >();
  private mySession: {
    role: CoupleRole;
    displayName: string;
    sessionId: string;
    chapterTitle: string;
  } | null = null;
  private lastPoseSentAt = 0;
  private initialized = false;
  private supaSubscribed = false;
  private supabase: SupabaseClient | null = null;
  private myObserverId = `obs-${Math.random().toString(36).slice(2, 10)}`;

  constructor(callbacks: RealtimeCallbacks) {
    this.callbacks = callbacks;
  }

  startObserver() {
    if (this.initialized) return;
    this.initialized = true;

    const repo = getMuseumRepository();
    if (repo instanceof CloudMuseumRepository) {
      this.supabase = repo.getSupabaseClient();
      this.initSupabaseChannel();
    } else {
      this.initLocalBroadcastChannel();
    }
  }

  private emitOccupied() {
    const clean = new Map<
      CoupleRole,
      { sessionId: string; displayName: string; chapterTitle: string }
    >();
    const now = Date.now();
    for (const [role, info] of this.occupiedMap.entries()) {
      // Untuk BroadcastChannel lokal, buang sesi yang heartbeat-nya mati > 3.5 detik
      if (!this.supabase && now - info.seenAt > 3600) {
        this.occupiedMap.delete(role);
        continue;
      }
      clean.set(role, {
        sessionId: info.sessionId,
        displayName: info.displayName,
        chapterTitle: info.chapterTitle,
      });
    }
    this.callbacks.onPresenceChange(clean);
  }

  private initLocalBroadcastChannel() {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL_NAME);
    this.localChannel = ch;

    ch.onmessage = (e: MessageEvent<LocalBroadcastMessage>) => {
      const msg = e.data;
      if (!msg || msg.sessionId === this.myObserverId) return;
      if (this.mySession && msg.sessionId === this.mySession.sessionId) return;

      if (msg.kind === 'hello' || msg.kind === 'heartbeat') {
        if (msg.role) {
          this.occupiedMap.set(msg.role, {
            sessionId: msg.sessionId,
            displayName: msg.displayName || (msg.role === 'dapa' ? 'Dapa' : 'Najemy'),
            chapterTitle: msg.chapterTitle || 'Foyer Pembuka',
            seenAt: Date.now(),
          });
          this.emitOccupied();
        }
        // Balas agar tab baru langsung tahu siapa saja yang sudah di dalam
        if (msg.kind === 'hello' && this.mySession) {
          ch.postMessage({
            kind: 'heartbeat',
            sessionId: this.mySession.sessionId,
            role: this.mySession.role,
            displayName: this.mySession.displayName,
            chapterTitle: this.mySession.chapterTitle,
          } satisfies LocalBroadcastMessage);
        }
      } else if (msg.kind === 'bye') {
        if (msg.role) {
          const cur = this.occupiedMap.get(msg.role);
          if (cur && cur.sessionId === msg.sessionId) {
            this.occupiedMap.delete(msg.role);
            this.emitOccupied();
          }
        }
      } else if (msg.kind === 'pose' && msg.pose) {
        if (msg.pose.role) {
          this.occupiedMap.set(msg.pose.role, {
            sessionId: msg.sessionId,
            displayName: msg.pose.displayName,
            chapterTitle: msg.pose.chapterTitle,
            seenAt: Date.now(),
          });
        }
        this.callbacks.onPartnerPose(msg.pose);
      } else if (msg.kind === 'event' && msg.role && msg.eventType) {
        this.callbacks.onEvent(msg.role, msg.eventType, msg.payload || {});
      }
    };

    // Minta tab yang aktif segera lapor
    ch.postMessage({ kind: 'hello', sessionId: this.myObserverId } satisfies LocalBroadcastMessage);

    this.heartbeatTimer = window.setInterval(() => {
      if (this.mySession) {
        this.occupiedMap.set(this.mySession.role, {
          sessionId: this.mySession.sessionId,
          displayName: this.mySession.displayName,
          chapterTitle: this.mySession.chapterTitle,
          seenAt: Date.now(),
        });
        ch.postMessage({
          kind: 'heartbeat',
          sessionId: this.mySession.sessionId,
          role: this.mySession.role,
          displayName: this.mySession.displayName,
          chapterTitle: this.mySession.chapterTitle,
        } satisfies LocalBroadcastMessage);
      }
      this.emitOccupied();
    }, 1000);

    window.addEventListener('beforeunload', this.handleBeforeUnload);
  }

  private handleBeforeUnload = () => {
    this.leaveRoom();
  };

  private initSupabaseChannel() {
    if (!this.supabase) return;
    const ch = this.supabase.channel(CHANNEL_NAME, {
      config: {
        presence: { key: this.myObserverId },
        broadcast: { self: false },
      },
    });
    this.supaChannel = ch;
    this.supaSubscribed = false;

    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState<{
        role: CoupleRole;
        sessionId: string;
        displayName: string;
        chapterTitle: string;
      }>();
      this.occupiedMap.clear();
      Object.values(state).forEach((entries) => {
        for (const item of entries) {
          if (item.role === 'dapa' || item.role === 'najemy') {
            this.occupiedMap.set(item.role, {
              sessionId: item.sessionId,
              displayName: item.displayName,
              chapterTitle: item.chapterTitle || 'Foyer Pembuka',
              seenAt: Date.now(),
            });
          }
        }
      });
      this.emitOccupied();
    });

    ch.on('broadcast', { event: 'pose' }, ({ payload }) => {
      if (!payload) return;
      const pose = payload as PartnerPresenceState;
      if (this.mySession && pose.sessionId === this.mySession.sessionId) return;
      this.callbacks.onPartnerPose(pose);
    });

    ch.on('broadcast', { event: 'museum_event' }, ({ payload }) => {
      if (!payload) return;
      const { fromRole, type, data } = payload as {
        fromRole: CoupleRole;
        type: RealtimeEventType;
        data: Record<string, any>;
      };
      this.callbacks.onEvent(fromRole, type, data || {});
    });

    ch.subscribe(async (status) => {
      this.supaSubscribed = status === 'SUBSCRIBED';
      if (status === 'SUBSCRIBED') {
        if (this.mySession) {
          await ch
            .track({
              role: this.mySession.role,
              sessionId: this.mySession.sessionId,
              displayName: this.mySession.displayName,
              chapterTitle: this.mySession.chapterTitle,
            })
            .catch(() => {});
        }
        this.callbacks.onChannelReady?.();
      }
    });
  }

  async enterRoom(session: {
    role: CoupleRole;
    displayName: string;
    sessionId: string;
    chapterTitle: string;
  }): Promise<void> {
    this.startObserver();
    this.mySession = session;
    this.occupiedMap.set(session.role, {
      sessionId: session.sessionId,
      displayName: session.displayName,
      chapterTitle: session.chapterTitle,
      seenAt: Date.now(),
    });
    this.emitOccupied();

    if (this.localChannel) {
      this.localChannel.postMessage({
        kind: 'hello',
        sessionId: session.sessionId,
        role: session.role,
        displayName: session.displayName,
        chapterTitle: session.chapterTitle,
      } satisfies LocalBroadcastMessage);
    }

    if (this.supaChannel && this.supaSubscribed) {
      await this.supaChannel
        .track({
          role: session.role,
          sessionId: session.sessionId,
          displayName: session.displayName,
          chapterTitle: session.chapterTitle,
        })
        .catch(() => {});
    }
  }

  updateChapterPresence(chapterTitle: string) {
    if (!this.mySession) return;
    if (this.mySession.chapterTitle === chapterTitle) return;
    this.mySession.chapterTitle = chapterTitle;
    if (this.supaChannel && this.supaSubscribed) {
      this.supaChannel
        .track({
          role: this.mySession.role,
          sessionId: this.mySession.sessionId,
          displayName: this.mySession.displayName,
          chapterTitle,
        })
        .catch(() => {});
    }
  }

  sendPose(pose: PartnerPresenceState, force = false) {
    const now = performance.now();
    if (!force && now - this.lastPoseSentAt < 45) return;
    this.lastPoseSentAt = now;

    if (this.localChannel) {
      this.localChannel.postMessage({
        kind: 'pose',
        sessionId: pose.sessionId,
        pose,
      } satisfies LocalBroadcastMessage);
    }
    if (this.supaChannel && this.supaSubscribed) {
      this.supaChannel
        .send({
          type: 'broadcast',
          event: 'pose',
          payload: pose,
        })
        .catch(() => {});
    }
  }

  sendEvent(type: RealtimeEventType, payload: Record<string, any> = {}, overrideRole?: CoupleRole) {
    const role = overrideRole || this.mySession?.role;
    const sessionId = this.mySession?.sessionId || this.myObserverId;
    if (!role) return;

    if (this.localChannel) {
      this.localChannel.postMessage({
        kind: 'event',
        sessionId,
        role,
        eventType: type,
        payload,
      } satisfies LocalBroadcastMessage);
    }
    if (this.supaChannel) {
      this.supaChannel
        .send({
          type: 'broadcast',
          event: 'museum_event',
          payload: { fromRole: role, type, data: payload },
        })
        .catch(() => {});
    }
  }

  leaveRoom() {
    if (!this.mySession) return;
    const closing = this.mySession;
    this.mySession = null;

    const cur = this.occupiedMap.get(closing.role);
    if (cur && cur.sessionId === closing.sessionId) {
      this.occupiedMap.delete(closing.role);
      this.emitOccupied();
    }

    if (this.localChannel) {
      this.localChannel.postMessage({
        kind: 'bye',
        sessionId: closing.sessionId,
        role: closing.role,
      } satisfies LocalBroadcastMessage);
    }
    if (this.supaChannel) {
      this.supaChannel.untrack().catch(() => {});
    }
  }

  destroy() {
    this.leaveRoom();
    if (this.heartbeatTimer) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
    this.localChannel?.close();
    this.localChannel = null;
    if (this.supaChannel && this.supabase) {
      this.supabase.removeChannel(this.supaChannel).catch(() => {});
      this.supaChannel = null;
    }
    this.supaSubscribed = false;
    this.initialized = false;
  }
}
