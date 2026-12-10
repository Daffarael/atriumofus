import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useTexture } from '@react-three/drei';
import { useThree } from '@react-three/fiber';

interface PbrPaths {
  map: string;
  normalMap: string;
  roughnessMap: string;
  aoMap: string;
}

/**
 * Memuat set tekstur PBR asli (Color, Normal, Roughness, AO) dengan ColorSpace & Anisotropy
 * yang akurat agar permukaan tidak tampak plastik atau buram di sudut pandang datar.
 */
export function useTiledPbrSet(
  paths: PbrPaths,
  repeat: [number, number] = [1, 1]
) {
  const { gl } = useThree();
  const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());

  const textures = useTexture({
    map: paths.map,
    normalMap: paths.normalMap,
    roughnessMap: paths.roughnessMap,
    aoMap: paths.aoMap,
  });

  useEffect(() => {
    const entries: Array<[keyof PbrPaths, THREE.Texture]> = [
      ['map', textures.map],
      ['normalMap', textures.normalMap],
      ['roughnessMap', textures.roughnessMap],
      ['aoMap', textures.aoMap],
    ];
    for (const [key, tex] of entries) {
      if (!tex) continue;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat[0], repeat[1]);
      tex.anisotropy = maxAniso;
      // Hanya albedo/diffuse yang sRGB; map data fisik wajib Linear (NoColorSpace)
      tex.colorSpace = key === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.needsUpdate = true;
    }
  }, [textures, repeat[0], repeat[1], maxAniso]);

  return textures;
}

/**
 * Menghasilkan peta wall-wash spotlight lembut secara prosedural untuk dinding di atas tiap lukisan,
 * sehingga seluruh galeri (walau 50+ foto) memiliki efek pencahayaan hangat tanpa membebani limit shader SpotLight WebGL.
 */
export function useWallWashHaloTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 384;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Bentuk kerucut sorotan hangat dari lampu galeri atas turun membasuh bingkai
    const grad = ctx.createRadialGradient(128, 86, 6, 128, 175, 195);
    grad.addColorStop(0, 'rgba(255, 224, 170, 0.52)');
    grad.addColorStop(0.28, 'rgba(255, 212, 148, 0.28)');
    grad.addColorStop(0.65, 'rgba(255, 196, 128, 0.08)');
    grad.addColorStop(1, 'rgba(255, 196, 128, 0.0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(128, 185, 118, 180, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);
}

/**
 * Menghasilkan soft contact shadow quad halus di belakang setiap bingkai foto atau bawah furnitur
 * agar foto tampak menempel berjarak realistis (berdimensi) pada dinding plaster.
 */
export function useSoftRectShadowTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createRadialGradient(64, 64, 24, 64, 64, 62);
    grad.addColorStop(0, 'rgba(12, 8, 5, 0.45)');
    grad.addColorStop(0.65, 'rgba(12, 8, 5, 0.22)');
    grad.addColorStop(1, 'rgba(12, 8, 5, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);
}
