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
  const maxAniso = Math.min(16, gl.capabilities.getMaxAnisotropy());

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
    canvas.width = 512;
    canvas.height = 768;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Skalakan konteks agar gradien radial membentuk sorotan elips lembut tanpa garis tepi terpotong
    ctx.save();
    ctx.translate(256, 360);
    ctx.scale(1, 1.42);
    const grad = ctx.createRadialGradient(0, -55, 8, 0, 0, 240);
    grad.addColorStop(0, 'rgba(255, 228, 178, 0.36)');
    grad.addColorStop(0.25, 'rgba(255, 214, 152, 0.2)');
    grad.addColorStop(0.55, 'rgba(255, 196, 130, 0.07)');
    grad.addColorStop(0.82, 'rgba(255, 190, 120, 0.015)');
    grad.addColorStop(1, 'rgba(255, 190, 120, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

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
