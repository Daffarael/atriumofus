import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { optimizeMediaUrl } from '../../lib/utils';

export function MemoryReaderModal() {
  const layout = useMuseumStore((s) => s.layout);
  const focusedFrameIdx = useMuseumStore((s) => s.focusedFrameIdx);
  const handHoldState = useMuseumStore((s) => s.handHoldState);
  const partnerDisplayName = useMuseumStore((s) => s.partnerDisplayName);
  const watchTogetherBy = useMuseumStore((s) => s.watchTogetherBy);
  const focusFrame = useMuseumStore((s) => s.focusFrame);
  const nextFrame = useMuseumStore((s) => s.nextFrame);
  const prevFrame = useMuseumStore((s) => s.prevFrame);

  useEffect(() => {
    if (focusedFrameIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') focusFrame(null);
      if (e.key === 'ArrowRight') nextFrame();
      if (e.key === 'ArrowLeft') prevFrame();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusedFrameIdx, focusFrame, nextFrame, prevFrame]);

  if (focusedFrameIdx === null || !layout || !layout.frames[focusedFrameIdx]) {
    return null;
  }

  const placed = layout.frames[focusedFrameIdx];
  const total = layout.frames.length;

  return (
    <div className="fixed inset-x-3 bottom-4 z-30 md:inset-x-auto md:right-5 md:top-1/2 md:-translate-y-1/2 md:bottom-auto md:w-[360px]">
      <div className="rounded-2xl border border-[#e3d6c3] bg-[#fbf7f0]/96 text-[#3b2d22] backdrop-blur-md p-4 sm:p-5 shadow-2xl">
        {(handHoldState === 'connected' || watchTogetherBy) && (
          <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#f3eadc] px-2.5 py-1 text-[11px] font-medium text-[#7b572f]">
            <span>Melihat bersama {watchTogetherBy || partnerDisplayName}</span>
          </div>
        )}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#8f673a] font-mono-plaque tabular-nums">
              {String(placed.globalIndex).padStart(2, '0')} / {String(total).padStart(2, '0')} •{' '}
              {placed.chapter.title}
            </div>
            <h2 className="font-serif-editorial mt-1 text-2xl font-semibold text-[#3b2d22] leading-tight text-balance">
              {placed.memory.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => focusFrame(null)}
            aria-label="Tutup detail foto"
            className="rounded-full p-1.5 text-[#7c6a58] hover:bg-[#f2e9da] hover:text-[#3b2d22] transition"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-3 overflow-hidden rounded-xl border border-[#e5dac8] bg-white max-h-56 sm:max-h-64 p-1.5 flex items-center justify-center">
          <img
            src={optimizeMediaUrl(placed.memory.image_url, 1200)}
            alt={placed.memory.title}
            className="max-h-52 sm:max-h-60 w-auto object-contain rounded-lg"
          />
        </div>

        {(placed.memory.memory_date || placed.memory.location) && (
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#7c6a58]">
            {placed.memory.memory_date && <span>{placed.memory.memory_date}</span>}
            {placed.memory.memory_date && placed.memory.location && <span>•</span>}
            {placed.memory.location && <span>{placed.memory.location}</span>}
          </div>
        )}

        <p className="mt-3 max-h-36 overflow-y-auto pr-1 text-sm leading-relaxed text-[#4a392b] text-pretty whitespace-pre-line">
          {placed.memory.description || 'Momen indah tersimpan di galeri kita.'}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#ebe0cf] pt-3">
          <button
            type="button"
            onClick={prevFrame}
            disabled={focusedFrameIdx === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-[#dfd2be] bg-white px-3 py-1.5 text-xs font-medium text-[#3b2d22] hover:bg-[#f2e9da] disabled:opacity-35 transition"
          >
            <ChevronLeft className="size-4" />
            Sebelumnya
          </button>

          <button
            type="button"
            onClick={nextFrame}
            className="inline-flex items-center gap-1 rounded-lg bg-[#8f673a] px-3 py-1.5 text-xs font-semibold text-[#fffcf7] hover:bg-[#7b572f] transition"
          >
            {focusedFrameIdx === total - 1 ? 'Ruang Akhir' : 'Berikutnya'}
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
