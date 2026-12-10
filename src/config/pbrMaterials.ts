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

    // Sorotan lampu galeri yang menyebar ke BAWAH dari kap lampu (bukan ke atas plafon)
    const verticalGrad = ctx.createLinearGradient(0, 18, 0, 720);
    verticalGrad.addColorStop(0, 'rgba(255, 226, 178, 0)');
    verticalGrad.addColorStop(0.05, 'rgba(255, 232, 188, 0.42)');
    verticalGrad.addColorStop(0.22, 'rgba(255, 220, 165, 0.24)');
    verticalGrad.addColorStop(0.58, 'rgba(255, 206, 144, 0.08)');
    verticalGrad.addColorStop(1, 'rgba(255, 200, 136, 0)');

    // Bentuk kerucut melebar ke bawah
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(196, 22);
    ctx.lineTo(316, 22);
    ctx.quadraticCurveTo(465, 340, 496, 730);
    ctx.lineTo(16, 730);
    ctx.quadraticCurveTo(47, 340, 196, 22);
    ctx.closePath();
    ctx.fillStyle = verticalGrad;
    ctx.filter = 'blur(26px)';
    ctx.fill();
    ctx.restore();

    // Titik hangat fokus tepat di bawah kap lampu
    ctx.save();
    ctx.translate(256, 105);
    ctx.scale(1.15, 0.68);
    const topSpot = ctx.createRadialGradient(0, 0, 4, 0, 0, 135);
    topSpot.addColorStop(0, 'rgba(255, 238, 200, 0.34)');
    topSpot.addColorStop(0.45, 'rgba(255, 222, 168, 0.14)');
    topSpot.addColorStop(1, 'rgba(255, 212, 152, 0)');
    ctx.fillStyle = topSpot;
    ctx.beginPath();
    ctx.arc(0, 0, 135, 0, Math.PI * 2);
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
