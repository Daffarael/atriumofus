import { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock } from 'lucide-react';
import { getMuseumRepository } from '../../lib/repository';

interface CuratorAuthGateProps {
  onBackToMuseum: () => void;
  children: (props: { adminEmail: string; onSignOut: () => void }) => React.ReactNode;
}

export function CuratorAuthGate({ onBackToMuseum, children }: CuratorAuthGateProps) {
  const repo = getMuseumRepository();
  const [checking, setChecking] = useState(true);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  const [usernameInput, setUsernameInput] = useState('dapanajemy');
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
      const res = await repo.signInAdmin(usernameInput, passwordInput);
      setAdminEmail(res.email);
      setPasswordInput('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Username atau password salah.');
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
      <div className="flex min-h-dvh items-center justify-center bg-zinc-950 text-sm text-zinc-400">
        Memeriksa sesi...
      </div>
    );
  }

  if (adminEmail) {
    return <>{children({ adminEmail, onSignOut: handleSignOut })}</>;
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-zinc-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/12 bg-zinc-900/90 p-7 text-zinc-100 shadow-2xl">
        <button
          type="button"
          onClick={onBackToMuseum}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition"
        >
          <ArrowLeft className="size-3.5" />
          Kembali ke Museum
        </button>

        <h1 className="font-serif-editorial mt-4 text-3xl font-semibold text-white">
          Editor Kenangan
        </h1>

        <form onSubmit={handleLogin} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Username
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="dapanajemy"
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white focus:border-white/35 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type="password"
                required
                autoComplete="current-password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Password..."
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 pr-10 text-sm text-white focus:border-white/35 focus:outline-none"
              />
              <Lock className="size-4 text-zinc-500 absolute right-3.5 top-3" />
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
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-200 disabled:opacity-50 transition"
          >
            <KeyRound className="size-4" />
            {submitting ? 'Memeriksa...' : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}
