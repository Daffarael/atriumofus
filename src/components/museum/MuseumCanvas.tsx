import { Suspense } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { AvatarPresenceLayer } from './AvatarPresenceLayer';
import { DynamicLightPool } from './DynamicLightPool';
import { GoldenSanctuary } from './GoldenSanctuary';
import { MuseumArchitecture } from './MuseumArchitecture';
import { MuseumEnvironment } from './MuseumEnvironment';
import { PlayerRig } from './PlayerRig';

export function MuseumCanvas() {
  const bundle = useMuseumStore((s) => s.bundle);
  const layout = useMuseumStore((s) => s.layout);
  const quality = useMuseumStore((s) => s.quality);

  if (!bundle || !layout) return null;

  const sortedMemories = [...bundle.memories].sort((a, b) => a.sort_order - b.sort_order);
  const featuredMemory =
    sortedMemories.find((m) => m.is_featured) || sortedMemories[sortedMemories.length - 1] || null;

  return (
    <div className="relative w-full h-full select-none touch-none">
      <Canvas
        shadows
        dpr={quality === 'high' ? [1, 1.3] : [1, 1.1]}
        camera={{
          fov: 56,
          near: 0.1,
          far: 140,
          position: layout.spawnPosition,
        }}
        gl={{
          antialias: true, // Hardware MSAA + ACES Filmic native: jauh lebih mulus & tajam di GPU laptop
          powerPreference: 'high-performance',
          stencil: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.03,
        }}
      >
        <Suspense fallback={null}>
          <MuseumEnvironment />
          <MuseumArchitecture
            layout={layout}
            settings={bundle.settings}
            quality={quality}
          />
          <GoldenSanctuary
            layout={layout}
            settings={bundle.settings}
            featuredMemory={featuredMemory}
          />
          <DynamicLightPool frames={layout.frames} />
          <AvatarPresenceLayer />
          <PlayerRig layout={layout} />
        </Suspense>
      </Canvas>
      {/* Vignette sinematik ringan berbasis CSS (nol beban GPU 3D) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 64%, rgba(12,8,5,0.34) 100%)',
        }}
      />
    </div>
  );
}
