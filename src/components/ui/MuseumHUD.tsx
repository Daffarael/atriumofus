import { useEffect, useRef } from 'react';
import {
  BookHeart,
  Compass,
  Eye,
  Footprints,
  HeartHandshake,
  Keyboard,
  Map as MapIcon,
  Menu,
  MousePointerClick,
  Music2,
  Pause,
  Pencil,
  Play,
  SlidersHorizontal,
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
  { keys: 'W A S D', desc: 'Berjalan (tahan Shift untuk lari pelan)' },
  { keys: '↑ ↓ ← → / Mouse', desc: 'Menengok & mengarahkan pandangan' },
  { keys: 'Klik Foto', desc: 'Baca cerita kenangan (← / → pindah, Esc tutup)' },
  { keys: 'V', desc: 'Ganti kamera 1st Person ↔ 3rd Person' },
  { keys: 'H', desc: 'Genggam / lepas tangan pasangan (saat berdekatan)' },
  { keys: 'G', desc: 'Samperin posisi pasangan yang sedang online' },
  { keys: 'B', desc: 'Buka / tutup Peta Bab & Daftar Kenangan' },
  { keys: 'L', desc: 'Buka Surat Penutup & Buku Tamu' },
  { keys: 'P / M', desc: 'Putar-jeda musik / bisukan suara' },
  { keys: 'C', desc: 'Ganti kontrol mouse (Drag ↔ FPS)' },
  { keys: 'Q', desc: 'Ganti kualitas grafis (Balanced ↔ High)' },
  { keys: 'Tab / Esc', desc: 'Buka / tutup Menu & Petunjuk ini' },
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

  // Pintasan keyboard global untuk seluruh kontrol & pengaturan museum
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
          className="pointer-events-auto relative flex size-10 items-center justify-center rounded-full border border-[#dfd5c5] bg-[#fbf8f3]/92 text-[#2b2219] shadow-md backdrop-blur-md hover:border-[#b98c4b] hover:bg-white transition"
        >
          <Menu className="size-5" />
          {partnerOnline && (
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-emerald-500 animate-pulse" />
          )}
        </button>
      </div>

      {/* PANEL INTERAKSI GENGGAM TANGAN (HANYA MUNCUL SAAT BERDEKATAN / AKTIF) */}
      {focusedFrameIdx === null &&
        partnerOnline &&
        (handHoldState !== 'none' || nearPartner) && (
          <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 -translate-x-1/2">
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-[#dfd5c5] bg-[#fbf8f3]/95 px-4 py-2 text-xs text-[#2b2219] shadow-xl backdrop-blur-md">
              <HeartHandshake className="size-4 text-[#9c7338]" />
              {handHoldState === 'incoming' ? (
                <>
                  <span>
                    <strong>{partnerLabel}</strong> mengulurkan tangan — genggam tangan?
                  </span>
                  <button
                    type="button"
                    onClick={requestOrAcceptHandHold}
                    className="rounded-full bg-[#2b2219] px-3 py-1 font-semibold text-[#fbf8f3] hover:bg-[#3f3326] transition"
                  >
                    Terima (H)
                  </button>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-[#d6cab7] px-2.5 py-1 text-[#6b5e4f] hover:bg-[#efe8dc]"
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
                    className="rounded-full border border-[#d6cab7] px-2.5 py-0.5 text-[#6b5e4f] hover:bg-[#efe8dc]"
                  >
                    Batal
                  </button>
                </>
              ) : handHoldState === 'connected' ? (
                <>
                  <span className="font-medium text-[#2b2219]">
                    Sedang bergandengan tangan bersama {partnerLabel}
                  </span>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-[#d6cab7] bg-[#f2ece2] px-3 py-1 text-[#2b2219] hover:bg-[#e7decf] transition"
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
                    className="rounded-full bg-[#2b2219] px-3 py-1 font-semibold text-[#fbf8f3] hover:bg-[#3f3326] transition"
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

      {/* MODAL MENU UTAMA, PENGATURAN & PETUNJUK KEYBOARD (CLEAN LIGHT GALLERY) */}
      {helpModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#1c1610]/40 backdrop-blur-sm p-4"
          onClick={() => setHelpModalOpen(false)}
        >
          <div
            className="flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-2xl border border-[#e3dacb] bg-[#fbf8f3] text-[#241d17] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#e8dfd1] bg-white px-5 py-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-widest text-[#9c7338]">
                  {activeChapter.title}
                </p>
                <h2 className="font-serif-editorial text-2xl font-semibold text-[#241d17]">
                  Menu &amp; Petunjuk Museum
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                aria-label="Tutup menu"
                className="rounded-full p-1.5 text-[#756758] hover:bg-[#f0e9dd] hover:text-[#241d17] transition"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-5">
              {/* Status Pasangan & Navigasi Cepat */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-center justify-between rounded-xl border border-[#e5dccd] bg-white px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`size-2.5 rounded-full ${
                        partnerOnline ? 'bg-emerald-500 animate-pulse' : 'bg-[#c5b9a6]'
                      }`}
                    />
                    <span className="text-[#241d17] font-medium">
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
                      className="inline-flex items-center gap-1 rounded-lg bg-[#9c7338]/12 px-2.5 py-1 text-[11px] font-semibold text-[#855f29] hover:bg-[#9c7338]/20 transition"
                    >
                      <Footprints className="size-3" />
                      Samperin (G)
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHelpModalOpen(false);
                      setChapterDrawerOpen(true);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#e5dccd] bg-white px-3 py-2.5 text-xs font-medium text-[#241d17] hover:border-[#b98c4b] transition"
                  >
                    <MapIcon className="size-3.5 text-[#9c7338]" />
                    Peta Bab (B)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHelpModalOpen(false);
                      setLetterModalOpen(true);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#e5dccd] bg-white px-3 py-2.5 text-xs font-medium text-[#241d17] hover:border-[#b98c4b] transition"
                  >
                    <BookHeart className="size-3.5 text-[#9c7338]" />
                    Surat &amp; Tamu (L)
                  </button>
                </div>
              </div>

              {/* Pengaturan Cepat */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8c6b3b]">
                  <SlidersHorizontal className="size-3.5" />
                  <span>Pengaturan (Klik atau Tekan Tombol Keyboard)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={toggleViewMode}
                    className="flex items-center justify-between rounded-xl border border-[#e5dccd] bg-white px-3.5 py-2.5 text-[#241d17] hover:border-[#b98c4b] transition"
                  >
                    <span className="inline-flex items-center gap-2">
                      {viewMode === 'third' ? (
                        <User className="size-3.5 text-[#9c7338]" />
                      ) : (
                        <Eye className="size-3.5 text-[#9c7338]" />
                      )}
                      Kamera: <strong>{viewMode === 'third' ? '3rd Person' : '1st Person'}</strong>
                    </span>
                    <kbd className="rounded border border-[#dfd5c5] bg-[#f4efe6] px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#6d593d]">
                      V
                    </kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => setControlMode(controlMode === 'drag' ? 'fps' : 'drag')}
                    className="flex items-center justify-between rounded-xl border border-[#e5dccd] bg-white px-3.5 py-2.5 text-[#241d17] hover:border-[#b98c4b] transition"
                  >
                    <span className="inline-flex items-center gap-2">
                      <MousePointerClick className="size-3.5 text-[#9c7338]" />
                      Kontrol Mouse: <strong>{controlMode === 'drag' ? 'Drag' : 'FPS Lock'}</strong>
                    </span>
                    <kbd className="rounded border border-[#dfd5c5] bg-[#f4efe6] px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#6d593d]">
                      C
                    </kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => setQuality(quality === 'balanced' ? 'high' : 'balanced')}
                    className="flex items-center justify-between rounded-xl border border-[#e5dccd] bg-white px-3.5 py-2.5 text-[#241d17] hover:border-[#b98c4b] transition"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Sparkles className="size-3.5 text-[#9c7338]" />
                      Grafis: <strong>{quality === 'high' ? 'High (Refleksi)' : 'Balanced'}</strong>
                    </span>
                    <kbd className="rounded border border-[#dfd5c5] bg-[#f4efe6] px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#6d593d]">
                      Q
                    </kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHelpModalOpen(false);
                      onOpenCurator();
                    }}
                    className="flex items-center justify-between rounded-xl border border-[#dcc8a7] bg-[#f4ecde] px-3.5 py-2.5 font-medium text-[#5c431f] hover:bg-[#ece0cb] transition"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Pencil className="size-3.5 text-[#8c6630]" />
                      Buka Editor Kenangan
                    </span>
                    <span className="text-[11px] font-semibold text-[#8c6630]">/kurator →</span>
                  </button>
                </div>

                {/* Pemutar Lagu & Kredit Lagu */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5dccd] bg-white px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Music2 className="size-4 text-[#9c7338] shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[#241d17]">{audioTitle}</div>
                      <div className="text-[10px] text-[#7a6d5f]">
                        Kredit Musik: Glenn Fredly — “Romansa Ke Masa Depan”
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAudioPlaying(!audioPlaying)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#dfd5c5] bg-[#f7f3ec] px-2.5 py-1 font-medium text-[#241d17] hover:bg-[#ede4d6]"
                    >
                      {audioPlaying ? <Pause className="size-3" /> : <Play className="size-3" />}
                      <span>{audioPlaying ? 'Jeda' : 'Putar'} (P)</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleAudioMuted}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#dfd5c5] bg-[#f7f3ec] px-2.5 py-1 text-[#5e5245] hover:bg-[#ede4d6]"
                    >
                      {audioMuted ? <VolumeX className="size-3" /> : <Volume2 className="size-3" />}
                      <span>{audioMuted ? 'Unmute' : 'Mute'} (M)</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Petunjuk Lengkap Keyboard */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8c6b3b]">
                  <Keyboard className="size-3.5" />
                  <span>Petunjuk Kontrol Keyboard</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {KEYBOARD_GUIDE.map((item) => (
                    <div
                      key={item.keys}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#ebe3d6] bg-white px-3 py-2 text-xs"
                    >
                      <span className="text-[#4a3f34]">{item.desc}</span>
                      <kbd className="shrink-0 rounded border border-[#dfd5c5] bg-[#f4efe6] px-2 py-0.5 font-mono-plaque text-[10px] text-[#6d593d]">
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
        <div className="fixed inset-0 z-40 flex bg-[#1c1610]/40 backdrop-blur-sm">
          <aside className="flex h-dvh w-full max-w-sm flex-col border-r border-[#e3dacb] bg-[#fbf8f3] text-[#241d17] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e8dfd1] bg-white px-5 py-4">
              <div className="flex items-center gap-2">
                <Compass className="size-4 text-[#9c7338]" />
                <h2 className="font-serif-editorial text-2xl font-semibold text-[#241d17]">
                  Peta Pameran
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setChapterDrawerOpen(false)}
                aria-label="Tutup peta"
                className="rounded-full p-1.5 text-[#756758] hover:bg-[#f0e9dd]"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* Tombol Kembali ke Awal Foyer */}
              <button
                type="button"
                onClick={() => teleportToChapter('foyer-reset')}
                className="w-full rounded-xl border border-[#e3dacb] bg-white px-4 py-2.5 text-left text-xs font-medium text-[#241d17] hover:border-[#b98c4b] transition"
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
                        className="flex w-full items-center justify-between rounded-lg border border-[#e8dfd1] bg-white px-3.5 py-2 text-left hover:border-[#b98c4b] transition"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#241d17]">{chap.title}</div>
                          <div className="text-[11px] text-[#7a6d5f]">{chap.subtitle}</div>
                        </div>
                        <span className="text-[11px] font-medium text-[#9c7338] shrink-0">
                          Kunjungi →
                        </span>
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
                              className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs text-[#4a3f34] hover:bg-[#efe8dc] transition"
                            >
                              <span className="truncate">
                                <span className="font-mono-plaque text-[#9c7338] mr-1.5">
                                  {String(f.globalIndex).padStart(2, '0')}
                                </span>
                                {f.memory.title}
                              </span>
                              <span className="text-[10px] text-[#8a7c6d] ml-2 shrink-0">
                                {f.memory.memory_date}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

              {/* Tombol Lompat Langsung ke Golden Sanctuary */}
              <button
                type="button"
                onClick={teleportToSanctuary}
                className="flex w-full items-center justify-between rounded-xl border border-[#dcc8a7] bg-[#f4ecde] px-4 py-3 text-left hover:bg-[#ece0cb] transition"
              >
                <div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#5c431f]">
                    <Sparkles className="size-4 text-[#9c7338]" />
                    The Golden Sanctuary (Ruang Akhir)
                  </div>
                  <div className="text-[11px] text-[#7a6242]">
                    Surat Penutup &amp; Buku Tamu Kenangan
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#8c6630]">Masuk →</span>
              </button>
            </div>
          </aside>
          <div className="flex-1" onClick={() => setChapterDrawerOpen(false)} />
        </div>
      )}
    </>
  );
}
