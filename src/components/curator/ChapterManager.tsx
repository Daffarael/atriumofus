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
        className="rounded-2xl border border-[#e3d6c3] bg-[#fffdf9] p-5 space-y-3 shadow-xs"
      >
        <h3 className="font-serif-editorial text-xl font-semibold text-[#3b2d22]">
          Tambah Bab
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Judul Bab"
            className="rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22] focus:border-[#8f673a] focus:outline-none"
          />
          <input
            type="text"
            value={newSubtitle}
            onChange={(e) => setNewSubtitle(e.target.value)}
            placeholder="Subjudul"
            className="rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22] focus:border-[#8f673a] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#8f673a] px-4 py-2 text-sm font-semibold text-[#fffcf7] hover:bg-[#7b572f] transition"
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
              className="rounded-2xl border border-[#e3d6c3] bg-[#fffdf9] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
            >
              {isEditing ? (
                <div className="flex-1 space-y-2">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-lg border border-[#dfd2be] bg-white px-3 py-1.5 text-sm text-[#3b2d22]"
                  />
                  <input
                    type="text"
                    value={editSubtitle}
                    onChange={(e) => setEditSubtitle(e.target.value)}
                    className="w-full rounded-lg border border-[#dfd2be] bg-white px-3 py-1.5 text-xs text-[#6f5d4b]"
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
                      className="rounded-lg bg-[#8f673a] px-3 py-1 text-xs font-semibold text-white"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-[#dfd2be] px-3 py-1 text-xs text-[#6f5d4b]"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-serif-editorial text-xl font-semibold text-[#3b2d22]">
                      {chap.title}
                    </h4>
                    <span className="rounded-full bg-[#f3eadc] px-2.5 py-0.5 text-[11px] font-medium text-[#7b572f] tabular-nums">
                      {count} Foto
                    </span>
                  </div>
                  {chap.subtitle && <p className="text-xs text-[#7c6a58] mt-0.5">{chap.subtitle}</p>}
                </div>
              )}

              <div className="flex items-center gap-1.5 self-end sm:self-center">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleSwap(idx, -1)}
                  aria-label="Naikkan urutan bab"
                  className="rounded-lg border border-[#dfd2be] bg-white p-2 text-[#5c4a39] hover:bg-[#f5ede0] disabled:opacity-30"
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === sorted.length - 1}
                  onClick={() => handleSwap(idx, 1)}
                  aria-label="Turunkan urutan bab"
                  className="rounded-lg border border-[#dfd2be] bg-white p-2 text-[#5c4a39] hover:bg-[#f5ede0] disabled:opacity-30"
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
                  className="rounded-lg border border-[#dfd2be] bg-white p-2 text-[#5c4a39] hover:bg-[#f5ede0]"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={sorted.length <= 1}
                  onClick={() => setConfirmDeleteChap(chap)}
                  aria-label="Hapus bab"
                  className="rounded-lg border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50 disabled:opacity-30"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {confirmDeleteChap && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2a2016]/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#e3d6c3] bg-[#fffdf9] p-6 shadow-2xl">
            <h3 className="font-serif-editorial text-2xl font-semibold text-[#3b2d22]">
              Hapus “{confirmDeleteChap.title}”?
            </h3>
            <p className="mt-2 text-xs text-[#7c6a58]">
              Foto di dalam bab ini juga akan ikut terhapus.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteChap(null)}
                className="rounded-xl border border-[#dfd2be] px-4 py-2 text-xs text-[#5c4a39] hover:bg-[#f5ede0]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteChapter(confirmDeleteChap.id);
                  setConfirmDeleteChap(null);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
