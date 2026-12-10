import { Suspense } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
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
        dpr={quality === 'high' ? [1, 2] : [1, 1.5]}
        camera={{
          fov: 56,
          near: 0.1,
          far: 140,
          position: layout.spawnPosition,
        }}
        gl={{
          antialias: quality !== 'high',
          powerPreference: 'high-performance',
          stencil: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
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

          {quality === 'high' && (
            <EffectComposer multisampling={4}>
              <N8AO
                halfRes
                aoRadius={0.7}
                intensity={1.35}
                distanceFalloff={0.85}
                quality="medium"
              />
              <Bloom mipmapBlur luminanceThreshold={1.12} intensity={0.22} />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          )}
        </Suspense>
      </Canvas>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 68%, rgba(12,8,5,0.28) 100%)',
        }}
      />
    </div>
  );
}
