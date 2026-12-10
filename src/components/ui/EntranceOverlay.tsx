import { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2a2016]/50 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative w-full max-w-md rounded-2xl border border-[#e3d6c3] bg-[#fbf7f0]/96 p-7 sm:p-9 text-[#3b2d22] shadow-2xl">
        <div className="mx-auto mb-4 h-px w-16 bg-[#c5b093]" />

        <h1 className="font-serif-editorial text-center text-4xl sm:text-5xl font-semibold text-[#3b2d22] text-balance">
          {settings.exhibition_title}
        </h1>

        <p className="mt-1.5 text-center text-xs sm:text-sm text-[#7c6a58]">
          Dapa &amp; Najemy
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-xl border border-[#e5dac8] bg-white p-2.5">
          {(['dapa', 'najemy'] as const).map((slotRole) => {
            const occupant = occupiedRoles[slotRole];
            const label = slotRole === 'dapa' ? 'Dapa' : 'Najemy';
            return (
              <div
                key={slotRole}
                className="flex items-center justify-between rounded-lg bg-[#faf5ec] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[#3b2d22]">{label}</span>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] ${
                    occupant ? 'text-emerald-700 font-medium' : 'text-[#9c8a76]'
                  }`}
                >
                  <span
                    className={`size-2 rounded-full ${
                      occupant ? 'bg-emerald-500 animate-pulse' : 'bg-[#cbbba6]'
                    }`}
                  />
                  {occupant ? 'Online' : 'Offline'}
                </span>
              </div>
            );
          })}
        </div>

        {kickedReason && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
            {kickedReason}
          </div>
        )}

        {needsPasscode ? (
          <form onSubmit={handleUnlock} className="mt-5 space-y-3">
            <label className="block text-xs font-medium text-[#5c4a39]">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="size-3.5 text-[#8f673a]" />
                Kode Masuk
              </span>
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showPin ? 'text' : 'password'}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Masukkan kode..."
                  className="w-full rounded-xl border border-[#dfd2be] bg-white px-3.5 py-2.5 pr-10 text-sm text-[#3b2d22] placeholder-[#a59481] focus:border-[#8f673a] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label="Tampilkan atau sembunyikan kode"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a755f] hover:text-[#3b2d22]"
                >
                  {showPin ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={verifying}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#8f673a] px-4 py-2.5 text-sm font-semibold text-[#fffcf7] hover:bg-[#7b572f] disabled:opacity-60 transition"
              >
                <KeyRound className="size-4" />
                {verifying ? 'Cek...' : 'Buka'}
              </button>
            </div>

            {pinError && <p className="text-xs text-red-600">{pinError}</p>}

            {occupiedConflict && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
                <span>Pindahkan sesi {occupiedConflict.displayName} ke jendela ini?</span>
                <button
                  type="button"
                  onClick={handleForceTakeover}
                  className="shrink-0 rounded-md bg-amber-600 px-3 py-1.5 font-medium text-white hover:bg-amber-700"
                >
                  Ambil Alih
                </button>
              </div>
            )}

            {storageMode === 'local' && (
              <div className="flex items-center justify-end gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPinInput(localDapaCode)}
                  className="rounded border border-[#dfd2be] bg-white px-2.5 py-0.5 font-mono text-[#6e4c26] hover:bg-[#f2e9da] transition"
                >
                  Dapa
                </button>
                <button
                  type="button"
                  onClick={() => setPinInput(localNajemyCode)}
                  className="rounded border border-[#dfd2be] bg-white px-2.5 py-0.5 font-mono text-[#6e4c26] hover:bg-[#f2e9da] transition"
                >
                  Najemy
                </button>
              </div>
            )}
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5dac8] bg-white px-4 py-3">
              <div className="flex items-center gap-2.5">
                <UserCheck className="size-4 text-[#8f673a]" />
                <div>
                  <p className="text-sm font-semibold text-[#3b2d22]">
                    Selamat Datang, {activeDisplayName}
                  </p>
                  <p className="text-xs text-[#7c6a58]">
                    {partnerActive
                      ? `${partnerActive.displayName} sudah berada di dalam.`
                      : `${partnerRole === 'dapa' ? 'Dapa' : 'Najemy'} belum masuk.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={switchAccountGate}
                className="text-xs text-[#8f673a] underline-offset-2 hover:underline"
              >
                Ganti Kode
              </button>
            </div>

            <button
              type="button"
              onClick={enterMuseum}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#8f673a] px-5 py-3.5 text-base font-semibold text-[#fffcf7] shadow-md hover:bg-[#7b572f] active:scale-[0.99] transition"
            >
              <span>
                {partnerActive ? `Temui ${partnerActive.displayName} di Museum` : 'Masuk ke Museum'}
              </span>
              <ArrowRight className="size-4" />
            </button>
          </div>
        )}

        <div className="mt-5 flex justify-end border-t border-[#ebe0cf] pt-3.5 text-xs">
          <button
            type="button"
            onClick={onOpenCurator}
            className="text-[#7c6a58] hover:text-[#3b2d22] hover:underline transition"
          >
            Editor Autrium of Us →
          </button>
        </div>
      </div>
    </div>
  );
}
