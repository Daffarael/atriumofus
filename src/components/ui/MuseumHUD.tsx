import { useEffect, useRef } from 'react';
import { Menu, X } from 'lucide-react';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { MobileJoystick } from './MobileJoystick';

const DEFAULT_AUDIO_URL = '/audio/romansa-ke-masa-depan.mp3';
const DEFAULT_AUDIO_CREDIT = 'Glenn Fredly - "Romansa Ke Masa Depan"';

const KEYBOARD_GUIDE: Array<{ keys: string; desc: string }> = [
  { keys: 'W A S D', desc: 'Berjalan (Shift lari)' },
  { keys: 'Panah / Mouse', desc: 'Tengok sekitar' },
  { keys: 'Klik Foto', desc: 'Baca cerita' },
  { keys: 'V', desc: 'Kamera 1st / 3rd' },
  { keys: 'H', desc: 'Genggam tangan' },
  { keys: 'G', desc: 'Samperin pasangan' },
  { keys: 'B', desc: 'Peta Bab' },
  { keys: 'L', desc: 'Surat & Tamu' },
  { keys: 'P / M', desc: 'Play / Mute musik' },
  { keys: 'C', desc: 'Mouse Drag / FPS' },
  { keys: 'Q', desc: 'Grafis Balanced / High' },
  { keys: 'Tab / Esc', desc: 'Tutup menu' },
];

export function MuseumHUD() {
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
  const releaseCloudNotice = useMuseumStore((s) => s.releaseCloudNotice);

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
  const clearReleaseCloudNotice = useMuseumStore((s) => s.clearReleaseCloudNotice);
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
    if (!releaseCloudNotice) return;
    const timer = window.setTimeout(() => {
      clearReleaseCloudNotice();
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [releaseCloudNotice, clearReleaseCloudNotice]);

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

      {/* TOMBOL MENU HAMBURGER TUNGGAL (KANAN ATAS) */}
      <div className="pointer-events-none fixed right-3 top-3 sm:right-4 sm:top-4 z-30">
        <button
          type="button"
          onClick={() => setHelpModalOpen(!helpModalOpen)}
          aria-label="Menu"
          title="Menu (Tab)"
          className="pointer-events-auto relative flex size-10 items-center justify-center rounded-full border border-[#e3d6c3] bg-[#fcf9f3]/92 text-[#3b2d22] shadow-md backdrop-blur-md hover:bg-white transition"
        >
          <Menu className="size-5" />
          {partnerOnline && (
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-emerald-500 animate-pulse" />
          )}
        </button>
      </div>

      {/* AWAN PESAN SAAT 1ST PERSON ATAU PASANGAN TIDAK TERLIHAT DI KAMERA */}
      {releaseCloudNotice && (viewMode === 'first' || !partnerOnline || focusedFrameIdx !== null) && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-30 -translate-x-1/2 px-4">
          <div className="relative flex flex-col items-center animate-bounce">
            <div className="relative rounded-[28px] border border-[#e3d6c3] bg-[#fffdf9]/98 px-5 py-3 text-center text-xs sm:text-sm font-medium text-[#3b2d22] shadow-xl">
              <span className="absolute -top-2 left-7 size-4 rounded-full bg-[#fffdf9] border-t border-l border-[#e3d6c3]" />
              <span className="absolute -top-2.5 left-14 size-5 rounded-full bg-[#fffdf9] border-t border-[#e3d6c3]" />
              <span className="absolute -top-1.5 right-8 size-4 rounded-full bg-[#fffdf9] border-t border-r border-[#e3d6c3]" />
              <span className="relative z-10">{releaseCloudNotice.text}</span>
            </div>
            <span className="mt-1 size-2.5 rounded-full border border-[#e3d6c3] bg-[#fffdf9]" />
            <span className="mt-0.5 size-1.5 rounded-full border border-[#e3d6c3] bg-[#fffdf9]" />
          </div>
        </div>
      )}

      {/* PANEL INTERAKSI GENGGAM TANGAN */}
      {focusedFrameIdx === null &&
        partnerOnline &&
        (handHoldState !== 'none' || nearPartner) && (
          <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 -translate-x-1/2">
            <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-[#e3d6c3] bg-[#fcf9f3]/95 px-4 py-2 text-xs text-[#3b2d22] shadow-xl backdrop-blur-md">
              {handHoldState === 'incoming' ? (
                <>
                  <span>
                    <strong>{partnerLabel}</strong> mengulurkan tangan
                  </span>
                  <button
                    type="button"
                    onClick={requestOrAcceptHandHold}
                    className="rounded-full bg-[#8f673a] px-3 py-1 font-semibold text-[#fffcf7] hover:bg-[#7b572f] transition"
                  >
                    Terima (H)
                  </button>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-[#dfd2be] px-2.5 py-1 text-[#6f5d4b] hover:bg-[#f2e9da]"
                  >
                    Nanti
                  </button>
                </>
              ) : handHoldState === 'outgoing' ? (
                <>
                  <span>Menunggu {partnerLabel} menyambut...</span>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-[#dfd2be] px-2.5 py-0.5 text-[#6f5d4b] hover:bg-[#f2e9da]"
                  >
                    Batal
                  </button>
                </>
              ) : handHoldState === 'connected' ? (
                <>
                  <span className="font-medium text-[#3b2d22]">
                    Bergandengan dengan {partnerLabel}
                  </span>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-[#dfd2be] bg-white px-3 py-1 text-[#3b2d22] hover:bg-[#f2e9da] transition"
                  >
                    Lepas (H)
                  </button>
                </>
              ) : (
                <>
                  <span>Di sebelah {partnerLabel}</span>
                  <button
                    type="button"
                    onClick={requestOrAcceptHandHold}
                    className="rounded-full bg-[#8f673a] px-3 py-1 font-semibold text-[#fffcf7] hover:bg-[#7b572f] transition"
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

      {/* MODAL MENU UTAMA: CLEAN CREAM & MINIMAL */}
      {helpModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#231a12]/40 backdrop-blur-xs p-4"
          onClick={() => setHelpModalOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-lg flex flex-col rounded-3xl border border-[#e3d6c3] bg-[#fcf9f3] text-[#3b2d22] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#eee4d5] bg-white px-6 py-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-widest text-[#8f673a]">
                  {activeChapter.title}
                </p>
                <h2 className="font-serif-editorial text-2xl font-semibold text-[#33251b]">
                  Menu Museum
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                aria-label="Tutup menu"
                className="rounded-full p-1.5 text-[#7c6a58] hover:bg-[#f2e9da] hover:text-[#3b2d22] transition"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-4">
              {/* Baris Atas: Status Pasangan & Aksi Utama */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ece2d2] bg-white px-4 py-3 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`size-2 rounded-full ${
                      partnerOnline ? 'bg-emerald-500 animate-pulse' : 'bg-[#cbbba6]'
                    }`}
                  />
                  <span className="text-[#4a392b]">
                    {partnerOnline ? `${partnerLabel} sedang di dalam` : `Menunggu ${partnerLabel}`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {partnerOnline && (
                    <button
                      type="button"
                      onClick={() => {
                        setHelpModalOpen(false);
                        teleportToPartner();
                      }}
                      className="rounded-lg bg-[#8f673a] px-2.5 py-1 font-medium text-[#fffcf7] hover:bg-[#7b572f] transition"
                    >
                      Samperin (G)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setHelpModalOpen(false);
                      setChapterDrawerOpen(true);
                    }}
                    className="rounded-lg border border-[#e3d6c3] bg-[#faf5ec] px-2.5 py-1 font-medium text-[#3b2d22] hover:bg-[#f0e5d4] transition"
                  >
                    Peta Bab (B)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHelpModalOpen(false);
                      setLetterModalOpen(true);
                    }}
                    className="rounded-lg border border-[#e3d6c3] bg-[#faf5ec] px-2.5 py-1 font-medium text-[#3b2d22] hover:bg-[#f0e5d4] transition"
                  >
                    Surat &amp; Tamu (L)
                  </button>
                </div>
              </div>

              {/* Pengaturan (3 Card Rapi) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={toggleViewMode}
                  className="flex items-center justify-between rounded-2xl border border-[#ece2d2] bg-white px-3.5 py-3 text-left hover:border-[#b9966b] transition"
                >
                  <div>
                    <div className="text-[11px] text-[#7c6a58]">Kamera</div>
                    <div className="mt-0.5 font-medium text-[#3b2d22]">
                      {viewMode === 'third' ? '3rd Person' : '1st Person'}
                    </div>
                  </div>
                  <kbd className="rounded border border-[#e3d6c3] bg-[#f7f1e7] px-2 py-0.5 font-mono-plaque text-[10px] text-[#6e4c26]">
                    V
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setControlMode(controlMode === 'drag' ? 'fps' : 'drag')}
                  className="flex items-center justify-between rounded-2xl border border-[#ece2d2] bg-white px-3.5 py-3 text-left hover:border-[#b9966b] transition"
                >
                  <div>
                    <div className="text-[11px] text-[#7c6a58]">Kontrol Mouse</div>
                    <div className="mt-0.5 font-medium text-[#3b2d22]">
                      {controlMode === 'drag' ? 'Drag' : 'FPS Lock'}
                    </div>
                  </div>
                  <kbd className="rounded border border-[#e3d6c3] bg-[#f7f1e7] px-2 py-0.5 font-mono-plaque text-[10px] text-[#6e4c26]">
                    C
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setQuality(quality === 'balanced' ? 'high' : 'balanced')}
                  className="flex items-center justify-between rounded-2xl border border-[#ece2d2] bg-white px-3.5 py-3 text-left hover:border-[#b9966b] transition"
                >
                  <div>
                    <div className="text-[11px] text-[#7c6a58]">Grafis</div>
                    <div className="mt-0.5 font-medium text-[#3b2d22]">
                      {quality === 'high' ? 'High' : 'Balanced'}
                    </div>
                  </div>
                  <kbd className="rounded border border-[#e3d6c3] bg-[#f7f1e7] px-2 py-0.5 font-mono-plaque text-[10px] text-[#6e4c26]">
                    Q
                  </kbd>
                </button>
              </div>

              {/* Musik Latar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ece2d2] bg-white px-4 py-2.5 text-xs">
                <span className="truncate font-medium text-[#3b2d22]">{audioTitle}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAudioPlaying(!audioPlaying)}
                    className="rounded-lg border border-[#e3d6c3] bg-[#faf5ec] px-2.5 py-1 text-[#3b2d22] hover:bg-[#f0e5d4] transition"
                  >
                    {audioPlaying ? 'Jeda (P)' : 'Putar (P)'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleAudioMuted}
                    className="rounded-lg border border-[#e3d6c3] bg-[#faf5ec] px-2.5 py-1 text-[#6f5d4b] hover:bg-[#f0e5d4] transition"
                  >
                    {audioMuted ? 'Unmute (M)' : 'Mute (M)'}
                  </button>
                </div>
              </div>

              {/* Daftar Pintasan Keyboard Bersih */}
              <div className="border-t border-[#eee4d5] pt-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-[11px]">
                  {KEYBOARD_GUIDE.map((item) => (
                    <div
                      key={item.keys}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-[#6f5d4b]">{item.desc}</span>
                      <kbd className="shrink-0 rounded border border-[#e3d6c3] bg-white px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#6e4c26]">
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

      {/* DRAWER PETA RUANGAN & DAFTAR FOTO */}
      {chapterDrawerOpen && (
        <div className="fixed inset-0 z-40 flex bg-[#231a12]/40 backdrop-blur-xs">
          <aside className="flex h-dvh w-full max-w-sm flex-col border-r border-[#e3d6c3] bg-[#fcf9f3] text-[#3b2d22] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#eee4d5] bg-white px-5 py-4">
              <h2 className="font-serif-editorial text-2xl font-semibold text-[#33251b]">
                Peta Pameran
              </h2>
              <button
                type="button"
                onClick={() => setChapterDrawerOpen(false)}
                aria-label="Tutup peta"
                className="rounded-full p-1.5 text-[#7c6a58] hover:bg-[#f2e9da] hover:text-[#3b2d22] transition"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <button
                type="button"
                onClick={() => teleportToChapter('foyer-reset')}
                className="w-full rounded-xl border border-[#ece2d2] bg-white px-4 py-2.5 text-left text-xs font-medium text-[#3b2d22] hover:border-[#b9966b] transition"
              >
                Kembali ke Pintu Masuk (Foyer Utama)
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
                        className="flex w-full items-center justify-between rounded-lg border border-[#ece2d2] bg-white px-3.5 py-2 text-left hover:border-[#b9966b] transition"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#3b2d22]">{chap.title}</div>
                          <div className="text-[11px] text-[#7c6a58]">{chap.subtitle}</div>
                        </div>
                        <span className="text-[11px] text-[#8f673a] shrink-0">→</span>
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
                              className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs text-[#5c4a39] hover:bg-[#f0e5d4] transition"
                            >
                              <span className="truncate">
                                <span className="font-mono-plaque text-[#8f673a] mr-1.5">
                                  {String(f.globalIndex).padStart(2, '0')}
                                </span>
                                {f.memory.title}
                              </span>
                              <span className="text-[10px] text-[#8a755f] ml-2 shrink-0">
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
                className="flex w-full items-center justify-between rounded-xl border border-[#d6c2a5] bg-[#f3eadc] px-4 py-3 text-left hover:bg-[#ebe0cd] transition"
              >
                <div>
                  <div className="text-sm font-semibold text-[#3b2d22]">
                    The Golden Sanctuary
                  </div>
                  <div className="text-[11px] text-[#7b572f]">
                    Surat Penutup &amp; Buku Tamu
                  </div>
                </div>
                <span className="text-xs text-[#7b572f]">→</span>
              </button>
            </div>
          </aside>
          <div className="flex-1" onClick={() => setChapterDrawerOpen(false)} />
        </div>
      )}
    </>
  );
}
