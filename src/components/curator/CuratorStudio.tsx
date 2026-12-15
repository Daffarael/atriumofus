import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Download,
  GripVertical,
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
import { CreamCombobox } from '../ui/CreamCombobox';
import { ChapterManager } from './ChapterManager';
import { MemoryEditorModal } from './MemoryEditorModal';

type TabKey = 'memories' | 'chapters' | 'settings' | 'guestbook';

export function CuratorStudio({ onBackToMuseum }: { onBackToMuseum: () => void }) {
  const repo = getMuseumRepository();
  const bundle = useMuseumStore((s) => s.bundle);
  const signOutCurator = useMuseumStore((s) => s.signOutCurator);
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
  const [draggedMemId, setDraggedMemId] = useState<string | null>(null);
  const [dragOverMemId, setDragOverMemId] = useState<string | null>(null);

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

  const handleDropMemory = async (targetId: string) => {
    if (!draggedMemId || draggedMemId === targetId) {
      setDraggedMemId(null);
      setDragOverMemId(null);
      return;
    }
    const fromIdx = sortedMemories.findIndex((m) => m.id === draggedMemId);
    const toIdx = sortedMemories.findIndex((m) => m.id === targetId);
    setDraggedMemId(null);
    setDragOverMemId(null);
    if (fromIdx === -1 || toIdx === -1) return;

    const orderPool = sortedMemories
      .map((m, idx) => m.sort_order || idx + 1)
      .sort((a, b) => a - b);
    // Pastikan tiap slot unik bila ada sort_order kembar
    for (let i = 1; i < orderPool.length; i++) {
      if (orderPool[i] <= orderPool[i - 1]) {
        orderPool[i] = orderPool[i - 1] + 1;
      }
    }

    const reordered = [...sortedMemories];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    for (let i = 0; i < reordered.length; i++) {
      const nextOrder = orderPool[i];
      if (reordered[i].sort_order !== nextOrder) {
        await updateMemory(reordered[i].id, { sort_order: nextOrder });
      }
    }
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
    setSettingsStatus('');
    try {
      const res = await repo.uploadAudio(file);
      const fileTitle = file.name.replace(/\.[^.]+$/, '');
      setSettingsDraft({
        ...activeSettings,
        audio_url: res.url,
        audio_title: fileTitle,
      });
      setSettingsStatus('MP3 berhasil diunggah. Klik Simpan untuk menerapkan.');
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

  const handleSignOut = async () => {
    await signOutCurator();
    onBackToMuseum();
  };

  return (
    <div className="min-h-dvh bg-[#f6f0e6] text-[#3b2d22] pb-16">
      <header className="sticky top-0 z-30 border-b border-[#e3d6c3] bg-[#fbf7f0]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToMuseum}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-xs font-medium text-[#3b2d22] hover:bg-[#f5ede0] transition"
            >
              <ArrowLeft className="size-4" />
              Lihat Museum
            </button>
            <h1 className="font-serif-editorial text-xl sm:text-2xl font-semibold text-[#3b2d22]">
              Editor Autrium of Us
            </h1>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd2be] bg-white px-3 py-1.5 text-xs text-[#6f5d4b] hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition"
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
                    ? 'border-[#8f673a] text-[#3b2d22]'
                    : 'border-transparent text-[#8a7763] hover:text-[#3b2d22]'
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
              <CreamCombobox
                value={filterChapter}
                onChange={setFilterChapter}
                className="w-60"
                options={[
                  { value: 'all', label: `Semua Bab (${bundle.memories.length})` },
                  ...sortedChapters.map((c) => ({ value: c.id, label: c.title })),
                ]}
              />

              <button
                type="button"
                onClick={() => {
                  setEditingMemory(null);
                  setShowMemoryModal(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#8f673a] px-4 py-2.5 text-sm font-semibold text-[#fffcf7] shadow-xs hover:bg-[#7b572f] transition"
              >
                <ImagePlus className="size-4" />
                Tambah Foto
              </button>
            </div>

            {sortedMemories.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#d9cab3] bg-[#fffdf9] p-12 text-center">
                <p className="text-sm text-[#7c6a58]">Belum ada foto.</p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingMemory(null);
                    setShowMemoryModal(true);
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#8f673a] px-4 py-2 text-xs font-semibold text-[#fffcf7] hover:bg-[#7b572f]"
                >
                  <ImagePlus className="size-4" />
                  Tambah Foto
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {sortedMemories.map((mem, idx) => {
                  const chap = bundle.chapters.find((c) => c.id === mem.chapter_id);
                  const isDragging = draggedMemId === mem.id;
                  const isDragOver = dragOverMemId === mem.id && draggedMemId !== mem.id;
                  return (
                    <div
                      key={mem.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedMemId(mem.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', mem.id);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverMemId !== mem.id) setDragOverMemId(mem.id);
                      }}
                      onDragLeave={() => {
                        if (dragOverMemId === mem.id) setDragOverMemId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropMemory(mem.id);
                      }}
                      onDragEnd={() => {
                        setDraggedMemId(null);
                        setDragOverMemId(null);
                      }}
                      className={`flex flex-col justify-between rounded-2xl border bg-[#fffdf9] overflow-hidden shadow-xs cursor-grab active:cursor-grabbing transition ${
                        isDragging
                          ? 'opacity-45 border-[#8f673a]'
                          : isDragOver
                          ? 'border-[#8f673a] ring-2 ring-[#8f673a]/40'
                          : 'border-[#e3d6c3]'
                      }`}
                    >
                      <div>
                        <div className="relative h-56 bg-[#f3eadc] flex items-center justify-center overflow-hidden p-2">
                          <img
                            src={optimizeMediaUrl(mem.image_url, 800)}
                            alt={mem.title}
                            className="max-h-full max-w-full rounded-lg object-contain pointer-events-none"
                          />
                          <div className="absolute left-2.5 top-2.5 rounded-full bg-[#3b2d22]/80 px-2.5 py-0.5 text-[11px] font-mono-plaque text-[#fffcf7] tabular-nums">
                            #{idx + 1}
                          </div>
                          {mem.is_featured && (
                            <div className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#8f673a] px-2.5 py-0.5 text-[10px] font-bold text-[#fffcf7]">
                              <Star className="size-3" /> Sorotan
                            </div>
                          )}
                        </div>
                        <div className="p-4">
                          <div className="text-[11px] text-[#8a755f] leading-snug">
                            {chap?.title || 'Tanpa Bab'}{mem.memory_date ? ` • ${mem.memory_date}` : ''}
                          </div>
                          <h3 className="font-serif-editorial mt-1 text-xl font-semibold text-[#3b2d22] leading-snug">
                            {mem.title}
                          </h3>
                          {mem.description && (
                            <p className="mt-1.5 text-xs leading-relaxed text-[#6f5d4b] whitespace-pre-line">
                              {mem.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-[#eee4d5] px-4 py-2.5 bg-[#faf5ec]">
                        <span
                          aria-label="Seret untuk urutkan"
                          className="p-1 text-[#a59481] hover:text-[#6f5d4b] cursor-grab active:cursor-grabbing transition"
                        >
                          <GripVertical className="size-4" />
                        </span>

                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMemory(mem);
                              setShowMemoryModal(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#dfd2be] bg-white px-2.5 py-1 text-xs text-[#3b2d22] hover:bg-[#f5ede0]"
                          >
                            <Pencil className="size-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMem(mem)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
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
              className="rounded-2xl border border-[#e3d6c3] bg-[#fffdf9] p-6 space-y-5 shadow-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5c4a39] mb-1">Judul Pameran</label>
                  <input
                    type="text"
                    value={activeSettings.exhibition_title}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, exhibition_title: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5c4a39] mb-1">Subjudul</label>
                  <input
                    type="text"
                    value={activeSettings.exhibition_subtitle}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, exhibition_subtitle: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5c4a39] mb-1">Pengirim</label>
                  <input
                    type="text"
                    value={activeSettings.sender_name}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, sender_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5c4a39] mb-1">Penerima</label>
                  <input
                    type="text"
                    value={activeSettings.recipient_name}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, recipient_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5c4a39] mb-1">Pengantar Foyer</label>
                <textarea
                  rows={3}
                  value={activeSettings.foyer_intro}
                  onChange={(e) =>
                    setSettingsDraft({ ...activeSettings, foyer_intro: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22]"
                />
              </div>

              <div className="border-t border-[#eee4d5] pt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#5c4a39] mb-1">Judul Surat Penutup</label>
                  <input
                    type="text"
                    value={activeSettings.finale_letter_title}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...activeSettings,
                        finale_letter_title: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5c4a39] mb-1">Isi Surat Penutup</label>
                  <textarea
                    rows={5}
                    value={activeSettings.finale_letter_body}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...activeSettings,
                        finale_letter_body: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22]"
                  />
                </div>
              </div>

              <div className="border-t border-[#eee4d5] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5c4a39] mb-1">
                    Lagu Latar (Upload MP3)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={activeSettings.audio_title || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...activeSettings, audio_title: e.target.value })
                      }
                      placeholder="Judul lagu..."
                      className="flex-1 rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-xs text-[#3b2d22]"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#8f673a] px-3.5 py-2 text-xs font-semibold text-[#fffcf7] hover:bg-[#7b572f] transition">
                      <Music2 className="size-3.5" />
                      <span>{uploadingAudio ? 'Mengunggah...' : 'Upload MP3'}</span>
                      <input
                        type="file"
                        accept=".mp3,audio/mpeg,audio/*"
                        onChange={handleAudioUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-[#5c4a39] mb-1">Kode Dapa</label>
                    <input
                      type="text"
                      value={dapaCode}
                      onChange={(e) => setDapaCode(e.target.value)}
                      placeholder="DAPA01"
                      className="w-full rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5c4a39] mb-1">Kode Najemy</label>
                    <input
                      type="text"
                      value={najemyCode}
                      onChange={(e) => setNajemyCode(e.target.value)}
                      placeholder="NAJEMY02"
                      className="w-full rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-sm text-[#3b2d22] font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#eee4d5]">
                <span className="text-xs font-medium text-emerald-700">{settingsStatus}</span>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#8f673a] px-5 py-2.5 text-sm font-semibold text-[#fffcf7] hover:bg-[#7b572f] disabled:opacity-50 transition"
                >
                  <Save className="size-4" />
                  {savingSettings ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-[#e3d6c3] bg-[#fffdf9] p-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <span className="text-sm font-medium text-[#3b2d22]">Backup Data</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-xs text-[#3b2d22] hover:bg-[#f5ede0]"
                >
                  <Download className="size-3.5" /> Ekspor JSON
                </button>
                {repo.mode === 'local' && (
                  <>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2 text-xs text-[#3b2d22] hover:bg-[#f5ede0]">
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs text-red-600 hover:bg-red-50"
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
              <div className="rounded-2xl border border-dashed border-[#d9cab3] bg-[#fffdf9] p-10 text-center text-sm text-[#7c6a58]">
                Belum ada pesan.
              </div>
            ) : (
              <div className="space-y-3">
                {bundle.guestbook.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-start justify-between gap-4 rounded-2xl border border-[#e3d6c3] bg-[#fffdf9] p-5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#7c6a58]">
                        <span className="font-semibold text-[#3b2d22]">{g.author_name}</span>
                        <span>•</span>
                        <span>
                          {new Date(g.created_at).toLocaleString('id-ID')}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-[#4a392b] whitespace-pre-line">{g.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteGuestbook(g.id)}
                      aria-label="Hapus pesan"
                      className="rounded-lg p-1.5 text-[#8a755f] hover:bg-red-50 hover:text-red-600 transition"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2a2016]/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#e3d6c3] bg-[#fffdf9] p-6 shadow-2xl">
            <h3 className="font-serif-editorial text-2xl font-semibold text-[#3b2d22]">
              Hapus “{confirmDeleteMem.title}”?
            </h3>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteMem(null)}
                className="rounded-xl border border-[#dfd2be] px-4 py-2 text-xs text-[#5c4a39] hover:bg-[#f5ede0]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteMemory(confirmDeleteMem.id);
                  setConfirmDeleteMem(null);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2a2016]/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#e3d6c3] bg-[#fffdf9] p-6 shadow-2xl">
            <h3 className="font-serif-editorial text-2xl font-semibold text-[#3b2d22]">
              Reset ke Data Awal?
            </h3>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-[#dfd2be] px-4 py-2 text-xs text-[#5c4a39] hover:bg-[#f5ede0]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await resetPlaceholder();
                  setConfirmReset(false);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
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
