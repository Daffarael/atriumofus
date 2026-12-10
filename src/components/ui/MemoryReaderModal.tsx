import { useEffect } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  MapPin,
  X,
} from 'lucide-react';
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
      <div className="rounded-2xl border border-[#c59b62]/40 bg-[#171310]/92 backdrop-blur-md p-4 sm:p-5 shadow-2xl">
        {/* Header Bar */}
        {(handHoldState === 'connected' || watchTogetherBy) && (
          <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#d4aa6e]/35 bg-[#c59b62]/15 px-2.5 py-1 text-[11px] text-[#f0d19e]">
            <HeartHandshake className="size-3.5" />
            <span>Melihat bersama {watchTogetherBy || partnerDisplayName}</span>
          </div>
        )}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#d5ac6e] font-mono-plaque tabular-nums">
              Koleksi {String(placed.globalIndex).padStart(2, '0')} /{' '}
              {String(total).padStart(2, '0')} • {placed.chapter.title}
            </div>
            <h2 className="font-serif-editorial mt-1 text-2xl font-semibold text-[#faf3e8] leading-tight text-balance">
              {placed.memory.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => focusFrame(null)}
            aria-label="Tutup detail foto"
            className="rounded-full p-1.5 text-[#bfae98] hover:bg-[#c59b62]/20 hover:text-[#faf3e8] transition"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Preview Kecil Tajam pada HP/Laptop */}
        <div className="mt-3 overflow-hidden rounded-lg border border-[#c59b62]/25 bg-[#0f0c0a] max-h-40 sm:max-h-48 flex items-center justify-center">
          <img
            src={optimizeMediaUrl(placed.memory.image_url, 800)}
            alt={placed.memory.title}
            className="max-h-40 sm:max-h-48 w-auto object-contain"
          />
        </div>

        {/* Metadata Tanggal & Lokasi */}
        {(placed.memory.memory_date || placed.memory.location) && (
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#c7b7a0]">
            {placed.memory.memory_date && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3.5 text-[#d5ac6e]" />
                {placed.memory.memory_date}
              </span>
            )}
            {placed.memory.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 text-[#d5ac6e]" />
                {placed.memory.location}
              </span>
            )}
          </div>
        )}

        {/* Deskripsi Lengkap */}
        <p className="mt-3 max-h-36 overflow-y-auto pr-1 text-sm leading-relaxed text-[#ede3d4] text-pretty whitespace-pre-line">
          {placed.memory.description || 'Momen indah tersimpan di galeri kita.'}
        </p>

        {/* Kontrol Navigasi Foto */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#c59b62]/20 pt-3">
          <button
            type="button"
            onClick={prevFrame}
            disabled={focusedFrameIdx === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-[#c59b62]/30 px-3 py-1.5 text-xs font-medium text-[#e9decb] hover:bg-[#c59b62]/15 disabled:opacity-35 transition"
          >
            <ChevronLeft className="size-4" />
            Sebelumnya
          </button>

          <button
            type="button"
            onClick={nextFrame}
            className="inline-flex items-center gap-1 rounded-lg bg-[#c59b62] px-3 py-1.5 text-xs font-semibold text-[#17120e] hover:bg-[#d8af75] transition"
          >
            {focusedFrameIdx === total - 1 ? 'Ruang Akhir' : 'Berikutnya'}
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
