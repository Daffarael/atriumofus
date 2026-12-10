import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Download,
  ImagePlus,
  LogOut,
  Music2,
  Pencil,
  RotateCcw,
  Save,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { getMuseumRepository } from '../../lib/repository';
import { optimizeMediaUrl } from '../../lib/utils';
import type { Memory } from '../../types/museum';
import { ChapterManager } from './ChapterManager';
import { CuratorAuthGate } from './CuratorAuthGate';
import { MemoryEditorModal } from './MemoryEditorModal';

type TabKey = 'memories' | 'chapters' | 'settings' | 'guestbook';

export function CuratorStudio({ onBackToMuseum }: { onBackToMuseum: () => void }) {
  return (
    <CuratorAuthGate onBackToMuseum={onBackToMuseum}>
      {({ onSignOut }) => (
        <CuratorDashboard
          onSignOut={onSignOut}
          onBackToMuseum={onBackToMuseum}
        />
      )}
    </CuratorAuthGate>
  );
}

function CuratorDashboard({
  onSignOut,
  onBackToMuseum,
}: {
  onSignOut: () => void;
  onBackToMuseum: () => void;
}) {
  const repo = getMuseumRepository();
  const bundle = useMuseumStore((s) => s.bundle);
  const createMemory = useMuseumStore((s) => s.createMemory);
  const updateMemory = useMuseumStore((s) => s.updateMemory);
  const deleteMemory = useMuseumStore((s) => s.deleteMemory);
  const saveSettings = useMuseumStore((s) => s.saveSettings);
  const deleteGuestbook = useMuseumStore((s) => s.deleteGuestbook);
  const importFullBundle = useMuseumStore((s) => s.importFullBundle);
  const resetPlaceholder = useMuseumStore((s) => s.resetPlaceholder);

  const [tab, setTab] = useState<TabKey>('memories');
  const [filterChapter, setFilterChapter] = useState<string>('all');
  const [editingMemory, setEditingMemory] = useState<Memory | null>(null);
  const [showMemoryModal, setShowMemoryModal] = useState(false);
  const [confirmDeleteMem, setConfirmDeleteMem] = useState<Memory | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [settingsDraft, setSettingsDraft] = useState(() => bundle?.settings);
  const [dapaCode, setDapaCode] = useState('');
  const [najemyCode, setNajemyCode] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState('');
  const [uploadingAudio, setUploadingAudio] = useState(false);

  useEffect(() => {
    repo
      .getAccessPasses()
      .then((passes) => {
        const dapa = passes.find((p) => p.role === 'dapa');
        const najemy = passes.find((p) => p.role === 'najemy');
        if (dapa) setDapaCode(dapa.access_code);
        if (najemy) setNajemyCode(najemy.access_code);
      })
      .catch(() => {});
  }, [repo]);

  if (!bundle) return null;

  const activeSettings = settingsDraft || bundle.settings;
  const sortedChapters = [...bundle.chapters].sort((a, b) => a.sort_order - b.sort_order);
  const sortedMemories = [...bundle.memories]
    .filter((m) => filterChapter === 'all' || m.chapter_id === filterChapter)
    .sort((a, b) => a.sort_order - b.sort_order);

  const handleSaveMemory = async (payload: {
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
  }) => {
    if (payload.id) {
      const { id, ...patch } = payload;
      await updateMemory(id, patch);
    } else {
      const { id: _id, ...input } = payload;
      await createMemory(input);
    }
  };

  const handleMoveMemory = async (idx: number, dir: -1 | 1) => {
    const a = sortedMemories[idx];
    const b = sortedMemories[idx + dir];
    if (!a || !b) return;
    await updateMemory(a.id, { sort_order: b.sort_order });
    await updateMemory(b.id, { sort_order: a.sort_order });
  };

  const handleSaveSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSettings) return;
    setSavingSettings(true);
    setSettingsStatus('');
    try {
      await saveSettings({
        exhibition_title: activeSettings.exhibition_title,
        exhibition_subtitle: activeSettings.exhibition_subtitle,
        foyer_intro: activeSettings.foyer_intro,
        sender_name: activeSettings.sender_name,
        recipient_name: activeSettings.recipient_name,
        finale_letter_title: activeSettings.finale_letter_title,
        finale_letter_body: activeSettings.finale_letter_body,
        audio_url: activeSettings.audio_url,
        audio_title: activeSettings.audio_title,
        ...(repo.mode === 'local'
          ? {
              dapa_access_code: dapaCode.trim() || 'DAPA01',
              najemy_access_code: najemyCode.trim() || 'NAJEMY02',
            }
          : {}),
      });
      if (dapaCode.trim() && najemyCode.trim()) {
        await repo.updateAccessPass('dapa', dapaCode.trim());
        await repo.updateAccessPass('najemy', najemyCode.trim());
      }
      setSettingsStatus('Tersimpan.');
    } catch (err: any) {
      setSettingsStatus(err?.message || 'Gagal menyimpan.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeSettings) return;
    setUploadingAudio(true);
    try {
      const res = await repo.uploadAudio(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '');
      setSettingsDraft({
        ...activeSettings,
        audio_url: res.url,
        audio_title: activeSettings.audio_title || cleanName,
      });
    } catch (err: any) {
      setSettingsStatus(err?.message || 'Gagal mengunggah audio.');
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleExportJson = async () => {
    const data = await repo.exportBundle();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atriumofus-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = JSON.parse(text);
    await importFullBundle(parsed);
    setSettingsDraft(parsed.settings);
    setSettingsStatus('Data berhasil diimpor.');
  };

  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100 pb-16">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToMuseum}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-zinc-100 hover:bg-white/10 transition"
            >
              <ArrowLeft className="size-4" />
              Lihat Museum
            </button>
            <h1 className="font-serif-editorial text-xl sm:text-2xl font-semibold text-white">
              Editor Kenangan
            </h1>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-1.5 text-xs text-zinc-300 hover:bg-red-950/30 hover:text-red-300 transition"
          >
            <LogOut className="size-3.5" />
            Keluar
          </button>
        </div>

        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
          {[
            { id: 'memories' as TabKey, label: `Foto (${bundle.memories.length})` },
            { id: 'chapters' as TabKey, label: `Bab (${bundle.chapters.length})` },
            { id: 'settings' as TabKey, label: 'Pengaturan' },
            { id: 'guestbook' as TabKey, label: `Buku Tamu (${bundle.guestbook.length})` },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`border-b-2 px-4 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? 'border-white text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-6">
        {tab === 'memories' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <select
                value={filterChapter}
                onChange={(e) => setFilterChapter(e.target.value)}
                className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white"
              >
                <option value="all">Semua Bab ({bundle.memories.length})</option>
                {sortedChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setEditingMemory(null);
                  setShowMemoryModal(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 shadow hover:bg-zinc-200 transition"
              >
                <ImagePlus className="size-4" />
                Tambah Foto
              </button>
            </div>

            {sortedMemories.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-zinc-900/50 p-12 text-center">
                <p className="text-sm text-zinc-400">Belum ada foto.</p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingMemory(null);
                    setShowMemoryModal(true);
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-200"
                >
                  <ImagePlus className="size-4" />
                  Tambah Foto
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {sortedMemories.map((mem, idx) => {
                  const chap = bundle.chapters.find((c) => c.id === mem.chapter_id);
                  return (
                    <div
                      key={mem.id}
                      className="flex flex-col justify-between rounded-2xl border border-white/10 bg-zinc-900/75 overflow-hidden shadow-lg"
                    >
                      <div>
                        <div className="relative h-48 bg-black/40 flex items-center justify-center overflow-hidden">
                          <img
                            src={optimizeMediaUrl(mem.image_url, 600)}
                            alt={mem.title}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute left-2.5 top-2.5 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-mono-plaque text-zinc-200 tabular-nums">
                            #{idx + 1}
                          </div>
                          {mem.is_featured && (
                            <div className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-zinc-900">
                              <Star className="size-3" /> Sorotan
                            </div>
                          )}
                        </div>
                        <div className="p-4">
                          <div className="text-[11px] text-zinc-400 truncate">
                            {chap?.title || 'Tanpa Bab'}{mem.memory_date ? ` • ${mem.memory_date}` : ''}
                          </div>
                          <h3 className="font-serif-editorial mt-1 text-xl font-semibold text-white line-clamp-1">
                            {mem.title}
                          </h3>
                          {mem.description && (
                            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400 line-clamp-3">
                              {mem.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5 bg-black/20">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveMemory(idx, -1)}
                            aria-label="Geser ke atas"
                            className="rounded-lg border border-white/15 p-1.5 text-zinc-300 hover:bg-white/10 disabled:opacity-30"
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sortedMemories.length - 1}
                            onClick={() => handleMoveMemory(idx, 1)}
                            aria-label="Geser ke bawah"
                            className="rounded-lg border border-white/15 p-1.5 text-zinc-300 hover:bg-white/10 disabled:opacity-30"
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                        </div>

                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMemory(mem);
                              setShowMemoryModal(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10"
                          >
                            <Pencil className="size-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMem(mem)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-400 hover:bg-red-950/40"
                          >
                            <Trash2 className="size-3" /> Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'chapters' && <ChapterManager />}

        {tab === 'settings' && activeSettings && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveSettingsSubmit}
              className="rounded-2xl border border-white/10 bg-zinc-900/75 p-6 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Judul Pameran</label>
                  <input
                    type="text"
                    value={activeSettings.exhibition_title}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, exhibition_title: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Subjudul</label>
                  <input
                    type="text"
                    value={activeSettings.exhibition_subtitle}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, exhibition_subtitle: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Pengirim</label>
                  <input
                    type="text"
                    value={activeSettings.sender_name}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, sender_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Penerima</label>
                  <input
                    type="text"
                    value={activeSettings.recipient_name}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, recipient_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Pengantar Foyer</label>
                <textarea
                  rows={3}
                  value={activeSettings.foyer_intro}
                  onChange={(e) =>
                    setSettingsDraft({ ...activeSettings, foyer_intro: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white"
                />
              </div>

              <div className="border-t border-white/10 pt-4 space-y-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Judul Surat Penutup</label>
                  <input
                    type="text"
                    value={activeSettings.finale_letter_title}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...activeSettings,
                        finale_letter_title: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Isi Surat Penutup</label>
                  <textarea
                    rows={5}
                    value={activeSettings.finale_letter_body}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...activeSettings,
                        finale_letter_body: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="border-t border-white/10 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs text-zinc-400">Musik Latar (.mp3)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={activeSettings.audio_title || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...activeSettings, audio_title: e.target.value })
                      }
                      placeholder="Judul lagu..."
                      className="flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/15">
                      <Music2 className="size-3.5" />
                      <span>{uploadingAudio ? '...' : 'MP3'}</span>
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={handleAudioUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={activeSettings.audio_url || ''}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...activeSettings,
                        audio_url: e.target.value.trim() || null,
                      })
                    }
                    placeholder="URL .mp3 (opsional)..."
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 text-xs text-zinc-300"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Kode Dapa</label>
                    <input
                      type="text"
                      value={dapaCode}
                      onChange={(e) => setDapaCode(e.target.value)}
                      placeholder="DAPA01"
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Kode Najemy</label>
                    <input
                      type="text"
                      value={najemyCode}
                      onChange={(e) => setNajemyCode(e.target.value)}
                      placeholder="NAJEMY02"
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
                <span className="text-xs text-emerald-400">{settingsStatus}</span>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-200 disabled:opacity-50 transition"
                >
                  <Save className="size-4" />
                  {savingSettings ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-white/10 bg-zinc-900/75 p-5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-medium text-zinc-200">Backup Data</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/10"
                >
                  <Download className="size-3.5" /> Ekspor JSON
                </button>
                {repo.mode === 'local' && (
                  <>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/10">
                      <Upload className="size-3.5" /> Impor JSON
                      <input
                        type="file"
                        accept="application/json"
                        onChange={handleImportJson}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 px-3.5 py-2 text-xs text-red-400 hover:bg-red-950/30"
                    >
                      <RotateCcw className="size-3.5" /> Reset
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'guestbook' && (
          <div className="space-y-4">
            {bundle.guestbook.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-zinc-400">
                Belum ada pesan.
              </div>
            ) : (
              <div className="space-y-3">
                {bundle.guestbook.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-start justify-between gap-4 rounded-2xl border border-white/10 bg-zinc-900/75 p-5"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-zinc-300">
                        <span className="font-semibold">{g.author_name}</span>
                        <span>•</span>
                        <span className="text-zinc-500">
                          {new Date(g.created_at).toLocaleString('id-ID')}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-zinc-200 whitespace-pre-line">{g.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteGuestbook(g.id)}
                      aria-label="Hapus pesan"
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-950/40 hover:text-red-400 transition"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {showMemoryModal && (
        <MemoryEditorModal
          chapters={sortedChapters}
          initialMemory={editingMemory}
          defaultSortOrder={bundle.memories.length + 1}
          onClose={() => setShowMemoryModal(false)}
          onSave={handleSaveMemory}
        />
      )}

      {confirmDeleteMem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-zinc-900 p-6 shadow-2xl">
            <h3 className="font-serif-editorial text-2xl font-semibold text-white">
              Hapus “{confirmDeleteMem.title}”?
            </h3>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteMem(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs text-zinc-300"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteMemory(confirmDeleteMem.id);
                  setConfirmDeleteMem(null);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-zinc-900 p-6 shadow-2xl">
            <h3 className="font-serif-editorial text-2xl font-semibold text-white">
              Reset ke Data Awal?
            </h3>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs text-zinc-300"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await resetPlaceholder();
                  setConfirmReset(false);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
