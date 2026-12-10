import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { PlacedFrame } from '../../types/museum';

const POOL_SIZE = 2;

/**
 * Dynamic Light Pool: mengelola maksimal 4 lampu SpotLight fisik Three.js nyata
 * yang otomatis berpindah mulus ke 4 bingkai foto paling dekat dengan kamera pemain.
 * Menjamin 60 FPS tanpa batas shader GPU meskipun museum berisi 50–100+ foto!
 */
export function DynamicLightPool({ frames }: { frames: PlacedFrame[] }) {
  const { scene } = useThree();
  const lightsRef = useRef<
    Array<{ light: THREE.SpotLight; target: THREE.Object3D }>
  >([]);

  const tempCam = useMemo(() => new THREE.Vector3(), []);
  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const lastRankedCamRef = useRef<THREE.Vector3>(new THREE.Vector3(999, 999, 999));
  const cachedRankedRef = useRef<Array<{ frame: PlacedFrame; distSq: number }>>([]);

  useEffect(() => {
    const pool: Array<{ light: THREE.SpotLight; target: THREE.Object3D }> = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      const target = new THREE.Object3D();
      const light = new THREE.SpotLight('#ffdcb3', 0, 10.5, Math.PI / 3.6, 1.0, 1.35);
      light.castShadow = false;
      scene.add(target);
      scene.add(light);
      light.target = target;
      pool.push({ light, target });
    }
    lightsRef.current = pool;
    return () => {
      for (const item of pool) {
        scene.remove(item.light);
        scene.remove(item.target);
        item.light.dispose();
      }
      lightsRef.current = [];
    };
  }, [scene]);

  useFrame(({ camera }) => {
    const pool = lightsRef.current;
    if (pool.length === 0) return;
    if (frames.length === 0) {
      pool.forEach((p) => (p.light.intensity = 0));
      return;
    }

    tempCam.copy(camera.position);
    if (tempCam.distanceToSquared(lastRankedCamRef.current) > 0.16 || cachedRankedRef.current.length === 0) {
      lastRankedCamRef.current.copy(tempCam);
      cachedRankedRef.current = frames
        .map((f) => {
          tempPos.set(f.position[0], f.position[1], f.position[2]);
          return { frame: f, distSq: tempCam.distanceToSquared(tempPos) };
        })
        .sort((a, b) => a.distSq - b.distSq)
        .slice(0, POOL_SIZE);
    }
    const ranked = cachedRankedRef.current;

    for (let i = 0; i < POOL_SIZE; i++) {
      const slot = pool[i];
      const match = ranked[i];
      if (!match) {
        slot.light.intensity = 0;
        continue;
      }
      const { frame, distSq } = match;
      slot.light.position.set(frame.spotlightPos[0], frame.spotlightPos[1], frame.spotlightPos[2]);
      slot.target.position.set(frame.position[0], frame.position[1] - 0.05, frame.position[2]);
      slot.target.updateMatrixWorld();

      // Fade intensity gently by distance so swaps never pop sharply
      const dist = Math.sqrt(distSq);
      const targetIntensity = dist < 14 ? 6.2 : 0;
      slot.light.intensity = THREE.MathUtils.lerp(slot.light.intensity, targetIntensity, 0.15);
    }
  });

  return null;
}
