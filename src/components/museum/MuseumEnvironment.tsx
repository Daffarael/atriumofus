import { useRef } from 'react';
import * as THREE from 'three';
import { Environment } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMuseumStore } from '../../hooks/useMuseumStore';

/**
 * Pengaturan atmosfer Atrium Senja fotorealistis (Dioptimalkan 60 FPS Laptop):
 * - HDRI Glasshouse Sunset asli untuk refleksi marmer/kaca & langit di balik skylight
 * - Directional Sun Light bergerak bertahap mengikuti kamera agar bayangan skylight tetap tajam
 * - Hardware MSAA + ACESFilmicToneMapping native tanpa overhead render pass post-processing berlapis
 */
export function MuseumEnvironment() {
  const quality = useMuseumStore((s) => s.quality);
  const sunRef = useRef<THREE.DirectionalLight | null>(null);
  const targetRef = useRef<THREE.Object3D>(new THREE.Object3D());
  const lastSunZRef = useRef<number | null>(null);

  useFrame(({ camera, scene }) => {
    if (!sunRef.current) return;
    if (!targetRef.current.parent) {
      scene.add(targetRef.current);
    }
    const camZ = camera.position.z;
    if (lastSunZRef.current !== null && Math.abs(camZ - lastSunZRef.current) < 1.2) {
      return;
    }
    lastSunZRef.current = camZ;
    sunRef.current.position.set(16, 25, camZ - 6);
    targetRef.current.position.set(0, 0, camZ - 4);
    sunRef.current.target = targetRef.current;
    sunRef.current.target.updateMatrixWorld();
  });

  return (
    <>
      <color attach="background" args={['#2b1e16']} />
      <fogExp2 attach="fog" args={['#38261b', 0.0085]} />

      {/* Langit senja HDRI nyata terlihat melalui atap kaca skylight */}
      <Environment
        files="/hdri/glasshouse_sunset_1k.hdr"
        background
        backgroundBlurriness={0.04}
        backgroundIntensity={0.85}
        environmentIntensity={0.72}
      />

      {/* Ambient minimal agar sudut ruang tetap berdimensi (tidak datar/kartun) */}
      <ambientLight intensity={0.14} color="#ffe8d1" />
      <hemisphereLight args={['#ffd7a8', '#3c2e24', 0.44]} />

      {/* Matahari Senja Golden Hour menembus kisi-kisi kaca skylight */}
      <directionalLight
        ref={sunRef}
        position={[16, 25, -8]}
        intensity={2.75}
        color="#ffbe7b"
        castShadow
        shadow-mapSize-width={quality === 'high' ? 1536 : 1024}
        shadow-mapSize-height={quality === 'high' ? 1536 : 1024}
        shadow-radius={3}
        shadow-camera-near={5}
        shadow-camera-far={55}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.00025}
        shadow-normalBias={0.02}
      />

      {/* Pantulan langit senja lembut dari arah berlawanan */}
      <directionalLight
        position={[-14, 12, 8]}
        intensity={0.38}
        color="#b9cce8"
      />
    </>
  );
}
