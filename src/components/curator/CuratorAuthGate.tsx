import { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { ENV_CONFIG } from '../../config/env';
import { getMuseumRepository } from '../../lib/repository';

interface CuratorAuthGateProps {
  onBackToMuseum: () => void;
  children: (props: { adminEmail: string; onSignOut: () => void }) => React.ReactNode;
}

export function CuratorAuthGate({ onBackToMuseum, children }: CuratorAuthGateProps) {
  const repo = getMuseumRepository();
  const [checking, setChecking] = useState(true);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  const [emailInput, setEmailInput] = useState(ENV_CONFIG.localAdminEmail);
  const [passwordInput, setPasswordInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    repo
      .getCurrentAdminEmail()
      .then((em) => setAdminEmail(em))
      .finally(() => setChecking(false));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await repo.signInAdmin(emailInput, passwordInput);
      setAdminEmail(res.email);
      setPasswordInput('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal masuk. Periksa kembali email dan password Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await repo.signOutAdmin();
    setAdminEmail(null);
  };

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#120f0d] text-sm text-[#cbbda9]">
        Memeriksa sesi Editor...
      </div>
    );
  }

  if (adminEmail) {
    return <>{children({ adminEmail, onSignOut: handleSignOut })}</>;
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#120f0d] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#c59b62]/35 bg-[#181411] p-7 shadow-2xl">
        <button
          type="button"
          onClick={onBackToMuseum}
          className="inline-flex items-center gap-1.5 text-xs text-[#cbbda9] hover:text-[#faf3e8] transition"
        >
          <ArrowLeft className="size-3.5" />
          Kembali ke Museum 3D
        </button>

        <div className="mt-5 flex items-center gap-2.5 text-[#d7ac6c]">
          <ShieldCheck className="size-5" />
          <span className="text-xs uppercase tracking-widest font-semibold">
            Editor Kenangan • {repo.mode === 'cloud' ? 'Mode Online (Supabase)' : 'Mode Lokal'}
          </span>
        </div>

        <h1 className="font-serif-editorial mt-2 text-3xl font-semibold text-[#faf3e8]">
          Masuk Ruang Pengelola
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#a89a87]">
          {repo.mode === 'cloud'
            ? 'Masuk menggunakan akun Admin Supabase Anda untuk menambah, mengedit, atau menghapus foto.'
            : `Sedang berjalan di Mode Lokal (uji coba). Masuk dengan email pengelola (${ENV_CONFIG.localAdminEmail}) untuk mengelola foto secara lokal.`}
        </p>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#d6c7b2] mb-1.5">
              Email Admin
            </label>
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="dapanajemy@gmail.com"
              className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2.5 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#d6c7b2] mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type="password"
                required={repo.mode === 'cloud'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={
                  repo.mode === 'cloud'
                    ? 'Masukkan password akun Supabase...'
                    : 'Password diverifikasi penuh saat Mode Online...'
                }
                className="w-full rounded-xl border border-[#c59b62]/30 bg-[#120e0c] px-3.5 py-2.5 pr-10 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
              />
              <Lock className="size-4 text-[#8d7f6d] absolute right-3.5 top-3" />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#c59b62] px-4 py-3 text-sm font-semibold text-[#17120e] hover:bg-[#d8af75] disabled:opacity-50 transition"
          >
            <KeyRound className="size-4" />
            {submitting ? 'Memeriksa...' : 'Masuk ke Editor'}
          </button>
        </form>
      </div>
    </div>
  );
}
