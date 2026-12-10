import { useEffect } from 'react';
import {
  BookHeart,
  Compass,
  Eye,
  Footprints,
  HeartHandshake,
  Map as MapIcon,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { MobileJoystick } from './MobileJoystick';
import { MusicPlayerWidget } from './MusicPlayerWidget';

export function MuseumHUD({ onOpenCurator }: { onOpenCurator: () => void }) {
  const bundle = useMuseumStore((s) => s.bundle);
  const layout = useMuseumStore((s) => s.layout);
  const hasEntered = useMuseumStore((s) => s.hasEntered);
  const activeRole = useMuseumStore((s) => s.activeRole);
  const partnerOnline = useMuseumStore((s) => s.partnerOnline);
  const partnerDisplayName = useMuseumStore((s) => s.partnerDisplayName);
  const partnerDistance = useMuseumStore((s) => s.partnerDistance);
  const viewMode = useMuseumStore((s) => s.viewMode);
  const handHoldState = useMuseumStore((s) => s.handHoldState);
  const focusedFrameIdx = useMuseumStore((s) => s.focusedFrameIdx);
  const currentChapterId = useMuseumStore((s) => s.currentChapterId);
  const chapterDrawerOpen = useMuseumStore((s) => s.chapterDrawerOpen);
  const letterModalOpen = useMuseumStore((s) => s.letterModalOpen);

  const toggleViewMode = useMuseumStore((s) => s.toggleViewMode);
  const requestOrAcceptHandHold = useMuseumStore((s) => s.requestOrAcceptHandHold);
  const declineOrReleaseHandHold = useMuseumStore((s) => s.declineOrReleaseHandHold);
  const teleportToPartner = useMuseumStore((s) => s.teleportToPartner);
  const setLetterModalOpen = useMuseumStore((s) => s.setLetterModalOpen);
  const setChapterDrawerOpen = useMuseumStore((s) => s.setChapterDrawerOpen);
  const teleportToChapter = useMuseumStore((s) => s.teleportToChapter);
  const teleportToSanctuary = useMuseumStore((s) => s.teleportToSanctuary);
  const focusFrame = useMuseumStore((s) => s.focusFrame);

  // Pintasan keyboard Laptop: V (ganti kamera 1st/3rd person) & H (genggam / lepas tangan)
  useEffect(() => {
    if (!hasEntered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (focusedFrameIdx !== null || letterModalOpen || chapterDrawerOpen) return;

      if (e.code === 'KeyV') {
        e.preventDefault();
        toggleViewMode();
      } else if (e.code === 'KeyH') {
        const st = useMuseumStore.getState();
        const closeEnough = st.partnerDistance !== null && st.partnerDistance < 2.5;
        if (st.partnerOnline && (st.handHoldState !== 'none' || closeEnough)) {
          e.preventDefault();
          requestOrAcceptHandHold();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hasEntered,
    focusedFrameIdx,
    letterModalOpen,
    chapterDrawerOpen,
    toggleViewMode,
    requestOrAcceptHandHold,
  ]);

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
      {/* TOP BAR HUD RINGKAS */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
        {/* Kiri Atas: Peta Bab, Surat & Status Pasangan */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setChapterDrawerOpen(!chapterDrawerOpen)}
            className="inline-flex items-center gap-2 rounded-full border border-[#c59b62]/35 bg-[#171310]/85 px-3.5 py-1.5 text-xs text-[#f5ecde] backdrop-blur-md hover:border-[#d9b276] transition"
          >
            <MapIcon className="size-3.5 text-[#d7ac6c]" />
            <span className="max-w-[145px] sm:max-w-[230px] truncate font-medium">
              {activeChapter.title}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLetterModalOpen(true)}
            aria-label="Surat & Buku Tamu"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#c59b62]/30 bg-[#171310]/85 px-3 py-1.5 text-xs text-[#ecdcc4] backdrop-blur-md hover:bg-[#c59b62]/20 transition"
          >
            <BookHeart className="size-3.5 text-[#d7ac6c]" />
            <span className="hidden sm:inline">Surat &amp; Buku Tamu</span>
          </button>

          {/* Status Kehadiran Pasangan Online */}
          <div className="inline-flex items-center gap-2 rounded-full border border-[#c59b62]/30 bg-[#171310]/85 px-3 py-1.5 text-xs backdrop-blur-md">
            <span
              className={`size-2 rounded-full ${
                partnerOnline ? 'bg-emerald-400 animate-pulse' : 'bg-[#6e604f]'
              }`}
            />
            {partnerOnline ? (
              <>
                <span className="text-[#f2e7d6] font-medium">
                  {partnerLabel} Online
                </span>
                <button
                  type="button"
                  onClick={teleportToPartner}
                  title={`Menuju lokasi ${partnerLabel}`}
                  className="inline-flex items-center gap-1 rounded-full bg-[#c59b62]/20 px-2 py-0.5 text-[11px] font-medium text-[#f1d19e] hover:bg-[#c59b62]/35 transition"
                >
                  <Footprints className="size-3" />
                  Samperin
                </button>
              </>
            ) : (
              <span className="text-[#a59682]">Menunggu {partnerLabel}</span>
            )}
          </div>
        </div>

        {/* Kanan Atas: Musik (jika ada), Kamera 1st/3rd, Editor */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <MusicPlayerWidget />

          <button
            type="button"
            onClick={toggleViewMode}
            title="Ubah sudut pandang kamera (Tombol V)"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium backdrop-blur-md transition ${
              viewMode === 'third'
                ? 'bg-[#c59b62] text-[#17120e] shadow-md'
                : 'border border-[#c59b62]/30 bg-[#171310]/85 text-[#dfd3c0] hover:bg-[#c59b62]/20'
            }`}
          >
            {viewMode === 'third' ? <User className="size-3.5" /> : <Eye className="size-3.5 text-[#d7ac6c]" />}
            <span>{viewMode === 'third' ? '3rd Person (V)' : '1st Person (V)'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCurator}
            className="rounded-full border border-[#c59b62]/40 bg-[#c59b62]/15 px-3 py-1.5 text-xs font-medium text-[#f0d5a8] backdrop-blur-md hover:bg-[#c59b62]/30 transition"
          >
            Editor
          </button>
        </div>
      </header>

      {/* PANEL INTERAKSI GENGGAM TANGAN & HINT BAR BAWAH */}
      {focusedFrameIdx === null && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 -translate-x-1/2 flex flex-col items-center gap-2">
          {partnerOnline &&
            (handHoldState !== 'none' || nearPartner) && (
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
            )}

          <div className="hidden md:block rounded-full border border-[#c59b62]/20 bg-[#16120f]/70 px-3.5 py-1 text-[11px] text-[#d6c9b5] backdrop-blur-md">
            W A S D Jalan • ↑↓←→ Tengok • V Kamera • H Genggam Tangan
          </div>
        </div>
      )}

      {/* VIRTUAL JOYSTICK KHUSUS LAYAR SENTUH / HP */}
      {focusedFrameIdx === null && <MobileJoystick />}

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
                    Surat Penutup & Buku Tamu Kenangan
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
