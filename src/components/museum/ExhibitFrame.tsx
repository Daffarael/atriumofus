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

    const optimizedUrl = optimizeMediaUrl(url, 1600);
    loader.load(
      optimizedUrl,
      (tex) => {
        if (!active) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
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

  // Dimensi bingkai berlapis realistis
  const matBorder = 0.085;
  const frameBorder = 0.055;
  const outerW = w + (matBorder + frameBorder) * 2;
  const outerH = h + (matBorder + frameBorder) * 2;
  const frameDepth = 0.052;

  const isLeft = placed.side === 'left';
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

  return (
    <group position={placed.position} rotation={[0, placed.rotationY, 0]}>
      {/* Wall-Wash Halo lembut di dinding (projected light cone tanpa membebani GPU) */}
      <mesh position={[0, 0.42, 0.004]}>
        <planeGeometry args={[outerW * 2.15, outerH * 2.5]} />
        <meshBasicMaterial
          map={wallWashTex}
          transparent
          opacity={hovered || isFocused ? 0.92 : 0.72}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Bayangan kontak lembut di belakang bingkai pada dinding */}
      <mesh position={[0, -0.02, 0.008]}>
        <planeGeometry args={[outerW + 0.16, outerH + 0.16]} />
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
        {/* Kotak luar kayu walnut bertekstur PBR */}
        <mesh position={[0, 0, frameDepth * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[outerW, outerH, frameDepth]} />
          <meshStandardMaterial
            {...woodTex}
            color={hovered || isFocused ? '#6a4d35' : '#533b28'}
            roughness={0.48}
            metalness={0.08}
          />
        </mesh>

        {/* List dalam aksen brushed brass tipis */}
        <mesh position={[0, 0, frameDepth + 0.002]}>
          <boxGeometry args={[w + matBorder * 2 + 0.018, h + matBorder * 2 + 0.018, 0.006]} />
          <meshStandardMaterial
            color="#b89358"
            roughness={0.32}
            metalness={0.86}
          />
        </mesh>

        {/* Passe-partout / Matboard linen krem museum */}
        <mesh position={[0, 0, frameDepth + 0.005]} receiveShadow>
          <boxGeometry args={[w + matBorder * 2, h + matBorder * 2, 0.004]} />
          <meshStandardMaterial color="#f2ece1" roughness={0.92} metalness={0.0} />
        </mesh>

        {/* Foto Kenangan Resolusi Tinggi */}
        <mesh position={[0, 0, frameDepth + 0.009]}>
          <planeGeometry args={[w, h]} />
          {photoTexture ? (
            <meshStandardMaterial
              key={`photo-${photoTexture.uuid}`}
              map={photoTexture}
              color="#ffffff"
              roughness={0.54}
              metalness={0.02}
              envMapIntensity={0.2}
            />
          ) : (
            <meshStandardMaterial key="photo-loading" color="#2c241e" roughness={0.85} />
          )}
        </mesh>

        {/* Kaca pelindung fisik anti-silau ringan GPU */}
        <mesh position={[0, 0, frameDepth + 0.016]}>
          <planeGeometry args={[w + matBorder * 1.9, h + matBorder * 1.9]} />
          <meshStandardMaterial
            color="#ffffff"
            transparent
            opacity={0.035}
            roughness={0.14}
            metalness={0.08}
            envMapIntensity={0.35}
            depthWrite={false}
          />
        </mesh>

        {/* Kap Lampu Sorot Kuningan / Hitam di atas bingkai (Gallery Picture Light) */}
        <group position={[0, outerH * 0.5 + 0.22, 0.22]}>
          {/* Tangkai ke dinding */}
          <mesh position={[0, 0, -0.11]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.012, 0.22, 12]} />
            <meshStandardMaterial color="#201c18" roughness={0.35} metalness={0.85} />
          </mesh>
          {/* Kepala lampu sorot */}
          <mesh rotation={[0.45, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.026, 0.026, 0.42, 16]} />
            <meshStandardMaterial color="#b89358" roughness={0.3} metalness={0.88} />
          </mesh>
          {/* Pendaran filamen lampu hangat */}
          <mesh position={[0, -0.018, 0.01]} rotation={[0.45, 0, 0]}>
            <planeGeometry args={[0.36, 0.022]} />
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
