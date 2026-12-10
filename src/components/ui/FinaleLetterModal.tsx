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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2a2016]/45 backdrop-blur-sm p-4">
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-2xl border border-[#e3d6c3] bg-[#fbf7f0] text-[#3b2d22] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#ebe0cf] bg-[#fffdf9] px-5 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('letter')}
              className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition ${
                tab === 'letter'
                  ? 'bg-[#8f673a] text-[#fffcf7]'
                  : 'text-[#6f5d4b] hover:bg-[#f2e9da]'
              }`}
            >
              Surat Untuk Kita
            </button>
            <button
              type="button"
              onClick={() => setTab('guestbook')}
              className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition ${
                tab === 'guestbook'
                  ? 'bg-[#8f673a] text-[#fffcf7]'
                  : 'text-[#6f5d4b] hover:bg-[#f2e9da]'
              }`}
            >
              Buku Tamu ({guestbook.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setLetterModalOpen(false)}
            aria-label="Tutup surat"
            className="rounded-full p-1.5 text-[#7c6a58] hover:bg-[#f2e9da] hover:text-[#3b2d22] transition"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 sm:p-8">
          {tab === 'letter' ? (
            <div className="rounded-xl border border-[#e5dac8] bg-white p-6 sm:p-8">
              <p className="text-xs uppercase tracking-widest text-[#8f673a]">
                The Golden Sanctuary • Catatan Penutup
              </p>
              <h2 className="font-serif-editorial mt-2 text-3xl sm:text-4xl font-semibold text-[#3b2d22] text-balance">
                {settings.finale_letter_title}
              </h2>
              <div className="my-4 h-px w-16 bg-[#dfd2be]" />
              <p className="whitespace-pre-line text-sm sm:text-base leading-relaxed text-[#4a392b] text-pretty">
                {settings.finale_letter_body}
              </p>
              <p className="font-serif-editorial mt-6 text-xl italic text-[#7b572f]">
                {settings.sender_name}
              </p>

              <div className="mt-6 pt-4 border-t border-[#ebe0cf] flex justify-end">
                <button
                  type="button"
                  onClick={() => setTab('guestbook')}
                  className="rounded-lg border border-[#dfd2be] bg-[#faf5ec] px-4 py-2 text-xs sm:text-sm font-medium text-[#3b2d22] hover:bg-[#f0e5d4] transition"
                >
                  Tulis Balasan di Buku Tamu →
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <form onSubmit={handleSend} className="space-y-3 rounded-xl border border-[#e5dac8] bg-white p-4">
                <h3 className="font-serif-editorial text-xl font-semibold text-[#3b2d22]">
                  Tinggalkan Kesan &amp; Pesanmu
                </h3>
                <div>
                  <label className="block text-xs text-[#6f5d4b] mb-1">Dari:</label>
                  <input
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Nama kamu..."
                    className="w-full rounded-lg border border-[#dfd2be] bg-[#fbf7f0] px-3 py-2 text-sm text-[#3b2d22] focus:border-[#8f673a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6f5d4b] mb-1">Pesan:</label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tuliskan pesanmu..."
                    className="w-full rounded-lg border border-[#dfd2be] bg-[#fbf7f0] px-3 py-2 text-sm text-[#3b2d22] focus:border-[#8f673a] focus:outline-none"
                    required
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-emerald-700">{sentNotice}</span>
                  <button
                    type="submit"
                    disabled={sending || !message.trim()}
                    className="rounded-lg bg-[#8f673a] px-4 py-2 text-sm font-semibold text-[#fffcf7] hover:bg-[#7b572f] disabled:opacity-50 transition"
                  >
                    {sending ? 'Menyimpan...' : 'Simpan Pesan'}
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                <h4 className="text-xs uppercase tracking-wider text-[#7c6a58]">
                  Catatan Tersimpan ({guestbook.length})
                </h4>
                {guestbook.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-[#e5dac8] bg-white p-4"
                  >
                    <div className="flex items-center justify-between text-xs text-[#8f673a]">
                      <span className="font-semibold text-[#3b2d22]">{g.author_name}</span>
                      <span className="text-[#8a755f]">
                        {new Date(g.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#4a392b] text-pretty whitespace-pre-line">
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
