import { useEffect, useRef } from 'react';
import { Menu, X } from 'lucide-react';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { MobileJoystick } from './MobileJoystick';

const DEFAULT_AUDIO_URL = '/audio/romansa-ke-masa-depan.mp3';
const DEFAULT_AUDIO_CREDIT = 'Glenn Fredly — "Romansa Ke Masa Depan"';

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

      {/* TOMBOL MENU HAMBURGER TUNGGAL (KANAN ATAS) */}
      <div className="pointer-events-none fixed right-3 top-3 sm:right-4 sm:top-4 z-30">
        <button
          type="button"
          onClick={() => setHelpModalOpen(!helpModalOpen)}
          aria-label="Menu"
          title="Menu (Tab)"
          className="pointer-events-auto relative flex size-10 items-center justify-center rounded-full border border-white/18 bg-[#2c2622]/80 text-[#ede6dc] shadow-lg backdrop-blur-md hover:bg-[#38312c]/90 transition"
        >
          <Menu className="size-5" />
          {partnerOnline && (
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-emerald-400 animate-pulse" />
          )}
        </button>
      </div>

      {/* PANEL INTERAKSI GENGGAM TANGAN (MUNCUL HANYA SAAT BERDEKATAN / AKTIF) */}
      {focusedFrameIdx === null &&
        partnerOnline &&
        (handHoldState !== 'none' || nearPartner) && (
          <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 -translate-x-1/2">
            <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-white/15 bg-[#2c2622]/88 px-4 py-2 text-xs text-[#ece6dc] shadow-xl backdrop-blur-md">
              {handHoldState === 'incoming' ? (
                <>
                  <span>
                    <strong>{partnerLabel}</strong> mengulurkan tangan
                  </span>
                  <button
                    type="button"
                    onClick={requestOrAcceptHandHold}
                    className="rounded-full bg-[#d2b486] px-3 py-1 font-semibold text-[#231d18] hover:bg-[#dec399] transition"
                  >
                    Terima (H)
                  </button>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full border border-white/15 px-2.5 py-1 text-[#bfb6aa] hover:bg-white/10"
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
                    className="rounded-full border border-white/15 px-2.5 py-0.5 text-[#bfb6aa] hover:bg-white/10"
                  >
                    Batal
                  </button>
                </>
              ) : handHoldState === 'connected' ? (
                <>
                  <span className="font-medium text-[#edd8b7]">
                    Bergandengan dengan {partnerLabel}
                  </span>
                  <button
                    type="button"
                    onClick={declineOrReleaseHandHold}
                    className="rounded-full bg-white/10 px-3 py-1 text-[#ece6dc] hover:bg-white/18 transition"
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
                    className="rounded-full bg-[#d2b486] px-3 py-1 font-semibold text-[#231d18] hover:bg-[#dec399] transition"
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

      {/* MODAL MENU UTAMA: CLEAN, MINIMAL, MID-TONE WARM SLATE */}
      {helpModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          onClick={() => setHelpModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#2b2520]/94 text-[#ece6dc] shadow-2xl backdrop-blur-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-[#cbb087]">
                  {activeChapter.title}
                </p>
                <h2 className="font-serif-editorial text-2xl font-semibold text-[#faf6ef]">
                  Menu Museum
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                aria-label="Tutup menu"
                className="rounded-full p-1.5 text-[#a99f94] hover:bg-white/10 hover:text-white transition"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Baris Atas: Status Pasangan & Aksi Utama */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.05] px-4 py-3 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`size-2 rounded-full ${
                      partnerOnline ? 'bg-emerald-400 animate-pulse' : 'bg-white/30'
                    }`}
                  />
                  <span className="text-[#e6dfd5]">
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
                      className="rounded-lg bg-[#d2b486]/20 px-2.5 py-1 font-medium text-[#edd3a8] hover:bg-[#d2b486]/30 transition"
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
                    className="rounded-lg bg-white/8 px-2.5 py-1 font-medium text-[#ece6dc] hover:bg-white/14 transition"
                  >
                    Peta Bab (B)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHelpModalOpen(false);
                      setLetterModalOpen(true);
                    }}
                    className="rounded-lg bg-white/8 px-2.5 py-1 font-medium text-[#ece6dc] hover:bg-white/14 transition"
                  >
                    Surat &amp; Tamu (L)
                  </button>
                </div>
              </div>

              {/* Pengaturan (2x2 Card Rapi Tanpa Simbol Berlebih) */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={toggleViewMode}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.04] px-3.5 py-3 text-left hover:bg-white/[0.08] transition"
                >
                  <div>
                    <div className="text-[11px] text-[#a59c91]">Kamera</div>
                    <div className="mt-0.5 font-medium text-[#f2ece3]">
                      {viewMode === 'third' ? '3rd Person' : '1st Person'}
                    </div>
                  </div>
                  <kbd className="rounded bg-white/10 px-2 py-0.5 font-mono-plaque text-[10px] text-[#dfc396]">
                    V
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setControlMode(controlMode === 'drag' ? 'fps' : 'drag')}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.04] px-3.5 py-3 text-left hover:bg-white/[0.08] transition"
                >
                  <div>
                    <div className="text-[11px] text-[#a59c91]">Kontrol Mouse</div>
                    <div className="mt-0.5 font-medium text-[#f2ece3]">
                      {controlMode === 'drag' ? 'Drag' : 'FPS Lock'}
                    </div>
                  </div>
                  <kbd className="rounded bg-white/10 px-2 py-0.5 font-mono-plaque text-[10px] text-[#dfc396]">
                    C
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setQuality(quality === 'balanced' ? 'high' : 'balanced')}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.04] px-3.5 py-3 text-left hover:bg-white/[0.08] transition"
                >
                  <div>
                    <div className="text-[11px] text-[#a59c91]">Grafis</div>
                    <div className="mt-0.5 font-medium text-[#f2ece3]">
                      {quality === 'high' ? 'High' : 'Balanced'}
                    </div>
                  </div>
                  <kbd className="rounded bg-white/10 px-2 py-0.5 font-mono-plaque text-[10px] text-[#dfc396]">
                    Q
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHelpModalOpen(false);
                    onOpenCurator();
                  }}
                  className="flex items-center justify-between rounded-xl border border-[#d2b486]/25 bg-[#d2b486]/10 px-3.5 py-3 text-left hover:bg-[#d2b486]/18 transition"
                >
                  <div>
                    <div className="text-[11px] text-[#cbb087]">Kelola Isi</div>
                    <div className="mt-0.5 font-medium text-[#f4e4c7]">Editor Kenangan</div>
                  </div>
                  <span className="text-xs text-[#d2b486]">→</span>
                </button>
              </div>

              {/* Musik Latar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-white/[0.04] px-4 py-2.5 text-xs">
                <span className="truncate font-medium text-[#ece6dc]">{audioTitle}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAudioPlaying(!audioPlaying)}
                    className="rounded-lg bg-white/10 px-2.5 py-1 text-[#ece6dc] hover:bg-white/15 transition"
                  >
                    {audioPlaying ? 'Jeda (P)' : 'Putar (P)'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleAudioMuted}
                    className="rounded-lg bg-white/10 px-2.5 py-1 text-[#bfb6aa] hover:bg-white/15 transition"
                  >
                    {audioMuted ? 'Unmute (M)' : 'Mute (M)'}
                  </button>
                </div>
              </div>

              {/* Daftar Pintasan Keyboard Bersih & Muat Utuh */}
              <div className="border-t border-white/10 pt-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-[11px]">
                  {KEYBOARD_GUIDE.map((item) => (
                    <div
                      key={item.keys}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-[#b5aca0]">{item.desc}</span>
                      <kbd className="shrink-0 rounded bg-white/8 px-1.5 py-0.5 font-mono-plaque text-[10px] text-[#e2c69b]">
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
        <div className="fixed inset-0 z-40 flex bg-black/45 backdrop-blur-xs">
          <aside className="flex h-dvh w-full max-w-sm flex-col border-r border-white/12 bg-[#2b2520]/95 text-[#ece6dc] shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="font-serif-editorial text-2xl font-semibold text-[#faf6ef]">
                Peta Pameran
              </h2>
              <button
                type="button"
                onClick={() => setChapterDrawerOpen(false)}
                aria-label="Tutup peta"
                className="rounded-full p-1.5 text-[#a99f94] hover:bg-white/10 hover:text-white transition"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <button
                type="button"
                onClick={() => teleportToChapter('foyer-reset')}
                className="w-full rounded-xl bg-white/[0.06] px-4 py-2.5 text-left text-xs font-medium text-[#ece6dc] hover:bg-white/[0.11] transition"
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
                        className="flex w-full items-center justify-between rounded-lg bg-white/[0.06] px-3.5 py-2 text-left hover:bg-white/[0.11] transition"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#f3e4cb]">{chap.title}</div>
                          <div className="text-[11px] text-[#a59c91]">{chap.subtitle}</div>
                        </div>
                        <span className="text-[11px] text-[#d2b486] shrink-0">→</span>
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
                                <span className="font-mono-plaque text-[#d2b486] mr-1.5">
                                  {String(f.globalIndex).padStart(2, '0')}
                                </span>
                                {f.memory.title}
                              </span>
                              <span className="text-[10px] text-[#a59c91] ml-2 shrink-0">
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
                className="flex w-full items-center justify-between rounded-xl bg-[#d2b486]/16 px-4 py-3 text-left hover:bg-[#d2b486]/25 transition"
              >
                <div>
                  <div className="text-sm font-semibold text-[#f4e4c7]">
                    The Golden Sanctuary
                  </div>
                  <div className="text-[11px] text-[#cbb89a]">
                    Surat Penutup &amp; Buku Tamu
                  </div>
                </div>
                <span className="text-xs text-[#f4e4c7]">→</span>
              </button>
            </div>
          </aside>
          <div className="flex-1" onClick={() => setChapterDrawerOpen(false)} />
        </div>
      )}
    </>
  );
}
