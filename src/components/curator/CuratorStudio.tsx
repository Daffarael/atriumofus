import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Cloud,
  Download,
  HardDrive,
  ImagePlus,
  KeyRound,
  Layers,
  LogOut,
  MessageSquareHeart,
  Music2,
  Pencil,
  RotateCcw,
  Save,
  Settings,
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
      {({ adminEmail, onSignOut }) => (
        <CuratorDashboard
          adminEmail={adminEmail}
          onSignOut={onSignOut}
          onBackToMuseum={onBackToMuseum}
        />
      )}
    </CuratorAuthGate>
  );
}

function CuratorDashboard({
  adminEmail,
  onSignOut,
  onBackToMuseum,
}: {
  adminEmail: string;
  onSignOut: () => void;
  onBackToMuseum: () => void;
}) {
  const repo = getMuseumRepository();
  const bundle = useMuseumStore((s) => s.bundle);
  const storageMode = useMuseumStore((s) => s.storageMode);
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

  // Form pengaturan lokal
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
      setSettingsStatus('Pengaturan museum, surat & kedua kode masuk berhasil disimpan!');
    } catch (err: any) {
      setSettingsStatus(err?.message || 'Gagal menyimpan pengaturan.');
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
    a.download = `the-atrium-of-us-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
    setSettingsStatus('Data pameran berhasil diimpor!');
  };

  return (
    <div className="min-h-dvh bg-[#120f0d] text-[#f5efe6] pb-16">
      {/* Header Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#c59b62]/25 bg-[#16120f]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToMuseum}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#c59b62]/35 bg-[#1e1814] px-3.5 py-2 text-xs font-medium text-[#f1e1c8] hover:bg-[#c59b62]/20 transition"
            >
              <ArrowLeft className="size-4" />
              Lihat Museum 3D
            </button>
            <div>
              <h1 className="font-serif-editorial text-xl sm:text-2xl font-semibold text-[#faf3e8]">
                Editor Kenangan
              </h1>
              <div className="flex items-center gap-2 text-[11px] text-[#a79884]">
                {storageMode === 'cloud' ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <Cloud className="size-3" /> Online (Supabase + Cloudinary)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#d9b276]">
                    <HardDrive className="size-3" /> Mode Lokal ({adminEmail})
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#c59b62]/25 px-3 py-1.5 text-xs text-[#cbbda9] hover:bg-red-950/30 hover:text-red-300 transition"
          >
            <LogOut className="size-3.5" />
            Keluar
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
          {[
            { id: 'memories' as TabKey, label: `Foto & Deskripsi (${bundle.memories.length})`, icon: BookOpen },
            { id: 'chapters' as TabKey, label: `Ruangan Bab (${bundle.chapters.length})`, icon: Layers },
            { id: 'settings' as TabKey, label: 'Judul, Surat & Lagu', icon: Settings },
            { id: 'guestbook' as TabKey, label: `Buku Tamu (${bundle.guestbook.length})`, icon: MessageSquareHeart },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? 'border-[#c59b62] text-[#f4dfb9]'
                    : 'border-transparent text-[#9d8f7d] hover:text-[#eae0d0]'
                }`}
              >
                <Icon className="size-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-6">
        {/* ============================================================= */}
        {/* TAB 1: FOTO & DESKRIPSI (DINAMIS TAMBAH / EDIT / HAPUS)       */}
        {/* ============================================================= */}
        {tab === 'memories' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#b5a793]">Filter Bab:</span>
                <select
                  value={filterChapter}
                  onChange={(e) => setFilterChapter(e.target.value)}
                  className="rounded-xl border border-[#c59b62]/30 bg-[#181411] px-3 py-1.5 text-xs text-[#faf3e8]"
                >
                  <option value="all">Semua Bab ({bundle.memories.length})</option>
                  {sortedChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingMemory(null);
                  setShowMemoryModal(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#c59b62] px-4 py-2.5 text-sm font-semibold text-[#17120e] shadow hover:bg-[#d8af75] transition"
              >
                <ImagePlus className="size-4" />
                Tambah Foto & Deskripsi
              </button>
            </div>

            {sortedMemories.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#c59b62]/30 bg-[#171310] p-12 text-center">
                <p className="text-sm text-[#c7baa6]">
                  Belum ada foto pada pilihan bab ini.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingMemory(null);
                    setShowMemoryModal(true);
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#c59b62] px-4 py-2 text-xs font-semibold text-[#17120e]"
                >
                  <ImagePlus className="size-4" />
                  Tambah Foto Pertama
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {sortedMemories.map((mem, idx) => {
                  const chap = bundle.chapters.find((c) => c.id === mem.chapter_id);
                  return (
                    <div
                      key={mem.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#c59b62]/25 bg-[#171310] overflow-hidden shadow-lg"
                    >
                      <div>
                        <div className="relative h-48 bg-[#0e0b09] flex items-center justify-center overflow-hidden">
                          <img
                            src={optimizeMediaUrl(mem.image_url, 600)}
                            alt={mem.title}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute left-2.5 top-2.5 rounded-full bg-[#14100d]/85 px-2.5 py-0.5 text-[11px] font-mono-plaque text-[#e9c88f] tabular-nums">
                            #{idx + 1}
                          </div>
                          {mem.is_featured && (
                            <div className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#c59b62] px-2.5 py-0.5 text-[10px] font-bold text-[#17120e]">
                              <Star className="size-3" /> Sorotan
                            </div>
                          )}
                        </div>
                        <div className="p-4">
                          <div className="text-[11px] text-[#c59b62] truncate">
                            {chap?.title || 'Tanpa Bab'} • {mem.memory_date || 'Tanpa tanggal'}
                          </div>
                          <h3 className="font-serif-editorial mt-1 text-xl font-semibold text-[#faf3e8] line-clamp-1">
                            {mem.title}
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#bcae9b] line-clamp-3">
                            {mem.description || 'Belum ada deskripsi.'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-[#c59b62]/15 px-4 py-2.5 bg-[#13100d]">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveMemory(idx, -1)}
                            aria-label="Geser foto ke atas"
                            className="rounded-lg border border-[#c59b62]/20 p-1.5 text-[#cbbda9] hover:bg-[#c59b62]/15 disabled:opacity-30"
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sortedMemories.length - 1}
                            onClick={() => handleMoveMemory(idx, 1)}
                            aria-label="Geser foto ke bawah"
                            className="rounded-lg border border-[#c59b62]/20 p-1.5 text-[#cbbda9] hover:bg-[#c59b62]/15 disabled:opacity-30"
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
                            className="inline-flex items-center gap-1 rounded-lg border border-[#c59b62]/30 px-2.5 py-1 text-xs text-[#e9dcc9] hover:bg-[#c59b62]/15"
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

        {/* ============================================================= */}
        {/* TAB 2: RUANGAN BAB                                            */}
        {/* ============================================================= */}
        {tab === 'chapters' && <ChapterManager />}

        {/* ============================================================= */}
        {/* TAB 3: PENGATURAN PAMERAN, SURAT AKHIR & LAGU                 */}
        {/* ============================================================= */}
        {tab === 'settings' && activeSettings && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveSettingsSubmit}
              className="rounded-2xl border border-[#c59b62]/30 bg-[#171310] p-6 space-y-5"
            >
              <h2 className="font-serif-editorial text-2xl font-semibold text-[#faf3e8]">
                Identitas Pameran, Surat & Musik
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#c7b7a0] mb-1">Judul Pameran</label>
                  <input
                    type="text"
                    value={activeSettings.exhibition_title}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, exhibition_title: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#c7b7a0] mb-1">Subjudul Pameran</label>
                  <input
                    type="text"
                    value={activeSettings.exhibition_subtitle}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, exhibition_subtitle: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#c7b7a0] mb-1">Nama Pengirim / Kurator</label>
                  <input
                    type="text"
                    value={activeSettings.sender_name}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, sender_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#c7b7a0] mb-1">Nama Penerima</label>
                  <input
                    type="text"
                    value={activeSettings.recipient_name}
                    onChange={(e) =>
                      setSettingsDraft({ ...activeSettings, recipient_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#c7b7a0] mb-1">
                  Pengantar di Podium Pintu Masuk (Foyer)
                </label>
                <textarea
                  rows={3}
                  value={activeSettings.foyer_intro}
                  onChange={(e) =>
                    setSettingsDraft({ ...activeSettings, foyer_intro: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8]"
                />
              </div>

              <div className="border-t border-[#c59b62]/15 pt-4 space-y-4">
                <h3 className="font-serif-editorial text-xl font-semibold text-[#eed8b3]">
                  Surat Penutup di Ruang Akhir (The Golden Sanctuary)
                </h3>
                <div>
                  <label className="block text-xs text-[#c7b7a0] mb-1">Judul Surat</label>
                  <input
                    type="text"
                    value={activeSettings.finale_letter_title}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...activeSettings,
                        finale_letter_title: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#c7b7a0] mb-1">Isi Surat Lengkap</label>
                  <textarea
                    rows={6}
                    value={activeSettings.finale_letter_body}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...activeSettings,
                        finale_letter_body: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2 text-sm text-[#faf3e8]"
                  />
                </div>
              </div>

              {/* Musik & PIN Pintu Masuk */}
              <div className="border-t border-[#c59b62]/15 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs text-[#c7b7a0]">
                    Musik Latar Pameran (.mp3)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={activeSettings.audio_title || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...activeSettings, audio_title: e.target.value })
                      }
                      placeholder="Judul lagu..."
                      className="flex-1 rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3 py-2 text-xs text-[#faf3e8]"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#c59b62]/40 bg-[#c59b62]/15 px-3 py-2 text-xs font-medium text-[#eed8b3] hover:bg-[#c59b62]/25">
                      <Music2 className="size-3.5" />
                      <span>{uploadingAudio ? '...' : 'Pilih MP3'}</span>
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
                    placeholder="Atau tempel URL file .mp3..."
                    className="w-full rounded-xl border border-[#c59b62]/25 bg-[#120e0c] px-3 py-1.5 text-xs text-[#dfd2be]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#c7b7a0] mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <KeyRound className="size-3.5 text-[#d7ac6c]" />
                      Gerbang 2 Kode Eksklusif (Dapa & Najemy)
                    </span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <span className="block text-[11px] text-[#baa992] mb-1">Kode Masuk Dapa</span>
                      <input
                        type="text"
                        value={dapaCode}
                        onChange={(e) => setDapaCode(e.target.value)}
                        placeholder="Misal: DAPA01"
                        className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3 py-2 text-sm text-[#faf3e8] font-mono"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#baa992] mb-1">Kode Masuk Najemy</span>
                      <input
                        type="text"
                        value={najemyCode}
                        onChange={(e) => setNajemyCode(e.target.value)}
                        placeholder="Misal: NAJEMY02"
                        className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3 py-2 text-sm text-[#faf3e8] font-mono"
                      />
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#8f816f]">
                    Hanya pemilik 2 kode ini yang dapat masuk ke ruang galeri dan bertemu secara online (maks. 1 sesi aktif untuk Dapa & 1 sesi aktif untuk Najemy).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#c59b62]/20">
                <span className="text-xs text-emerald-400">{settingsStatus}</span>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#c59b62] px-5 py-2.5 text-sm font-semibold text-[#17120e] hover:bg-[#d8af75] disabled:opacity-50 transition"
                >
                  <Save className="size-4" />
                  {savingSettings ? 'Menyimpan...' : 'Simpan Semua Perubahan'}
                </button>
              </div>
            </form>

            {/* Backup & Reset */}
            <div className="rounded-2xl border border-[#c59b62]/25 bg-[#171310] p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#faf3e8]">Cadangkan / Migrasi Data</h3>
                <p className="text-xs text-[#a59683]">
                  Unduh seluruh daftar cerita ke JSON atau kembalikan ke foto simulasi awal.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#c59b62]/35 px-3.5 py-2 text-xs text-[#e9dcc9] hover:bg-[#c59b62]/15"
                >
                  <Download className="size-3.5" /> Ekspor JSON
                </button>
                {repo.mode === 'local' && (
                  <>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#c59b62]/35 px-3.5 py-2 text-xs text-[#e9dcc9] hover:bg-[#c59b62]/15">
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
                      <RotateCcw className="size-3.5" /> Reset Awal
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* TAB 4: BUKU TAMU                                              */}
        {/* ============================================================= */}
        {tab === 'guestbook' && (
          <div className="space-y-4">
            <h2 className="font-serif-editorial text-2xl font-semibold text-[#faf3e8]">
              Pesan di Buku Tamu Museum
            </h2>
            {bundle.guestbook.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#c59b62]/25 p-10 text-center text-sm text-[#a59683]">
                Belum ada pesan yang ditulis di Ruang Akhir.
              </div>
            ) : (
              <div className="space-y-3">
                {bundle.guestbook.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-start justify-between gap-4 rounded-2xl border border-[#c59b62]/20 bg-[#171310] p-5"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#d6ad6f]">
                        <span className="font-semibold">{g.author_name}</span>
                        <span>•</span>
                        <span className="text-[#8e806f]">
                          {new Date(g.created_at).toLocaleString('id-ID')}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-[#eee4d5] whitespace-pre-line">{g.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteGuestbook(g.id)}
                      aria-label="Hapus pesan buku tamu"
                      className="rounded-lg p-1.5 text-[#8f806e] hover:bg-red-950/40 hover:text-red-400 transition"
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

      {/* Modal Tambah/Edit Foto */}
      {showMemoryModal && (
        <MemoryEditorModal
          chapters={sortedChapters}
          initialMemory={editingMemory}
          defaultSortOrder={bundle.memories.length + 1}
          onClose={() => setShowMemoryModal(false)}
          onSave={handleSaveMemory}
        />
      )}

      {/* AlertDialog Konfirmasi Hapus Foto */}
      {confirmDeleteMem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#191411] p-6 shadow-2xl">
            <h3 className="font-serif-editorial text-2xl font-semibold text-[#faf3e8]">
              Hapus Foto “{confirmDeleteMem.title}”?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#cfc1ad]">
              Bingkai foto ini akan dihapus dari dinding museum 3D secara permanen.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteMem(null)}
                className="rounded-xl border border-[#c59b62]/30 px-4 py-2 text-xs text-[#e5d8c5]"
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
                Ya, Hapus Foto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AlertDialog Reset Placeholder */}
      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#191411] p-6 shadow-2xl">
            <h3 className="font-serif-editorial text-2xl font-semibold text-[#faf3e8]">
              Reset ke Data Simulasi Awal?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#cfc1ad]">
              Seluruh perubahan lokal akan dikembalikan ke 6 foto contoh awal. Sebaiknya Ekspor JSON dulu bila ingin mencadangkan.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-[#c59b62]/30 px-4 py-2 text-xs text-[#e5d8c5]"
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
                Reset Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
