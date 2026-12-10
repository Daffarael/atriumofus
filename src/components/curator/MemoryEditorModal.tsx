import { useState } from 'react';
import { ImagePlus, Loader2, Star, X } from 'lucide-react';
import { getMuseumRepository } from '../../lib/repository';
import { detectImageAspectRatio } from '../../lib/utils';
import type { Chapter, Memory } from '../../types/museum';

interface MemoryEditorModalProps {
  chapters: Chapter[];
  initialMemory: Memory | null;
  defaultSortOrder: number;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    chapter_id: string;
    title: string;
    memory_date: string;
    location: string;
    description: string;
    image_url: string;
    cloudinary_public_id?: string | null;
    aspect_ratio: number;
    sort_order: number;
    is_featured: boolean;
  }) => Promise<void>;
}

export function MemoryEditorModal({
  chapters,
  initialMemory,
  defaultSortOrder,
  onClose,
  onSave,
}: MemoryEditorModalProps) {
  const repo = getMuseumRepository();
  const [title, setTitle] = useState(initialMemory?.title || '');
  const [chapterId, setChapterId] = useState(
    initialMemory?.chapter_id || chapters[0]?.id || ''
  );
  const [memoryDate, setMemoryDate] = useState(initialMemory?.memory_date || '');
  const [location, setLocation] = useState(initialMemory?.location || '');
  const [description, setDescription] = useState(initialMemory?.description || '');
  const [imageUrl, setImageUrl] = useState(initialMemory?.image_url || '');
  const [publicId, setPublicId] = useState<string | null>(
    initialMemory?.cloudinary_public_id || null
  );
  const [aspectRatio, setAspectRatio] = useState<number>(
    initialMemory?.aspect_ratio || 1.3333
  );
  const [sortOrder, setSortOrder] = useState<number>(
    initialMemory?.sort_order ?? defaultSortOrder
  );
  const [isFeatured, setIsFeatured] = useState<boolean>(
    initialMemory?.is_featured ?? false
  );

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const res = await repo.uploadImage(file);
      setImageUrl(res.url);
      setPublicId(res.publicId ?? null);
      if (res.aspectRatio) {
        setAspectRatio(res.aspectRatio);
      } else {
        setAspectRatio(await detectImageAspectRatio(res.url));
      }
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl.trim()) {
      setErrorMsg('Pilih atau unggah foto kenangan terlebih dahulu.');
      return;
    }
    if (!chapterId) {
      setErrorMsg('Pilih minimal satu Bab / Ruangan terlebih dahulu.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const ratio = await detectImageAspectRatio(imageUrl.trim());
      await onSave({
        id: initialMemory?.id,
        chapter_id: chapterId,
        title: title.trim() || 'Momen Tanpa Judul',
        memory_date: memoryDate.trim(),
        location: location.trim(),
        description: description.trim(),
        image_url: imageUrl.trim(),
        cloudinary_public_id: publicId,
        aspect_ratio: ratio || aspectRatio,
        sort_order: Number(sortOrder) || 1,
        is_featured: isFeatured,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan kenangan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-2xl border border-[#c59b62]/40 bg-[#181411] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#c59b62]/20 px-6 py-4">
          <h2 className="font-serif-editorial text-2xl font-semibold text-[#faf3e8]">
            {initialMemory ? 'Edit Bingkai Kenangan' : 'Tambah Kenangan Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="rounded-full p-1.5 text-[#cabda9] hover:bg-[#c59b62]/20"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          {/* Upload Foto & Pratinjau */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center rounded-xl border border-dashed border-[#c59b62]/40 bg-[#120e0c] p-4">
            <div className="flex h-44 items-center justify-center overflow-hidden rounded-lg bg-[#0d0a08] border border-[#c59b62]/15">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Pratinjau foto"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-[#7d705f]">Pratinjau Foto</span>
              )}
            </div>

            <div className="space-y-3">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#c59b62] px-4 py-2.5 text-xs font-semibold text-[#17120e] hover:bg-[#d8af75] transition">
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ImagePlus className="size-4" />
                )}
                <span>
                  {uploading
                    ? 'Mengunggah...'
                    : repo.mode === 'cloud'
                    ? 'Unggah ke Cloudinary'
                    : 'Pilih Foto dari Perangkat'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block text-[11px] text-[#9e907c] mb-1">
                  Atau tempel URL foto langsung:
                </label>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... atau /placeholders/..."
                  className="w-full rounded-lg border border-[#c59b62]/25 bg-[#191411] px-3 py-1.5 text-xs text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
                />
              </div>

              <div className="text-[11px] text-[#b4a48e]">
                Rasio bingkai terdeteksi:{' '}
                <strong className="text-[#e6c286]">
                  {aspectRatio > 1.05
                    ? 'Landscape (Horizontal)'
                    : aspectRatio < 0.95
                    ? 'Portrait (Tegak)'
                    : 'Persegi'}
                </strong>{' '}
                ({aspectRatio})
              </div>
            </div>
          </div>

          {/* Metadata & Judul */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#d6c7b2] mb-1">
                Judul Kenangan *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Senja Pertama di Pantai"
                className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#d6c7b2] mb-1">
                Ruangan / Bab *
              </label>
              <select
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
              >
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#d6c7b2] mb-1">
                Tanggal / Bulan
              </label>
              <input
                type="text"
                value={memoryDate}
                onChange={(e) => setMemoryDate(e.target.value)}
                placeholder="Misal: 14 Nov 2026"
                className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#d6c7b2] mb-1">
                Lokasi
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Misal: Kota Solok"
                className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#d6c7b2] mb-1">
                Urutan Pajangan
              </label>
              <input
                type="number"
                min={1}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#d6c7b2] mb-1">
              Deskripsi / Cerita di Sebelah Foto
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tuliskan cerita di balik momen ini untuk tampil pada plakat museum..."
              className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2.5 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#e5d8c5] cursor-pointer">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="size-4 accent-[#c59b62]"
            />
            <Star className="size-3.5 text-[#d7ac6c]" />
            <span>Tandai sebagai Sorotan Utama di Ruang Akhir (The Golden Sanctuary)</span>
          </label>

          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[#c59b62]/20">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#c59b62]/30 px-4 py-2 text-sm text-[#ddd0bc] hover:bg-[#c59b62]/15 transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-xl bg-[#c59b62] px-5 py-2 text-sm font-semibold text-[#17120e] hover:bg-[#d8af75] disabled:opacity-50 transition"
            >
              {saving ? 'Menyimpan...' : 'Simpan ke Museum'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
