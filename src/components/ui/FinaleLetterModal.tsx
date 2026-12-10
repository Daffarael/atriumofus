import { useState } from 'react';
import { X } from 'lucide-react';
import { useMuseumStore } from '../../hooks/useMuseumStore';

export function FinaleLetterModal() {
  const bundle = useMuseumStore((s) => s.bundle);
  const letterModalOpen = useMuseumStore((s) => s.letterModalOpen);
  const setLetterModalOpen = useMuseumStore((s) => s.setLetterModalOpen);
  const submitGuestbook = useMuseumStore((s) => s.submitGuestbook);

  const [tab, setTab] = useState<'letter' | 'guestbook'>('letter');
  const [authorName, setAuthorName] = useState(
    () => bundle?.settings.recipient_name || 'Najemy'
  );
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState('');

  if (!letterModalOpen || !bundle) return null;

  const { settings, guestbook } = bundle;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    setSentNotice('');
    try {
      await submitGuestbook(authorName, message);
      setMessage('');
      setSentNotice('Pesanmu berhasil disimpan di Buku Tamu.');
    } catch (err: any) {
      setSentNotice(err?.message || 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-2xl border border-white/12 bg-zinc-900/92 text-zinc-100 shadow-2xl backdrop-blur-xl overflow-hidden">
        {/* Header & Tabs */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('letter')}
              className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition ${
                tab === 'letter'
                  ? 'bg-white text-zinc-900'
                  : 'text-zinc-300 hover:bg-white/10'
              }`}
            >
              Surat Untuk Kita
            </button>
            <button
              type="button"
              onClick={() => setTab('guestbook')}
              className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition ${
                tab === 'guestbook'
                  ? 'bg-white text-zinc-900'
                  : 'text-zinc-300 hover:bg-white/10'
              }`}
            >
              Buku Tamu ({guestbook.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setLetterModalOpen(false)}
            aria-label="Tutup surat"
            className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="overflow-y-auto p-6 sm:p-8">
          {tab === 'letter' ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
              <p className="text-xs uppercase tracking-widest text-zinc-400">
                The Golden Sanctuary • Catatan Penutup
              </p>
              <h2 className="font-serif-editorial mt-2 text-3xl sm:text-4xl font-semibold text-white text-balance">
                {settings.finale_letter_title}
              </h2>
              <div className="my-4 h-px w-16 bg-white/20" />
              <p className="whitespace-pre-line text-sm sm:text-base leading-relaxed text-zinc-200 text-pretty">
                {settings.finale_letter_body}
              </p>
              <p className="font-serif-editorial mt-6 text-xl italic text-zinc-300">
                — {settings.sender_name}
              </p>

              <div className="mt-6 pt-4 border-t border-white/10 flex justify-end">
                <button
                  type="button"
                  onClick={() => setTab('guestbook')}
                  className="rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2 text-xs sm:text-sm font-medium text-zinc-100 hover:bg-white/12 transition"
                >
                  Tulis Balasan di Buku Tamu →
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <form onSubmit={handleSend} className="space-y-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <h3 className="font-serif-editorial text-xl font-semibold text-white">
                  Tinggalkan Kesan &amp; Pesanmu
                </h3>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Dari:</label>
                  <input
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Nama kamu..."
                    className="w-full rounded-lg border border-white/15 bg-black/25 px-3 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Pesan untuk ruang kenangan ini:</label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tuliskan hal yang paling kamu ingat atau rasakan setelah keliling..."
                    className="w-full rounded-lg border border-white/15 bg-black/25 px-3 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
                    required
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-emerald-400">{sentNotice}</span>
                  <button
                    type="submit"
                    disabled={sending || !message.trim()}
                    className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-200 disabled:opacity-50 transition"
                  >
                    {sending ? 'Menyimpan...' : 'Simpan Pesan'}
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                <h4 className="text-xs uppercase tracking-wider text-zinc-400">
                  Catatan Tersimpan ({guestbook.length})
                </h4>
                {guestbook.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
                  >
                    <div className="flex items-center justify-between text-xs text-zinc-300">
                      <span className="font-semibold">{g.author_name}</span>
                      <span className="text-zinc-500">
                        {new Date(g.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-zinc-200 text-pretty whitespace-pre-line">
                      {g.message}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
