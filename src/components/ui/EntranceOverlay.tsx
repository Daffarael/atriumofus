import { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  HeartHandshake,
  KeyRound,
  Lock,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { ENV_CONFIG } from '../../config/env';
import { useMuseumStore } from '../../hooks/useMuseumStore';

interface EntranceOverlayProps {
  onOpenCurator: () => void;
}

export function EntranceOverlay({ onOpenCurator }: EntranceOverlayProps) {
  const bundle = useMuseumStore((s) => s.bundle);
  const storageMode = useMuseumStore((s) => s.storageMode);
  const passcodeUnlocked = useMuseumStore((s) => s.passcodeUnlocked);
  const activeRole = useMuseumStore((s) => s.activeRole);
  const activeDisplayName = useMuseumStore((s) => s.activeDisplayName);
  const occupiedRoles = useMuseumStore((s) => s.occupiedRoles);
  const kickedReason = useMuseumStore((s) => s.kickedReason);

  const verifyAndUnlockCode = useMuseumStore((s) => s.verifyAndUnlockCode);
  const switchAccountGate = useMuseumStore((s) => s.switchAccountGate);
  const enterMuseum = useMuseumStore((s) => s.enterMuseum);

  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [pinError, setPinError] = useState('');
  const [occupiedConflict, setOccupiedConflict] = useState<{
    code: string;
    displayName: string;
  } | null>(null);

  if (!bundle) return null;
  const { settings } = bundle;
  const needsPasscode = !passcodeUnlocked || !activeRole;

  const partnerRole = activeRole === 'dapa' ? 'najemy' : 'dapa';
  const partnerActive = activeRole ? occupiedRoles[partnerRole] : null;

  const localDapaCode = settings.dapa_access_code || ENV_CONFIG.defaultDapaCode;
  const localNajemyCode = settings.najemy_access_code || ENV_CONFIG.defaultNajemyCode;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim() || verifying) return;
    setVerifying(true);
    setPinError('');
    setOccupiedConflict(null);
    try {
      const res = await verifyAndUnlockCode(pinInput, false);
      if (res.status === 'occupied' && res.displayName) {
        setOccupiedConflict({ code: pinInput, displayName: res.displayName });
        setPinError(res.message || 'Slot sedang aktif di perangkat lain.');
      } else if (!res.ok) {
        setPinError(res.message || 'Kode masuk belum cocok.');
      }
    } catch (err: any) {
      setPinError(err?.message || 'Gagal memeriksa kode akses.');
    } finally {
      setVerifying(false);
    }
  };

  const handleForceTakeover = async () => {
    if (!occupiedConflict || verifying) return;
    setVerifying(true);
    setPinError('');
    try {
      const res = await verifyAndUnlockCode(occupiedConflict.code, true);
      if (res.ok) {
        setOccupiedConflict(null);
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#110d0b]/84 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative w-full max-w-md rounded-2xl border border-[#c59b62]/35 bg-[#191411]/95 p-7 sm:p-9 shadow-2xl">
        <div className="mx-auto mb-4 h-px w-20 bg-[#c59b62]/70" />

        <h1 className="font-serif-editorial text-center text-4xl sm:text-5xl font-semibold text-[#faf3e8] text-balance">
          {settings.exhibition_title}
        </h1>

        <p className="mt-1.5 text-center text-xs sm:text-sm text-[#cabda9]">
          Dapa &amp; Najemy
        </p>

        {/* Status Kehadiran 2 Slot di Dalam Museum */}
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[#c59b62]/20 bg-[#120f0c]/75 p-2.5">
          {(['dapa', 'najemy'] as const).map((slotRole) => {
            const occupant = occupiedRoles[slotRole];
            const label = slotRole === 'dapa' ? 'Dapa' : 'Najemy';
            return (
              <div
                key={slotRole}
                className="flex items-center justify-between rounded-lg border border-[#c59b62]/10 bg-[#1a1511]/70 px-3 py-2 text-xs"
              >
                <span className="font-medium text-[#efe5d5]">{label}</span>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] ${
                    occupant ? 'text-emerald-300' : 'text-[#8e8170]'
                  }`}
                >
                  <span
                    className={`size-2 rounded-full ${
                      occupant ? 'bg-emerald-400 animate-pulse' : 'bg-[#5c5043]'
                    }`}
                  />
                  {occupant ? 'Online' : 'Offline'}
                </span>
              </div>
            );
          })}
        </div>

        {kickedReason && (
          <div className="mt-4 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            {kickedReason}
          </div>
        )}

        {needsPasscode ? (
          <form onSubmit={handleUnlock} className="mt-5 space-y-3">
            <label className="block text-xs font-medium text-[#d6ba91]">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="size-3.5" />
                Kode Masuk
              </span>
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showPin ? 'text' : 'password'}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Masukkan kode milikmu..."
                  className="w-full rounded-lg border border-[#c59b62]/35 bg-[#120e0c] px-3.5 py-2.5 pr-10 text-sm text-[#faf3e8] placeholder-[#7f7261] focus:border-[#d7ae70] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label="Tampilkan atau sembunyikan kode"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9a8b78] hover:text-[#e7c58c]"
                >
                  {showPin ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={verifying}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#c59b62] px-4 py-2.5 text-sm font-semibold text-[#17120e] hover:bg-[#d8af75] disabled:opacity-60 transition"
              >
                <KeyRound className="size-4" />
                {verifying ? 'Cek...' : 'Buka'}
              </button>
            </div>

            {pinError && <p className="text-xs text-amber-300">{pinError}</p>}

            {occupiedConflict && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <span>Ingin memindahkan sesi {occupiedConflict.displayName} ke jendela ini?</span>
                <button
                  type="button"
                  onClick={handleForceTakeover}
                  className="shrink-0 rounded-md bg-amber-400/20 px-3 py-1.5 font-medium text-amber-100 hover:bg-amber-400/35"
                >
                  Ambil Alih Sesi
                </button>
              </div>
            )}

            {/* Pilihan cepat kode lokal tanpa teks penjelasan berlebih */}
            {storageMode === 'local' && (
              <div className="flex items-center justify-end gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPinInput(localDapaCode)}
                  className="rounded border border-[#c59b62]/25 bg-[#120e0c]/70 px-2.5 py-0.5 font-mono text-[#d8b47c] hover:bg-[#c59b62]/20 transition"
                >
                  Dapa
                </button>
                <button
                  type="button"
                  onClick={() => setPinInput(localNajemyCode)}
                  className="rounded border border-[#c59b62]/25 bg-[#120e0c]/70 px-2.5 py-0.5 font-mono text-[#d8b47c] hover:bg-[#c59b62]/20 transition"
                >
                  Najemy
                </button>
              </div>
            )}
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Sambutan Personal + Status Pasangan */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c59b62]/35 bg-[#231c16]/85 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <UserCheck className="size-4 text-[#e2bc80]" />
                <div>
                  <p className="text-sm font-semibold text-[#faf3e8]">
                    Selamat Datang, {activeDisplayName}
                  </p>
                  <p className="text-xs text-[#bfa98c]">
                    {partnerActive
                      ? `${partnerActive.displayName} sudah berada di dalam.`
                      : `${partnerRole === 'dapa' ? 'Dapa' : 'Najemy'} belum masuk.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={switchAccountGate}
                className="text-xs text-[#bfa98c] underline-offset-2 hover:text-[#f5ecde] hover:underline"
              >
                Ganti Kode
              </button>
            </div>

            <button
              type="button"
              onClick={enterMuseum}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#c59b62] px-5 py-3.5 text-base font-semibold text-[#17120e] shadow-lg hover:bg-[#d8af75] active:scale-[0.99] transition"
            >
              {partnerActive ? (
                <HeartHandshake className="size-4" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {partnerActive ? `Temui ${partnerActive.displayName} di Museum` : 'Masuk ke Museum'}
              <ArrowRight className="size-4" />
            </button>
          </div>
        )}

        <div className="mt-5 flex justify-end border-t border-[#c59b62]/15 pt-3.5 text-xs">
          <button
            type="button"
            onClick={onOpenCurator}
            className="text-[#c9a56b]/85 hover:text-[#e7c58c] hover:underline transition"
          >
            Editor Kenangan →
          </button>
        </div>
      </div>
    </div>
  );
}
