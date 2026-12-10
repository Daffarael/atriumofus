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
      setErrorMsg('Pilih atau unggah foto terlebih dahulu.');
      return;
    }
    if (!chapterId) {
      setErrorMsg('Pilih minimal satu Bab terlebih dahulu.');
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
      setErrorMsg(err?.message || 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-2xl border border-white/12 bg-zinc-900 text-zinc-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-serif-editorial text-2xl font-semibold text-white">
            {initialMemory ? 'Edit Foto' : 'Tambah Foto'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center rounded-xl border border-dashed border-white/15 bg-black/25 p-4">
            <div className="flex h-44 items-center justify-center overflow-hidden rounded-lg bg-black/40 border border-white/10">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Pratinjau foto"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-zinc-500">Pratinjau Foto</span>
              )}
            </div>

            <div className="space-y-3">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-200 transition">
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ImagePlus className="size-4" />
                )}
                <span>{uploading ? 'Mengunggah...' : 'Pilih / Unggah Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Atau tempel URL foto..."
                className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-white/35 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Judul *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul foto"
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Bab *
              </label>
              <select
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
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
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Tanggal
              </label>
              <input
                type="text"
                value={memoryDate}
                onChange={(e) => setMemoryDate(e.target.value)}
                placeholder="14 Nov 2026"
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Lokasi
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Lokasi"
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Urutan
              </label>
              <input
                type="number"
                min={1}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              Cerita / Catatan
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Cerita di balik foto ini..."
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white focus:border-white/35 focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="size-4 accent-white"
            />
            <Star className="size-3.5 text-zinc-300" />
            <span>Sorotan Utama</span>
          </label>

          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2 text-sm text-zinc-300 hover:bg-white/10 transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-xl bg-white px-5 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-200 disabled:opacity-50 transition"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
