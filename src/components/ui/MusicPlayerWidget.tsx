import { useEffect, useRef } from 'react';
import { Music2, Volume2, VolumeX, Play, Pause } from 'lucide-react';
import { useMuseumStore } from '../../hooks/useMuseumStore';

export function MusicPlayerWidget() {
  const bundle = useMuseumStore((s) => s.bundle);
  const audioPlaying = useMuseumStore((s) => s.audioPlaying);
  const audioMuted = useMuseumStore((s) => s.audioMuted);
  const audioVolume = useMuseumStore((s) => s.audioVolume);
  const setAudioPlaying = useMuseumStore((s) => s.setAudioPlaying);
  const toggleAudioMuted = useMuseumStore((s) => s.toggleAudioMuted);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const audioUrl = bundle?.settings.audio_url || null;
  const audioTitle = bundle?.settings.audio_title || 'Melodi Latar';

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    el.volume = audioMuted ? 0 : audioVolume;
    el.muted = audioMuted;

    if (audioPlaying) {
      el.play().catch(() => {
        setAudioPlaying(false);
      });
    } else {
      el.pause();
    }
  }, [audioUrl, audioPlaying, audioMuted, audioVolume, setAudioPlaying]);

  if (!audioUrl) return null;

  return (
    <div className="flex items-center gap-2 rounded-full border border-[#c59b62]/30 bg-[#171310]/85 px-3 py-1.5 backdrop-blur-md text-xs text-[#efe5d5]">
      <audio ref={audioRef} src={audioUrl} loop preload="metadata" />
      <Music2 className="size-3.5 text-[#d7ac6c] shrink-0" />
      <span className="max-w-[110px] sm:max-w-[160px] truncate text-[#e6dac8]">
        {audioTitle}
      </span>

      <button
        type="button"
        onClick={() => setAudioPlaying(!audioPlaying)}
        aria-label={audioPlaying ? 'Jeda musik' : 'Putar musik'}
        className="rounded-full p-1 hover:bg-[#c59b62]/20 text-[#e7c58c] transition"
      >
        {audioPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </button>
      <button
        type="button"
        onClick={toggleAudioMuted}
        aria-label={audioMuted ? 'Nyalakan suara' : 'Bisukan suara'}
        className="rounded-full p-1 hover:bg-[#c59b62]/20 text-[#cfc1ad] transition"
      >
        {audioMuted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
      </button>
    </div>
  );
}
