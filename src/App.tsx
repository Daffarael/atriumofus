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

  useEffect(() => {
    document.documentElement.classList.toggle('curator-scroll', isCurator);
    document.body.classList.toggle('curator-scroll', isCurator);
  }, [isCurator]);

  const navigateTo = (target: 'museum' | 'curator') => {
    const nextUrl = target === 'curator' ? '/kurator' : '/';
    window.history.pushState({}, '', nextUrl);
    setIsCurator(target === 'curator');
  };

  if (loading) {
    return (
      <div className="flex h-dvh w-full flex-col items-center justify-center bg-[#120f0d] text-[#efe5d5] p-6">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#c59b62] border-t-transparent" />
        <p className="font-serif-editorial mt-4 text-2xl text-[#f7eee0]">
          Menyiapkan Ruang Atrium...
        </p>
        <p className="mt-1 text-xs text-[#9e8f7c]">
          Memuat tekstur arsitektur & pencahayaan senja
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-dvh w-full flex-col items-center justify-center bg-[#120f0d] p-6 text-center">
        <h1 className="font-serif-editorial text-3xl text-[#f5efe6]">
          Terjadi Kendala Memuat Pameran
        </h1>
        <p className="mt-2 max-w-md text-sm text-red-300">{error}</p>
        <button
          type="button"
          onClick={() => initLoad()}
          className="mt-5 rounded-xl bg-[#c59b62] px-5 py-2.5 text-sm font-semibold text-[#17120e]"
        >
          Coba Muat Ulang
        </button>
      </div>
    );
  }

  if (isCurator) {
    return <CuratorStudio onBackToMuseum={() => navigateTo('museum')} />;
  }

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#120f0d]">
      <MuseumCanvas />
      {!hasEntered && (
        <EntranceOverlay onOpenCurator={() => navigateTo('curator')} />
      )}
      <MuseumHUD onOpenCurator={() => navigateTo('curator')} />
      <MemoryReaderModal />
      <FinaleLetterModal />
    </main>
  );
}

export default App;
