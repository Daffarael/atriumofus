import { useState } from 'react';
import { BookHeart, MessageSquareHeart, Send, X } from 'lucide-react';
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
      setSentNotice('Pesanmu berhasil diukir di Buku Tamu museum ini.');
    } catch (err: any) {
      setSentNotice(err?.message || 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0a08]/75 backdrop-blur-md p-4">
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-2xl border border-[#c59b62]/40 bg-[#191411] shadow-2xl overflow-hidden">
        {/* Header & Tabs */}
        <div className="flex items-center justify-between border-b border-[#c59b62]/20 px-5 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('letter')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition ${
                tab === 'letter'
                  ? 'bg-[#c59b62] text-[#17120e]'
                  : 'text-[#cabda9] hover:bg-[#c59b62]/15'
              }`}
            >
              <BookHeart className="size-4" />
              Surat Untuk Kita
            </button>
            <button
              type="button"
              onClick={() => setTab('guestbook')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition ${
                tab === 'guestbook'
                  ? 'bg-[#c59b62] text-[#17120e]'
                  : 'text-[#cabda9] hover:bg-[#c59b62]/15'
              }`}
            >
              <MessageSquareHeart className="size-4" />
              Buku Tamu ({guestbook.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setLetterModalOpen(false)}
            aria-label="Tutup surat"
            className="rounded-full p-1.5 text-[#bfae98] hover:bg-[#c59b62]/20 hover:text-[#faf3e8] transition"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="overflow-y-auto p-6 sm:p-8">
          {tab === 'letter' ? (
            <div className="rounded-xl border border-[#c59b62]/25 bg-[#201a15] p-6 sm:p-8">
              <p className="text-xs uppercase tracking-widest text-[#d4ab70]">
                The Golden Sanctuary • Catatan Penutup
              </p>
              <h2 className="font-serif-editorial mt-2 text-3xl sm:text-4xl font-semibold text-[#faf3e8] text-balance">
                {settings.finale_letter_title}
              </h2>
              <div className="my-4 h-px w-20 bg-[#c59b62]/50" />
              <p className="whitespace-pre-line text-sm sm:text-base leading-relaxed text-[#ece2d3] text-pretty">
                {settings.finale_letter_body}
              </p>
              <p className="font-serif-editorial mt-6 text-xl italic text-[#dfc08d]">
                — {settings.sender_name}
              </p>

              <div className="mt-6 pt-4 border-t border-[#c59b62]/20 flex justify-end">
                <button
                  type="button"
                  onClick={() => setTab('guestbook')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#c59b62]/20 border border-[#c59b62]/45 px-4 py-2 text-xs sm:text-sm font-medium text-[#f2dbb5] hover:bg-[#c59b62]/30 transition"
                >
                  <MessageSquareHeart className="size-4" />
                  Tulis Balasan di Buku Tamu →
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <form onSubmit={handleSend} className="space-y-3 rounded-xl border border-[#c59b62]/25 bg-[#130f0d] p-4">
                <h3 className="font-serif-editorial text-xl font-semibold text-[#f7eee0]">
                  Tinggalkan Kesan & Pesanmu
                </h3>
                <div>
                  <label className="block text-xs text-[#b9ab98] mb-1">Dari:</label>
                  <input
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Nama kamu..."
                    className="w-full rounded-lg border border-[#c59b62]/30 bg-[#1a1512] px-3 py-2 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#b9ab98] mb-1">Pesan untuk ruang kenangan ini:</label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tuliskan hal yang paling kamu ingat atau rasakan setelah keliling..."
                    className="w-full rounded-lg border border-[#c59b62]/30 bg-[#1a1512] px-3 py-2 text-sm text-[#faf3e8] focus:border-[#c59b62] focus:outline-none"
                    required
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-emerald-400">{sentNotice}</span>
                  <button
                    type="submit"
                    disabled={sending || !message.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#c59b62] px-4 py-2 text-sm font-semibold text-[#17120e] hover:bg-[#d8af75] disabled:opacity-50 transition"
                  >
                    <Send className="size-3.5" />
                    {sending ? 'Menyimpan...' : 'Simpan Pesan'}
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                <h4 className="text-xs uppercase tracking-wider text-[#b6a793]">
                  Catatan Tersimpan ({guestbook.length})
                </h4>
                {guestbook.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-[#c59b62]/15 bg-[#15110e] p-4"
                  >
                    <div className="flex items-center justify-between text-xs text-[#d1a96d]">
                      <span className="font-semibold">{g.author_name}</span>
                      <span className="text-[#8e8170]">
                        {new Date(g.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#e8ded0] text-pretty whitespace-pre-line">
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
