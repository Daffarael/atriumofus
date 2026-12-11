import { useEffect, useState } from 'react';
import { CuratorStudio } from './components/curator/CuratorStudio';
import { MuseumCanvas } from './components/museum/MuseumCanvas';
import { EntranceOverlay } from './components/ui/EntranceOverlay';
import { FinaleLetterModal } from './components/ui/FinaleLetterModal';
import { MemoryReaderModal } from './components/ui/MemoryReaderModal';
import { MuseumHUD } from './components/ui/MuseumHUD';
import { useMuseumStore } from './hooks/useMuseumStore';

function getIsCuratorPath(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname.toLowerCase().startsWith('/kurator') ||
    window.location.hash.toLowerCase().includes('kurator')
  );
}

export function App() {
  const initLoad = useMuseumStore((s) => s.initLoad);
  const loading = useMuseumStore((s) => s.loading);
  const error = useMuseumStore((s) => s.error);
  const hasEntered = useMuseumStore((s) => s.hasEntered);
  const curatorUnlocked = useMuseumStore((s) => s.curatorUnlocked);

  const [isCurator, setIsCurator] = useState<boolean>(getIsCuratorPath);

  useEffect(() => {
    initLoad();
  }, [initLoad]);

  useEffect(() => {
    const syncRoute = () => setIsCurator(getIsCuratorPath());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const showCurator = isCurator && curatorUnlocked;

  useEffect(() => {
    document.documentElement.classList.toggle('curator-scroll', showCurator);
    document.body.classList.toggle('curator-scroll', showCurator);
  }, [showCurator]);

  // Jika membuka /kurator tanpa kode aktif, arahkan kembali ke gerbang Kode Masuk utama
  useEffect(() => {
    if (!loading && isCurator && !curatorUnlocked) {
      window.history.replaceState({}, '', '/');
      setIsCurator(false);
    }
  }, [loading, isCurator, curatorUnlocked]);

  const navigateTo = (target: 'museum' | 'curator') => {
    const nextUrl = target === 'curator' ? '/kurator' : '/';
    window.history.pushState({}, '', nextUrl);
    setIsCurator(target === 'curator');
  };

  if (loading) {
    return (
      <div className="flex h-dvh w-full flex-col items-center justify-center bg-[#f6f0e6] text-[#3b2d22] p-6">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#8f673a] border-t-transparent" />
        <p className="font-serif-editorial mt-4 text-2xl text-[#3b2d22]">
          Menyiapkan Ruang Atrium...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-dvh w-full flex-col items-center justify-center bg-[#f6f0e6] p-6 text-center text-[#3b2d22]">
        <h1 className="font-serif-editorial text-3xl text-[#3b2d22]">
          Terjadi Kendala Memuat Pameran
        </h1>
        <p className="mt-2 max-w-md text-sm text-red-700">{error}</p>
        <button
          type="button"
          onClick={() => initLoad()}
          className="mt-5 rounded-xl bg-[#8f673a] px-5 py-2.5 text-sm font-semibold text-[#fffcf7]"
        >
          Coba Muat Ulang
        </button>
      </div>
    );
  }

  if (showCurator) {
    return <CuratorStudio onBackToMuseum={() => navigateTo('museum')} />;
  }

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#120f0d]">
      <MuseumCanvas />
      {!hasEntered && (
        <EntranceOverlay onOpenCurator={() => navigateTo('curator')} />
      )}
      <MuseumHUD />
      <MemoryReaderModal />
      <FinaleLetterModal />
    </main>
  );
}

export default App;
