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
  const audioUrl = bundle?.settings.audio_url || null;
  const audioTitle = bundle?.settings.audio_title || 'Melodi Latar';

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
          if (st.bundle?.settings.audio_url) {
            e.preventDefault();
            st.setAudioPlaying(!st.audioPlaying);
          }
          break;
        case 'KeyM':
          if (st.bundle?.settings.audio_url) {
            e.preventDefault();
            st.toggleAudioMuted();
          }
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
      {audioUrl && <audio ref={audioRef} src={audioUrl} loop preload="metadata" />}

      {/* SATU-SATUNYA TOMBOL MENU & PETUNJUK (KANAN ATAS) */}
      <div className="pointer-events-none fixed right-3 top-3 sm:right-4 sm:top-4 z-30">
        <button
          type="button"
          onClick={() => setHelpModalOpen(!helpModalOpen)}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#c59b62]/40 bg-[#171310]/85 px-3.5 py-2 text-xs font-medium text-[#f5ecde] shadow-lg backdrop-blur-md hover:border-[#d9b276] hover:bg-[#1f1914] transition"
        >
          <span
            className={`size-2 rounded-full ${
              partnerOnline ? 'bg-emerald-400 animate-pulse' : 'bg-[#c59b62]'
            }`}
          />
          <Menu className="size-3.5 text-[#d7ac6c]" />
          <span>Menu &amp; Petunjuk</span>
          <span className="hidden sm:inline rounded bg-[#c59b62]/15 px-1.5 py-0.5 text-[10px] font-mono-plaque text-[#d8b47c]">
            Tab
          </span>
        </button>
      </div>

      {/* PANEL INTERAKSI GENGGAM TANGAN (HANYA MUNCUL SAAT BERDEKATAN / AKTIF) */}
      {focusedFrameIdx === null &&
        partnerOnline &&
        (handHoldState !== 'none' || nearPartner) && (
          <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 -translate-x-1/2">
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-[#d6ac6a]/55 bg-[#1b1510]/92 px-4 py-2 text-xs text-[#faf3e8] shadow-2xl backdrop-blur-md">
              <HeartHandshake className="size-4 text-[#ebb96a]" />
              {handHoldState === 'incoming' ? (
                <>
                  <span>
                    <strong>{partnerLabel}</strong> mengulurkan tangan — genggam tangan?
                  </span>
                  <button
                    type="button"
                    onClick={requestOrAcceptHandHold}
                    className="rounded-full bg-[#c59b62] px-3 py-1 font-semibold text-[#17120e] hover:bg-[#dbb378] transition"
                  >
                    Terima (H)
                  </button>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-[#c59b62]/30 px-2.5 py-1 text-[#cbbba4] hover:bg-[#c59b62]/15"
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
                    className="rounded-full border border-[#c59b62]/30 px-2.5 py-0.5 text-[#cbbba4] hover:bg-[#c59b62]/15"
                  >
                    Batal
                  </button>
                </>
              ) : handHoldState === 'connected' ? (
                <>
                  <span className="font-medium text-[#f5d59c]">
                    Sedang bergandengan tangan bersama {partnerLabel}
                  </span>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-[#c59b62]/40 bg-[#2a2119] px-3 py-1 text-[#f0dec0] hover:bg-[#c59b62]/25 transition"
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
                    className="rounded-full bg-[#c59b62] px-3 py-1 font-semibold text-[#17120e] hover:bg-[#dbb378] transition"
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

      {/* MODAL MENU UTAMA, PENGATURAN & PETUNJUK KEYBOARD */}
      {helpModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0908]/70 backdrop-blur-sm p-4"
          onClick={() => setHelpModalOpen(false)}
        >
          <div
            className="flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-2xl border border-[#c59b62]/40 bg-[#171310]/95 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#c59b62]/20 px-5 py-4">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-[#d4ab70]">
                  {activeChapter.title}
                </p>
                <h2 className="font-serif-editorial text-2xl font-semibold text-[#faf3e8]">
                  Menu &amp; Petunjuk Museum
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                aria-label="Tutup menu"
                className="rounded-full p-1.5 text-[#cabda9] hover:bg-[#c59b62]/20 hover:text-[#faf3e8] transition"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-5">
              {/* Status Pasangan & Navigasi Cepat */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-center justify-between rounded-xl border border-[#c59b62]/25 bg-[#1d1713] px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`size-2.5 rounded-full ${
                        partnerOnline ? 'bg-emerald-400 animate-pulse' : 'bg-[#6e604f]'
                      }`}
                    />
                    <span className="text-[#f2e7d6] font-medium">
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
                      className="inline-flex items-center gap-1 rounded-lg bg-[#c59b62]/20 px-2.5 py-1 text-[11px] font-medium text-[#f1d19e] hover:bg-[#c59b62]/35 transition"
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
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#c59b62]/30 bg-[#1d1713] px-3 py-2.5 text-xs font-medium text-[#f5ecde] hover:border-[#c59b62] transition"
                  >
                    <MapIcon className="size-3.5 text-[#d7ac6c]" />
                    Peta Bab (B)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHelpModalOpen(false);
                      setLetterModalOpen(true);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#c59b62]/30 bg-[#1d1713] px-3 py-2.5 text-xs font-medium text-[#f5ecde] hover:border-[#c59b62] transition"
                  >
                    <BookHeart className="size-3.5 text-[#d7ac6c]" />
                    Surat &amp; Tamu (L)
                  </button>
                </div>
              </div>

              {/* Pengaturan Cepat (juga bisa lewat Keyboard) */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#d4ab70]">
                  <SlidersHorizontal className="size-3.5" />
                  <span>Pengaturan (Klik atau Tekan Tombol Keyboard)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={toggleViewMode}
                    className="flex items-center justify-between rounded-xl border border-[#c59b62]/25 bg-[#130f0c] px-3.5 py-2.5 text-[#efe5d5] hover:border-[#c59b62]/60 transition"
                  >
                    <span className="inline-flex items-center gap-2">
                      {viewMode === 'third' ? (
                        <User className="size-3.5 text-[#d7ac6c]" />
                      ) : (
                        <Eye className="size-3.5 text-[#d7ac6c]" />
                      )}
                      Kamera: <strong>{viewMode === 'third' ? '3rd Person' : '1st Person'}</strong>
                    </span>
                    <kbd className="rounded bg-[#c59b62]/15 px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#e5c288]">
                      V
                    </kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => setControlMode(controlMode === 'drag' ? 'fps' : 'drag')}
                    className="flex items-center justify-between rounded-xl border border-[#c59b62]/25 bg-[#130f0c] px-3.5 py-2.5 text-[#efe5d5] hover:border-[#c59b62]/60 transition"
                  >
                    <span className="inline-flex items-center gap-2">
                      <MousePointerClick className="size-3.5 text-[#d7ac6c]" />
                      Kontrol Mouse: <strong>{controlMode === 'drag' ? 'Drag' : 'FPS Lock'}</strong>
                    </span>
                    <kbd className="rounded bg-[#c59b62]/15 px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#e5c288]">
                      C
                    </kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => setQuality(quality === 'balanced' ? 'high' : 'balanced')}
                    className="flex items-center justify-between rounded-xl border border-[#c59b62]/25 bg-[#130f0c] px-3.5 py-2.5 text-[#efe5d5] hover:border-[#c59b62]/60 transition"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Sparkles className="size-3.5 text-[#d7ac6c]" />
                      Grafis: <strong>{quality === 'high' ? 'High (Refleksi)' : 'Balanced'}</strong>
                    </span>
                    <kbd className="rounded bg-[#c59b62]/15 px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#e5c288]">
                      Q
                    </kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHelpModalOpen(false);
                      onOpenCurator();
                    }}
                    className="flex items-center justify-between rounded-xl border border-[#c59b62]/30 bg-[#c59b62]/12 px-3.5 py-2.5 text-[#f2dbb5] hover:bg-[#c59b62]/22 transition"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Pencil className="size-3.5 text-[#d7ac6c]" />
                      Buka Editor Kenangan
                    </span>
                    <span className="text-[11px] text-[#d7ac6c]">/kurator →</span>
                  </button>
                </div>

                {audioUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c59b62]/25 bg-[#130f0c] px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Music2 className="size-3.5 text-[#d7ac6c] shrink-0" />
                      <span className="truncate text-[#efe5d5]">{audioTitle}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAudioPlaying(!audioPlaying)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#c59b62]/30 px-2.5 py-1 text-[#f0d8b0] hover:bg-[#c59b62]/20"
                      >
                        {audioPlaying ? <Pause className="size-3" /> : <Play className="size-3" />}
                        <span>{audioPlaying ? 'Jeda' : 'Putar'} (P)</span>
                      </button>
                      <button
                        type="button"
                        onClick={toggleAudioMuted}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#c59b62]/30 px-2.5 py-1 text-[#cabda9] hover:bg-[#c59b62]/20"
                      >
                        {audioMuted ? <VolumeX className="size-3" /> : <Volume2 className="size-3" />}
                        <span>{audioMuted ? 'Unmute' : 'Mute'} (M)</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Petunjuk Lengkap Keyboard */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#d4ab70]">
                  <Keyboard className="size-3.5" />
                  <span>Petunjuk Kontrol Keyboard</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {KEYBOARD_GUIDE.map((item) => (
                    <div
                      key={item.keys}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#c59b62]/15 bg-[#120f0c] px-3 py-2 text-xs"
                    >
                      <span className="text-[#d6c9b5]">{item.desc}</span>
                      <kbd className="shrink-0 rounded border border-[#c59b62]/30 bg-[#1e1814] px-2 py-0.5 font-mono-plaque text-[10px] text-[#f0d5a8]">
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
        <div className="fixed inset-0 z-40 flex bg-[#0b0908]/60 backdrop-blur-sm">
          <aside className="flex h-dvh w-full max-w-sm flex-col border-r border-[#c59b62]/30 bg-[#171310] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#c59b62]/20 px-5 py-4">
              <div className="flex items-center gap-2">
                <Compass className="size-4 text-[#d7ac6c]" />
                <h2 className="font-serif-editorial text-2xl font-semibold text-[#faf3e8]">
                  Peta Pameran
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setChapterDrawerOpen(false)}
                aria-label="Tutup peta"
                className="rounded-full p-1.5 text-[#cabda9] hover:bg-[#c59b62]/20"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* Tombol Kembali ke Awal Foyer */}
              <button
                type="button"
                onClick={() => teleportToChapter('foyer-reset')}
                className="w-full rounded-xl border border-[#c59b62]/25 bg-[#201a15] px-4 py-2.5 text-left text-xs font-medium text-[#e8dac5] hover:border-[#c59b62] transition"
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
                        className="flex w-full items-center justify-between rounded-lg bg-[#211b17] px-3.5 py-2 text-left hover:bg-[#2a221c] transition"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#eed9b5]">{chap.title}</div>
                          <div className="text-[11px] text-[#a59683]">{chap.subtitle}</div>
                        </div>
                        <span className="text-[11px] text-[#d4aa6e] shrink-0">Kunjungi →</span>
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
                              className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs text-[#d6c9b6] hover:bg-[#c59b62]/15 transition"
                            >
                              <span className="truncate">
                                <span className="font-mono-plaque text-[#c59b62] mr-1.5">
                                  {String(f.globalIndex).padStart(2, '0')}
                                </span>
                                {f.memory.title}
                              </span>
                              <span className="text-[10px] text-[#988a76] ml-2 shrink-0">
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
                className="flex w-full items-center justify-between rounded-xl border border-[#c59b62]/45 bg-[#c59b62]/15 px-4 py-3 text-left hover:bg-[#c59b62]/25 transition"
              >
                <div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#f3dfb9]">
                    <Sparkles className="size-4 text-[#d8af75]" />
                    The Golden Sanctuary (Ruang Akhir)
                  </div>
                  <div className="text-[11px] text-[#cabda9]">
                    Surat Penutup &amp; Buku Tamu Kenangan
                  </div>
                </div>
                <span className="text-xs text-[#f3dfb9]">Masuk →</span>
              </button>
            </div>
          </aside>
          <div className="flex-1" onClick={() => setChapterDrawerOpen(false)} />
        </div>
      )}
    </>
  );
}
