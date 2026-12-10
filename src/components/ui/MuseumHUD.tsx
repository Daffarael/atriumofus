import { useEffect, useRef } from 'react';
import {
  BookHeart,
  Compass,
  Eye,
  Footprints,
  HeartHandshake,
  Map as MapIcon,
  Menu,
  MousePointerClick,
  Music2,
  Pause,
  Pencil,
  Play,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { MobileJoystick } from './MobileJoystick';

const DEFAULT_AUDIO_URL = '/audio/romansa-ke-masa-depan.mp3';
const DEFAULT_AUDIO_CREDIT = 'Glenn Fredly — "Romansa Ke Masa Depan"';

const KEYBOARD_GUIDE: Array<{ keys: string; desc: string }> = [
  { keys: 'W A S D', desc: 'Jalan (Shift lari pelan)' },
  { keys: '↑ ↓ ← →', desc: 'Tengok sekitar' },
  { keys: 'Klik Foto', desc: 'Baca cerita (←/→ pindah)' },
  { keys: 'V', desc: 'Kamera 1st / 3rd Person' },
  { keys: 'H', desc: 'Genggam tangan pasangan' },
  { keys: 'G', desc: 'Samperin pasangan' },
  { keys: 'B', desc: 'Buka Peta Bab' },
  { keys: 'L', desc: 'Surat & Buku Tamu' },
  { keys: 'P / M', desc: 'Play-Jeda / Mute musik' },
  { keys: 'C', desc: 'Mouse Drag / FPS' },
  { keys: 'Q', desc: 'Grafis Balanced / High' },
  { keys: 'Tab / Esc', desc: 'Buka / tutup menu' },
];

export function MuseumHUD({ onOpenCurator }: { onOpenCurator: () => void }) {
  const bundle = useMuseumStore((s) => s.bundle);
  const layout = useMuseumStore((s) => s.layout);
  const hasEntered = useMuseumStore((s) => s.hasEntered);
  const activeRole = useMuseumStore((s) => s.activeRole);
  const partnerOnline = useMuseumStore((s) => s.partnerOnline);
  const partnerDisplayName = useMuseumStore((s) => s.partnerDisplayName);
  const partnerDistance = useMuseumStore((s) => s.partnerDistance);
  const viewMode = useMuseumStore((s) => s.viewMode);
  const controlMode = useMuseumStore((s) => s.controlMode);
  const quality = useMuseumStore((s) => s.quality);
  const handHoldState = useMuseumStore((s) => s.handHoldState);
  const focusedFrameIdx = useMuseumStore((s) => s.focusedFrameIdx);
  const currentChapterId = useMuseumStore((s) => s.currentChapterId);
  const chapterDrawerOpen = useMuseumStore((s) => s.chapterDrawerOpen);
  const letterModalOpen = useMuseumStore((s) => s.letterModalOpen);
  const helpModalOpen = useMuseumStore((s) => s.helpModalOpen);

  const audioPlaying = useMuseumStore((s) => s.audioPlaying);
  const audioMuted = useMuseumStore((s) => s.audioMuted);
  const audioVolume = useMuseumStore((s) => s.audioVolume);

  const toggleViewMode = useMuseumStore((s) => s.toggleViewMode);
  const setControlMode = useMuseumStore((s) => s.setControlMode);
  const setQuality = useMuseumStore((s) => s.setQuality);
  const requestOrAcceptHandHold = useMuseumStore((s) => s.requestOrAcceptHandHold);
  const declineOrReleaseHandHold = useMuseumStore((s) => s.declineOrReleaseHandHold);
  const teleportToPartner = useMuseumStore((s) => s.teleportToPartner);
  const setLetterModalOpen = useMuseumStore((s) => s.setLetterModalOpen);
  const setChapterDrawerOpen = useMuseumStore((s) => s.setChapterDrawerOpen);
  const setHelpModalOpen = useMuseumStore((s) => s.setHelpModalOpen);
  const teleportToChapter = useMuseumStore((s) => s.teleportToChapter);
  const teleportToSanctuary = useMuseumStore((s) => s.teleportToSanctuary);
  const focusFrame = useMuseumStore((s) => s.focusFrame);
  const setAudioPlaying = useMuseumStore((s) => s.setAudioPlaying);
  const toggleAudioMuted = useMuseumStore((s) => s.toggleAudioMuted);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasCustomAudio = Boolean(bundle?.settings.audio_url);
  const audioUrl = bundle?.settings.audio_url || DEFAULT_AUDIO_URL;
  const audioTitle = hasCustomAudio
    ? bundle?.settings.audio_title || DEFAULT_AUDIO_CREDIT
    : DEFAULT_AUDIO_CREDIT;

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    el.volume = audioMuted ? 0 : audioVolume;
    el.muted = audioMuted;

    if (audioPlaying) {
      el.play().catch(() => {
        setAudioPlaying(false);
      });
    } else {
      el.pause();
    }
  }, [audioUrl, audioPlaying, audioMuted, audioVolume, setAudioPlaying]);

  useEffect(() => {
    if (!hasEntered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const st = useMuseumStore.getState();

      if (e.code === 'Tab' || e.code === 'Slash') {
        e.preventDefault();
        if (st.chapterDrawerOpen) st.setChapterDrawerOpen(false);
        if (st.letterModalOpen) st.setLetterModalOpen(false);
        st.setHelpModalOpen(!st.helpModalOpen);
        return;
      }

      if (e.code === 'Escape') {
        if (st.helpModalOpen) {
          e.preventDefault();
          st.setHelpModalOpen(false);
          return;
        }
        if (st.chapterDrawerOpen) {
          e.preventDefault();
          st.setChapterDrawerOpen(false);
          return;
        }
        if (st.letterModalOpen) {
          e.preventDefault();
          st.setLetterModalOpen(false);
          return;
        }
        if (st.focusedFrameIdx === null) {
          e.preventDefault();
          st.setHelpModalOpen(true);
        }
        return;
      }

      if (st.focusedFrameIdx !== null || st.letterModalOpen) return;

      switch (e.code) {
        case 'KeyV':
          e.preventDefault();
          st.toggleViewMode();
          break;
        case 'KeyH': {
          const closeEnough = st.partnerDistance !== null && st.partnerDistance < 2.5;
          if (st.partnerOnline && (st.handHoldState !== 'none' || closeEnough)) {
            e.preventDefault();
            st.requestOrAcceptHandHold();
          }
          break;
        }
        case 'KeyG':
          if (st.partnerOnline) {
            e.preventDefault();
            st.setHelpModalOpen(false);
            st.teleportToPartner();
          }
          break;
        case 'KeyB':
          e.preventDefault();
          st.setHelpModalOpen(false);
          st.setChapterDrawerOpen(!st.chapterDrawerOpen);
          break;
        case 'KeyL':
          e.preventDefault();
          st.setHelpModalOpen(false);
          st.setChapterDrawerOpen(false);
          st.setLetterModalOpen(true);
          break;
        case 'KeyP':
          e.preventDefault();
          st.setAudioPlaying(!st.audioPlaying);
          break;
        case 'KeyM':
          e.preventDefault();
          st.toggleAudioMuted();
          break;
        case 'KeyC':
          e.preventDefault();
          st.setControlMode(st.controlMode === 'drag' ? 'fps' : 'drag');
          break;
        case 'KeyQ':
          e.preventDefault();
          st.setQuality(st.quality === 'balanced' ? 'high' : 'balanced');
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasEntered]);

  if (!hasEntered || !bundle || !layout) return null;

  const expectedPartner = activeRole === 'dapa' ? 'Najemy' : 'Dapa';
  const partnerLabel = partnerDisplayName || expectedPartner;
  const nearPartner = partnerOnline && partnerDistance !== null && partnerDistance < 2.4;

  const activeChapter =
    bundle.chapters.find((c) => c.id === currentChapterId) ||
    (currentChapterId === 'golden-sanctuary'
      ? { title: 'The Golden Sanctuary' }
      : { title: 'Foyer Pembuka' });

  return (
    <>
      <audio ref={audioRef} src={audioUrl} loop preload="metadata" />

      {/* SATU-SATUNYA TOMBOL MENU HAMBURGER (KANAN ATAS) */}
      <div className="pointer-events-none fixed right-3 top-3 sm:right-4 sm:top-4 z-30">
        <button
          type="button"
          onClick={() => setHelpModalOpen(!helpModalOpen)}
          aria-label="Menu dan Petunjuk"
          title="Menu & Petunjuk (Tab)"
          className="pointer-events-auto relative flex size-10 items-center justify-center rounded-full border border-white/20 bg-[#332c27]/78 text-[#f2ece4] shadow-lg backdrop-blur-md hover:border-[#d8b888]/60 hover:bg-[#3f3731]/90 transition"
        >
          <Menu className="size-5" />
          {partnerOnline && (
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-emerald-400 animate-pulse" />
          )}
        </button>
      </div>

      {/* PANEL INTERAKSI GENGGAM TANGAN (HANYA MUNCUL SAAT BERDEKATAN / AKTIF) */}
      {focusedFrameIdx === null &&
        partnerOnline &&
        (handHoldState !== 'none' || nearPartner) && (
          <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 -translate-x-1/2">
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-white/15 bg-[#332c27]/85 px-4 py-2 text-xs text-[#f2ece4] shadow-xl backdrop-blur-md">
              <HeartHandshake className="size-4 text-[#dfc08d]" />
              {handHoldState === 'incoming' ? (
                <>
                  <span>
                    <strong>{partnerLabel}</strong> mengulurkan tangan — genggam tangan?
                  </span>
                  <button
                    type="button"
                    onClick={requestOrAcceptHandHold}
                    className="rounded-full bg-[#d8b888] px-3 py-1 font-semibold text-[#231d18] hover:bg-[#e5ca9e] transition"
                  >
                    Terima (H)
                  </button>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-white/15 px-2.5 py-1 text-[#d5cdc3] hover:bg-white/10"
                  >
                    Nanti
                  </button>
                </>
              ) : handHoldState === 'outgoing' ? (
                <>
                  <span>Menunggu {partnerLabel} menyambut tanganmu...</span>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-white/15 px-2.5 py-0.5 text-[#d5cdc3] hover:bg-white/10"
                  >
                    Batal
                  </button>
                </>
              ) : handHoldState === 'connected' ? (
                <>
                  <span className="font-medium text-[#f2e2c7]">
                    Sedang bergandengan tangan bersama {partnerLabel}
                  </span>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[#f2ece4] hover:bg-white/18 transition"
                  >
                    Lepas (H)
                  </button>
                </>
              ) : (
                <>
                  <span>Kamu berada di sebelah {partnerLabel}</span>
                  <button
                    type="button"
                    onClick={requestOrAcceptHandHold}
                    className="rounded-full bg-[#d8b888] px-3 py-1 font-semibold text-[#231d18] hover:bg-[#e5ca9e] transition"
                  >
                    Genggam Tangan (H)
                  </button>
                </>
              )}
            </div>
          </div>
        )}

      {/* VIRTUAL JOYSTICK KHUSUS LAYAR SENTUH / HP */}
      {focusedFrameIdx === null && <MobileJoystick />}

      {/* MODAL MENU UTAMA: FROSTED MID-TONE STONE GLASS (TIDAK TERLALU TERANG & TIDAK GELAP) */}
      {helpModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 backdrop-blur-xs p-4"
          onClick={() => setHelpModalOpen(false)}
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-xl flex-col rounded-2xl border border-white/15 bg-[#332c27]/90 text-[#f1ece4] shadow-2xl backdrop-blur-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-widest text-[#d8b888]">
                  {activeChapter.title}
                </p>
                <h2 className="font-serif-editorial text-2xl font-semibold text-[#faf6f0]">
                  Menu &amp; Petunjuk
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                aria-label="Tutup menu"
                className="rounded-full p-1.5 text-[#c7bfb5] hover:bg-white/10 hover:text-white transition"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-4 space-y-4">
              {/* Baris 1: Status Pasangan & Navigasi */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-white/[0.06] px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`size-2 rounded-full shrink-0 ${
                        partnerOnline ? 'bg-emerald-400 animate-pulse' : 'bg-white/30'
                      }`}
                    />
                    <span className="truncate text-[#e8e1d7]">
                      {partnerOnline ? `${partnerLabel} Online` : `Menunggu ${partnerLabel}`}
                    </span>
                  </div>
                  {partnerOnline && (
                    <button
                      type="button"
                      onClick={() => {
                        setHelpModalOpen(false);
                        teleportToPartner();
                      }}
                      className="ml-2 shrink-0 inline-flex items-center gap-1 rounded-md bg-[#d8b888]/20 px-2 py-0.5 text-[11px] font-medium text-[#edd3a8] hover:bg-[#d8b888]/30"
                    >
                      <Footprints className="size-3" />
                      (G)
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setHelpModalOpen(false);
                    setChapterDrawerOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.06] px-3 py-2 font-medium text-[#f1ece4] hover:bg-white/[0.11] transition"
                >
                  <MapIcon className="size-3.5 text-[#d8b888]" />
                  Peta Bab (B)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHelpModalOpen(false);
                    setLetterModalOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.06] px-3 py-2 font-medium text-[#f1ece4] hover:bg-white/[0.11] transition"
                >
                  <BookHeart className="size-3.5 text-[#d8b888]" />
                  Surat &amp; Tamu (L)
                </button>
              </div>

              {/* Baris 2: Pengaturan */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={toggleViewMode}
                  className="flex items-center justify-between rounded-xl bg-white/[0.06] px-3 py-2 hover:bg-white/[0.11] transition"
                >
                  <span className="inline-flex items-center gap-2 text-[#e8e1d7]">
                    {viewMode === 'third' ? (
                      <User className="size-3.5 text-[#d8b888]" />
                    ) : (
                      <Eye className="size-3.5 text-[#d8b888]" />
                    )}
                    {viewMode === 'third' ? '3rd Person' : '1st Person'}
                  </span>
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#e5cba1]">
                    V
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setControlMode(controlMode === 'drag' ? 'fps' : 'drag')}
                  className="flex items-center justify-between rounded-xl bg-white/[0.06] px-3 py-2 hover:bg-white/[0.11] transition"
                >
                  <span className="inline-flex items-center gap-2 text-[#e8e1d7]">
                    <MousePointerClick className="size-3.5 text-[#d8b888]" />
                    Mouse: {controlMode === 'drag' ? 'Drag' : 'FPS'}
                  </span>
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#e5cba1]">
                    C
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setQuality(quality === 'balanced' ? 'high' : 'balanced')}
                  className="flex items-center justify-between rounded-xl bg-white/[0.06] px-3 py-2 hover:bg-white/[0.11] transition"
                >
                  <span className="inline-flex items-center gap-2 text-[#e8e1d7]">
                    <Sparkles className="size-3.5 text-[#d8b888]" />
                    Grafis: {quality === 'high' ? 'High' : 'Balanced'}
                  </span>
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#e5cba1]">
                    Q
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHelpModalOpen(false);
                    onOpenCurator();
                  }}
                  className="flex items-center justify-between rounded-xl bg-[#d8b888]/16 px-3 py-2 text-[#f2dcb8] hover:bg-[#d8b888]/25 transition"
                >
                  <span className="inline-flex items-center gap-2 font-medium">
                    <Pencil className="size-3.5 text-[#d8b888]" />
                    Editor Kenangan
                  </span>
                  <span className="text-[11px] text-[#d8b888]">→</span>
                </button>
              </div>

              {/* Baris 3: Musik & Kredit Lagu */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Music2 className="size-3.5 text-[#d8b888] shrink-0" />
                  <span className="truncate font-medium text-[#f1ece4]">{audioTitle}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAudioPlaying(!audioPlaying)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[#f1ece4] hover:bg-white/15 transition"
                  >
                    {audioPlaying ? <Pause className="size-3" /> : <Play className="size-3" />}
                    <span>{audioPlaying ? 'Jeda' : 'Putar'} (P)</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleAudioMuted}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[#d5cdc3] hover:bg-white/15 transition"
                  >
                    {audioMuted ? <VolumeX className="size-3" /> : <Volume2 className="size-3" />}
                    <span>{audioMuted ? 'Unmute' : 'Mute'} (M)</span>
                  </button>
                </div>
              </div>

              {/* Baris 4: Daftar Keyboard Rapi Tanpa Kotak Berlapis */}
              <div className="rounded-xl bg-white/[0.04] px-3.5 py-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                  {KEYBOARD_GUIDE.map((item) => (
                    <div
                      key={item.keys}
                      className="flex items-center justify-between gap-2 py-0.5 text-xs"
                    >
                      <span className="text-[#cfc7bd]">{item.desc}</span>
                      <kbd className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#ead0a6]">
                        {item.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER PETA RUANGAN & DAFTAR KENANGAN */}
      {chapterDrawerOpen && (
        <div className="fixed inset-0 z-40 flex bg-black/35 backdrop-blur-xs">
          <aside className="flex h-dvh w-full max-w-sm flex-col border-r border-white/12 bg-[#332c27]/94 text-[#f1ece4] shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2">
                <Compass className="size-4 text-[#d8b888]" />
                <h2 className="font-serif-editorial text-2xl font-semibold text-[#faf6f0]">
                  Peta Pameran
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setChapterDrawerOpen(false)}
                aria-label="Tutup peta"
                className="rounded-full p-1.5 text-[#c7bfb5] hover:bg-white/10"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <button
                type="button"
                onClick={() => teleportToChapter('foyer-reset')}
                className="w-full rounded-xl bg-white/[0.06] px-4 py-2.5 text-left text-xs font-medium text-[#f1ece4] hover:bg-white/[0.11] transition"
              >
                ↺ Kembali ke Pintu Masuk (Foyer Utama)
              </button>

              {bundle.chapters
                .slice()
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((chap) => {
                  const chapFrames = layout.frames.filter((f) => f.chapter.id === chap.id);
                  return (
                    <div key={chap.id} className="space-y-2">
                      <button
                        type="button"
                        onClick={() => teleportToChapter(chap.id)}
                        className="flex w-full items-center justify-between rounded-lg bg-white/[0.06] px-3.5 py-2 text-left hover:bg-white/[0.11] transition"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#f3e4cb]">{chap.title}</div>
                          <div className="text-[11px] text-[#bdb4a9]">{chap.subtitle}</div>
                        </div>
                        <span className="text-[11px] text-[#d8b888] shrink-0">Kunjungi →</span>
                      </button>

                      <div className="space-y-1 pl-2">
                        {chapFrames.map((f) => {
                          const fIdx = layout.frames.findIndex((x) => x.memory.id === f.memory.id);
                          return (
                            <button
                              key={f.memory.id}
                              type="button"
                              onClick={() => {
                                setChapterDrawerOpen(false);
                                focusFrame(fIdx);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs text-[#dfd8ce] hover:bg-white/[0.08] transition"
                            >
                              <span className="truncate">
                                <span className="font-mono-plaque text-[#d8b888] mr-1.5">
                                  {String(f.globalIndex).padStart(2, '0')}
                                </span>
                                {f.memory.title}
                              </span>
                              <span className="text-[10px] text-[#a99f94] ml-2 shrink-0">
                                {f.memory.memory_date}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

              <button
                type="button"
                onClick={teleportToSanctuary}
                className="flex w-full items-center justify-between rounded-xl bg-[#d8b888]/18 px-4 py-3 text-left hover:bg-[#d8b888]/28 transition"
              >
                <div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#f5e3c3]">
                    <Sparkles className="size-4 text-[#d8b888]" />
                    The Golden Sanctuary (Ruang Akhir)
                  </div>
                  <div className="text-[11px] text-[#d5c8b4]">
                    Surat Penutup &amp; Buku Tamu Kenangan
                  </div>
                </div>
                <span className="text-xs text-[#f5e3c3]">Masuk →</span>
              </button>
            </div>
          </aside>
          <div className="flex-1" onClick={() => setChapterDrawerOpen(false)} />
        </div>
      )}
    </>
  );
}
