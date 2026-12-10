import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import {
  useSoftRectShadowTexture,
  useTiledPbrSet,
  useWallWashHaloTexture,
} from '../../config/pbrMaterials';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import { optimizeMediaUrl } from '../../lib/utils';
import type { PlacedFrame } from '../../types/museum';

/**
 * Loader tekstur foto per-bingkai non-blocking agar menambah/menghapus foto di Kurator Studio
 * tidak menyebabkan seluruh scene 3D berkedip ulang (no full-scene Suspense reset).
 */
function useMemoryTexture(url: string): THREE.Texture | null {
  const { gl } = useThree();
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let active = true;
    let loadedTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    const optimizedUrl = optimizeMediaUrl(url, 2400);
    loader.load(
      optimizedUrl,
      (tex) => {
        if (!active) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        loadedTex = tex;
        setTexture(tex);
      },
      undefined,
      () => {
        if (active) setTexture(null);
      }
    );

    return () => {
      active = false;
      if (loadedTex) loadedTex.dispose();
    };
  }, [url, gl]);

  return texture;
}

export function ExhibitFrame({
  placed,
  index,
}: {
  placed: PlacedFrame;
  index: number;
}) {
  const [hovered, setHovered] = useState(false);
  const focusFrame = useMuseumStore((s) => s.focusFrame);
  const focusedFrameIdx = useMuseumStore((s) => s.focusedFrameIdx);

  const photoTexture = useMemoryTexture(placed.memory.image_url);
  const wallWashTex = useWallWashHaloTexture();
  const shadowTex = useSoftRectShadowTexture();

  const woodTex = useTiledPbrSet(
    {
      map: '/textures/wood/color.jpg',
      normalMap: '/textures/wood/normal.jpg',
      roughnessMap: '/textures/wood/roughness.jpg',
      aoMap: '/textures/wood/ao.jpg',
    },
    [1, 1]
  );

  const isFocused = focusedFrameIdx === index;
  const { frameWidth: w, frameHeight: h } = placed;

  // Dimensi bingkai berlapis realistis dengan cekungan 3D nyata
  const matBorder = 0.085;
  const frameBorder = 0.058;
  const innerW = w + matBorder * 2;
  const innerH = h + matBorder * 2;
  const outerW = innerW + frameBorder * 2;
  const outerH = innerH + frameBorder * 2;
  const frameDepth = 0.058;
  const recessZ = 0.022;

  const isFinale = placed.side === 'finale';
  // Plakat di samping kanan foto (berdasarkan arah pandang)
  const plaqueLocalX = isFinale ? w * 0.5 + 0.55 : outerW * 0.5 + 0.38;

  const snippet =
    placed.memory.description.length > 105
      ? placed.memory.description.slice(0, 102).trim() + '...'
      : placed.memory.description;

  const handleSelect = (e: any) => {
    e.stopPropagation();
    focusFrame(index);
  };

  const frameColor = hovered || isFocused ? '#6a4d35' : '#523a27';

  return (
    <group position={placed.position} rotation={[0, placed.rotationY, 0]}>
      {/* Wall-Wash Halo lembut di dinding (gradien halus tanpa garis tepi) */}
      <mesh position={[0, 0.36, 0.004]}>
        <planeGeometry args={[outerW * 2.5, outerH * 2.8]} />
        <meshBasicMaterial
          map={wallWashTex}
          transparent
          opacity={hovered || isFocused ? 0.9 : 0.72}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Bayangan kontak lembut di belakang bingkai pada dinding */}
      <mesh position={[0, -0.02, 0.008]}>
        <planeGeometry args={[outerW + 0.2, outerH + 0.2]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>

      {/* Grup Bingkai Foto Interaktif */}
      <group
        onClick={handleSelect}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Papan belakang bingkai */}
        <mesh position={[0, 0, 0.008]} castShadow receiveShadow>
          <boxGeometry args={[outerW - 0.02, outerH - 0.02, 0.016]} />
          <meshStandardMaterial color="#2a1f16" roughness={0.75} />
        </mesh>

        {/* 4 Bilah Bingkai Kayu Walnut 3D (membentuk rongga/kedalaman nyata di sekeliling matboard) */}
        {/* Atas */}
        <mesh position={[0, (innerH + frameBorder) * 0.5, frameDepth * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[outerW, frameBorder, frameDepth]} />
          <meshStandardMaterial {...woodTex} color={frameColor} roughness={0.44} metalness={0.08} />
        </mesh>
        {/* Bawah */}
        <mesh position={[0, -(innerH + frameBorder) * 0.5, frameDepth * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[outerW, frameBorder, frameDepth]} />
          <meshStandardMaterial {...woodTex} color={frameColor} roughness={0.44} metalness={0.08} />
        </mesh>
        {/* Kiri */}
        <mesh position={[-(innerW + frameBorder) * 0.5, 0, frameDepth * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[frameBorder, innerH, frameDepth]} />
          <meshStandardMaterial {...woodTex} color={frameColor} roughness={0.44} metalness={0.08} />
        </mesh>
        {/* Kanan */}
        <mesh position={[(innerW + frameBorder) * 0.5, 0, frameDepth * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[frameBorder, innerH, frameDepth]} />
          <meshStandardMaterial {...woodTex} color={frameColor} roughness={0.44} metalness={0.08} />
        </mesh>

        {/* List dalam aksen brushed brass tipis (di dalam cekungan) */}
        <mesh position={[0, 0, recessZ - 0.001]}>
          <boxGeometry args={[innerW, innerH, 0.01]} />
          <meshStandardMaterial color="#b89358" roughness={0.28} metalness={0.88} />
        </mesh>

        {/* Passe-partout / Matboard linen krem museum di dalam cekungan */}
        <mesh position={[0, 0, recessZ + 0.004]} receiveShadow>
          <boxGeometry args={[innerW - 0.014, innerH - 0.014, 0.006]} />
          <meshStandardMaterial color="#f2ece1" roughness={0.92} metalness={0.0} />
        </mesh>

        {/* Foto Kenangan Resolusi Tinggi */}
        <mesh position={[0, 0, recessZ + 0.0085]}>
          <planeGeometry args={[w, h]} />
          {photoTexture ? (
            <meshStandardMaterial
              key={`photo-${photoTexture.uuid}`}
              map={photoTexture}
              color="#ffffff"
              roughness={0.5}
              metalness={0.02}
              envMapIntensity={0.22}
            />
          ) : (
            <meshStandardMaterial key="photo-loading" color="#2c241e" roughness={0.85} />
          )}
        </mesh>

        {/* Kaca pelindung fisik anti-silau */}
        <mesh position={[0, 0, recessZ + 0.016]}>
          <planeGeometry args={[innerW - 0.016, innerH - 0.016]} />
          <meshStandardMaterial
            color="#ffffff"
            transparent
            opacity={0.04}
            roughness={0.1}
            metalness={0.1}
            envMapIntensity={0.42}
            depthWrite={false}
          />
        </mesh>

        {/* Kap Lampu Sorot Kuningan di atas bingkai (Gallery Picture Light) */}
        <group position={[0, outerH * 0.5 + 0.2, 0.24]}>
          {/* Plat dudukan dinding kuningan */}
          <mesh position={[0, -0.02, -0.23]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.036, 0.036, 0.018, 20]} />
            <meshStandardMaterial color="#b89358" roughness={0.3} metalness={0.88} />
          </mesh>
          {/* Tangkai ke dinding */}
          <mesh position={[0, -0.01, -0.12]} rotation={[Math.PI / 2 + 0.08, 0, 0]} castShadow>
            <cylinderGeometry args={[0.01, 0.01, 0.23, 14]} />
            <meshStandardMaterial color="#201c18" roughness={0.32} metalness={0.86} />
          </mesh>
          {/* Kepala lampu sorot */}
          <mesh rotation={[0.45, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.024, 0.024, 0.44, 20]} />
            <meshStandardMaterial color="#b89358" roughness={0.28} metalness={0.9} />
          </mesh>
          {/* Pendaran filamen lampu hangat */}
          <mesh position={[0, -0.017, 0.01]} rotation={[0.45, 0, 0]}>
            <planeGeometry args={[0.38, 0.022]} />
            <meshBasicMaterial color="#ffe4b5" />
          </mesh>
        </group>
      </group>

      {/* ================================================================= */}
      {/* PLAKAT DESKRIPSI MUSEUM DI SEBELAH FOTO                           */}
      {/* ================================================================= */}
      <group
        position={[plaqueLocalX, -0.14, 0.012]}
        onClick={handleSelect}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Bayangan belakang plakat */}
        <mesh position={[0, -0.005, -0.006]}>
          <planeGeometry args={[0.46, 0.34]} />
          <meshBasicMaterial map={shadowTex} transparent opacity={0.55} depthWrite={false} />
        </mesh>

        {/* Plat kuningan border luar */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.3, 0.014]} />
          <meshStandardMaterial
            color={hovered ? '#d4ad6e' : '#b89254'}
            roughness={0.34}
            metalness={0.82}
          />
        </mesh>

        {/* Badan plakat matte obsidian gelap */}
        <mesh position={[0, 0, 0.004]}>
          <boxGeometry args={[0.395, 0.275, 0.012]} />
          <meshStandardMaterial color="#191614" roughness={0.55} metalness={0.18} />
        </mesh>

        {/* Nomor Koleksi */}
        <Text
          position={[-0.175, 0.105, 0.012]}
          font="/fonts/sans-body.ttf"
          fontSize={0.016}
          color="#d5ad6d"
          anchorX="left"
          anchorY="top"
        >
          {`NO. ${String(placed.globalIndex).padStart(2, '0')}  •  ${placed.memory.memory_date || 'Kenangan'}`}
        </Text>

        {/* Judul Foto */}
        <Text
          position={[-0.175, 0.075, 0.012]}
          font="/fonts/serif-display.ttf"
          fontSize={0.026}
          maxWidth={0.35}
          lineHeight={1.15}
          color="#f7f1e7"
          anchorX="left"
          anchorY="top"
        >
          {placed.memory.title}
        </Text>

        {/* Lokasi */}
        {placed.memory.location ? (
          <Text
            position={[-0.175, 0.005, 0.012]}
            font="/fonts/sans-body.ttf"
            fontSize={0.014}
            maxWidth={0.35}
            color="#a99d8d"
            anchorX="left"
            anchorY="top"
          >
            {placed.memory.location}
          </Text>
        ) : null}

        {/* Cuplikan Deskripsi Cerita */}
        <Text
          position={[-0.175, -0.025, 0.012]}
          font="/fonts/sans-body.ttf"
          fontSize={0.0145}
          maxWidth={0.35}
          lineHeight={1.32}
          color="#ddd4c6"
          anchorX="left"
          anchorY="top"
        >
          {snippet}
        </Text>

        {/* Prompt kecil di kanan bawah plakat */}
        <Text
          position={[0.175, -0.112, 0.012]}
          font="/fonts/sans-body.ttf"
          fontSize={0.013}
          color={hovered ? '#ffdca2' : '#9c8669'}
          anchorX="right"
          anchorY="bottom"
        >
          Klik untuk baca cerita →
        </Text>
      </group>
    </group>
  );
}
