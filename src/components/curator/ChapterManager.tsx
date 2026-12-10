import { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import type { Chapter } from '../../types/museum';

export function ChapterManager() {
  const bundle = useMuseumStore((s) => s.bundle);
  const createChapter = useMuseumStore((s) => s.createChapter);
  const updateChapter = useMuseumStore((s) => s.updateChapter);
  const deleteChapter = useMuseumStore((s) => s.deleteChapter);

  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [confirmDeleteChap, setConfirmDeleteChap] = useState<Chapter | null>(null);

  if (!bundle) return null;
  const sorted = [...bundle.chapters].sort((a, b) => a.sort_order - b.sort_order);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const maxOrder = sorted.reduce((acc, c) => Math.max(acc, c.sort_order), 0);
    await createChapter({
      title: newTitle.trim(),
      subtitle: newSubtitle.trim(),
      sort_order: maxOrder + 1,
    });
    setNewTitle('');
    setNewSubtitle('');
  };

  const handleSwap = async (idx: number, dir: -1 | 1) => {
    const a = sorted[idx];
    const b = sorted[idx + dir];
    if (!a || !b) return;
    await updateChapter(a.id, { sort_order: b.sort_order });
    await updateChapter(b.id, { sort_order: a.sort_order });
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-[#c59b62]/30 bg-[#171310] p-5 space-y-3"
      >
        <h3 className="font-serif-editorial text-xl font-semibold text-[#faf3e8]">
          Tambah Ruangan / Bab Baru
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Judul Bab (misal: Bab IV — Liburan Pertama)"
            className="rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
          />
          <input
            type="text"
            value={newSubtitle}
            onChange={(e) => setNewSubtitle(e.target.value)}
            placeholder="Subjudul di plakat gerbang lengkung..."
            className="rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#c59b62] px-4 py-2 text-sm font-semibold text-[#17120e] hover:bg-[#d8af75] transition"
        >
          <Plus className="size-4" />
          Tambah Bab
        </button>
      </form>

      <div className="space-y-3">
        {sorted.map((chap, idx) => {
          const count = bundle.memories.filter((m) => m.chapter_id === chap.id).length;
          const isEditing = editingId === chap.id;

          return (
            <div
              key={chap.id}
              className="rounded-2xl border border-[#c59b62]/25 bg-[#171310] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              {isEditing ? (
                <div className="flex-1 space-y-2">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-lg border border-[#c59b62]/40 bg-[#120e0c] px-3 py-1.5 text-sm text-[#faf3e8]"
                  />
                  <input
                    type="text"
                    value={editSubtitle}
                    onChange={(e) => setEditSubtitle(e.target.value)}
                    className="w-full rounded-lg border border-[#c59b62]/30 bg-[#120e0c] px-3 py-1.5 text-xs text-[#dfd2be]"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await updateChapter(chap.id, {
                          title: editTitle.trim() || chap.title,
                          subtitle: editSubtitle.trim(),
                        });
                        setEditingId(null);
                      }}
                      className="rounded-lg bg-[#c59b62] px-3 py-1 text-xs font-semibold text-[#17120e]"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-[#c59b62]/30 px-3 py-1 text-xs text-[#cabda9]"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-serif-editorial text-xl font-semibold text-[#f5ecde]">
                      {chap.title}
                    </h4>
                    <span className="rounded-full bg-[#c59b62]/20 px-2 py-0.5 text-[11px] text-[#e5c288] tabular-nums">
                      {count} Foto
                    </span>
                  </div>
                  <p className="text-xs text-[#9c8e7b] mt-0.5">{chap.subtitle}</p>
                </div>
              )}

              <div className="flex items-center gap-1.5 self-end sm:self-center">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleSwap(idx, -1)}
                  aria-label="Naikkan urutan bab"
                  className="rounded-lg border border-[#c59b62]/25 p-2 text-[#d9cbb7] hover:bg-[#c59b62]/15 disabled:opacity-30"
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === sorted.length - 1}
                  onClick={() => handleSwap(idx, 1)}
                  aria-label="Turunkan urutan bab"
                  className="rounded-lg border border-[#c59b62]/25 p-2 text-[#d9cbb7] hover:bg-[#c59b62]/15 disabled:opacity-30"
                >
                  <ArrowDown className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(chap.id);
                    setEditTitle(chap.title);
                    setEditSubtitle(chap.subtitle);
                  }}
                  aria-label="Edit bab"
                  className="rounded-lg border border-[#c59b62]/25 p-2 text-[#d9cbb7] hover:bg-[#c59b62]/15"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={sorted.length <= 1}
                  onClick={() => setConfirmDeleteChap(chap)}
                  aria-label="Hapus bab"
                  className="rounded-lg border border-red-500/30 p-2 text-red-400 hover:bg-red-950/40 disabled:opacity-30"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* AlertDialog Konfirmasi Hapus Bab */}
      {confirmDeleteChap && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#191411] p-6 shadow-2xl">
            <h3 className="font-serif-editorial text-2xl font-semibold text-[#faf3e8]">
              Hapus Ruangan “{confirmDeleteChap.title}”?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#cfc1ad]">
              Menghapus bab ini juga akan menghapus seluruh foto yang ada di dalamnya. Pindahkan dulu foto ke bab lain jika masih ingin menyimpannya.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteChap(null)}
                className="rounded-xl border border-[#c59b62]/30 px-4 py-2 text-xs text-[#e5d8c5]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteChapter(confirmDeleteChap.id);
                  setConfirmDeleteChap(null);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
              >
                Ya, Hapus Bab
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
