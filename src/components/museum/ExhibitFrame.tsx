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

  // Dimensi bingkai berlapis realistis (z = 0 tepat menempel di permukaan dinding)
  const matBorder = 0.085;
  const frameBorder = 0.058;
  const innerW = w + matBorder * 2;
  const innerH = h + matBorder * 2;
  const outerW = innerW + frameBorder * 2;
  const outerH = innerH + frameBorder * 2;
  const frameDepth = 0.058;
  const recessZ = 0.022;
  const lightY = outerH * 0.5 + 0.16;

  const isFinale = placed.side === 'finale';
  // Plakat di samping kanan foto (menempel rata di dinding)
  const plaqueLocalX = isFinale ? w * 0.5 + 0.58 : outerW * 0.5 + 0.42;

  const snippet =
    placed.memory.description.length > 96
      ? placed.memory.description.slice(0, 93).trim() + '...'
      : placed.memory.description;

  const handleSelect = (e: any) => {
    e.stopPropagation();
    focusFrame(index);
  };

  const frameColor = hovered || isFocused ? '#6a4d35' : '#4a3321';
  const indexLabel = `NO. ${String(placed.globalIndex).padStart(2, '0')}${
    placed.memory.memory_date ? `  •  ${placed.memory.memory_date}` : ''
  }`;
  const coneWidth = outerW * 2.15;
  const coneHeight = outerH + 0.65;
  const coneCenterY = lightY - coneHeight * 0.5 + 0.02;

  return (
    <group position={placed.position} rotation={[0, placed.rotationY, 0]}>
      {/* Sorotan Cahaya Lampu Galeri yang Memancar ke BAWAH (dari kap lampu ke bingkai) */}
      <mesh position={[0, coneCenterY, 0.002]}>
        <planeGeometry args={[coneWidth, coneHeight]} />
        <meshBasicMaterial
          map={wallWashTex}
          transparent
          opacity={hovered || isFocused ? 0.92 : 0.78}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Bayangan kontak lembut tepat di belakang bingkai pada dinding */}
      <mesh position={[0, -0.015, 0.003]}>
        <planeGeometry args={[outerW + 0.18, outerH + 0.18]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.75}
          depthWrite={false}
        />
      </mesh>

      {/* Grup Bingkai Foto & Lampu Sorot (Menempel Rapat ke Dinding z = 0) */}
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
        {/* Papan belakang bingkai menempel rata ke dinding (z = 0..0.016) */}
        <mesh position={[0, 0, 0.008]} castShadow receiveShadow>
          <boxGeometry args={[outerW - 0.01, outerH - 0.01, 0.016]} />
          <meshStandardMaterial color="#2a1f16" roughness={0.75} />
        </mesh>

        {/* 4 Bilah Bingkai Kayu Walnut 3D (membentuk rongga nyata di sekeliling matboard) */}
        <mesh position={[0, (innerH + frameBorder) * 0.5, frameDepth * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[outerW, frameBorder, frameDepth]} />
          <meshStandardMaterial {...woodTex} color={frameColor} roughness={0.44} metalness={0.08} />
        </mesh>
        <mesh position={[0, -(innerH + frameBorder) * 0.5, frameDepth * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[outerW, frameBorder, frameDepth]} />
          <meshStandardMaterial {...woodTex} color={frameColor} roughness={0.44} metalness={0.08} />
        </mesh>
        <mesh position={[-(innerW + frameBorder) * 0.5, 0, frameDepth * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[frameBorder, innerH, frameDepth]} />
          <meshStandardMaterial {...woodTex} color={frameColor} roughness={0.44} metalness={0.08} />
        </mesh>
        <mesh position={[(innerW + frameBorder) * 0.5, 0, frameDepth * 0.5]} castShadow receiveShadow>
          <boxGeometry args={[frameBorder, innerH, frameDepth]} />
          <meshStandardMaterial {...woodTex} color={frameColor} roughness={0.44} metalness={0.08} />
        </mesh>

        {/* List dalam aksen brushed brass tipis */}
        <mesh position={[0, 0, recessZ - 0.001]}>
          <boxGeometry args={[innerW, innerH, 0.01]} />
          <meshStandardMaterial color="#b89358" roughness={0.28} metalness={0.88} />
        </mesh>

        {/* Passe-partout / Matboard linen krem museum */}
        <mesh position={[0, 0, recessZ + 0.004]} receiveShadow>
          <boxGeometry args={[innerW - 0.014, innerH - 0.014, 0.006]} />
          <meshStandardMaterial color="#f2ece1" roughness={0.92} metalness={0.0} />
        </mesh>

        {/* Foto Resolusi Tinggi (kontras tajam & tidak silau) */}
        <mesh position={[0, 0, recessZ + 0.0085]}>
          <planeGeometry args={[w, h]} />
          {photoTexture ? (
            <meshStandardMaterial
              key={`photo-${photoTexture.uuid}`}
              map={photoTexture}
              color="#ffffff"
              roughness={0.44}
              metalness={0.01}
              envMapIntensity={0.08}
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
            opacity={0.028}
            roughness={0.08}
            metalness={0.1}
            envMapIntensity={0.28}
            depthWrite={false}
          />
        </mesh>

        {/* ================================================================= */}
        {/* LAMPU SOROT GALERI (TERPASANG FISIK RATA PADA DINDING z = 0)      */}
        {/* ================================================================= */}
        <group position={[0, lightY, 0]}>
          {/* Plat dudukan dinding kuningan menempel rapat (z = 0..0.016) */}
          <mesh position={[0, 0, 0.008]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.036, 0.038, 0.016, 24]} />
            <meshStandardMaterial color="#b89358" roughness={0.3} metalness={0.88} />
          </mesh>
          {/* Ring tutup tengah */}
          <mesh position={[0, 0, 0.018]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.016, 0.022, 0.012, 20]} />
            <meshStandardMaterial color="#a68149" roughness={0.32} metalness={0.88} />
          </mesh>
          {/* Tangkai kuningan lurus keluar dari tengah dudukan (z = 0.016..0.24) */}
          <mesh position={[0, 0, 0.13]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.0085, 0.0085, 0.23, 16]} />
            <meshStandardMaterial color="#b89358" roughness={0.28} metalness={0.9} />
          </mesh>
          {/* Sendi sambungan di belakang kap lampu */}
          <mesh position={[0, -0.004, 0.242]} castShadow>
            <sphereGeometry args={[0.014, 16, 16]} />
            <meshStandardMaterial color="#a68149" roughness={0.3} metalness={0.88} />
          </mesh>
          {/* Kap lampu sorot menghadap miring turun ke foto */}
          <group position={[0, -0.012, 0.256]} rotation={[0.42, 0, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.022, 0.022, 0.42, 24]} />
              <meshStandardMaterial color="#b89358" roughness={0.26} metalness={0.9} />
            </mesh>
            {/* Penutup ujung kiri & kanan */}
            {[-0.212, 0.212].map((capX) => (
              <mesh key={capX} position={[capX, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.023, 0.023, 0.006, 20]} />
                <meshStandardMaterial color="#9c7840" roughness={0.32} metalness={0.88} />
              </mesh>
            ))}
            {/* Diffuser LED hangat tersembunyi di sisi bawah kap */}
            <mesh position={[0, -0.021, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.36, 0.018]} />
              <meshBasicMaterial color="#ffe4b5" />
            </mesh>
          </group>
        </group>
      </group>

      {/* ================================================================= */}
      {/* PLAKAT DESKRIPSI MUSEUM MENEMPEL RATA DI DINDING (z = 0)          */}
      {/* ================================================================= */}
      <group
        position={[plaqueLocalX, -0.14, 0]}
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
        {/* Bayangan kontak lembut di dinding */}
        <mesh position={[0, -0.004, 0.002]}>
          <planeGeometry args={[0.5, 0.36]} />
          <meshBasicMaterial map={shadowTex} transparent opacity={0.48} depthWrite={false} />
        </mesh>

        {/* Plat kuningan border luar menempel ke dinding (z = 0..0.012) */}
        <mesh position={[0, 0, 0.006]} castShadow receiveShadow>
          <boxGeometry args={[0.46, 0.32, 0.012]} />
          <meshStandardMaterial
            color={hovered ? '#d4ad6e' : '#b89254'}
            roughness={0.34}
            metalness={0.82}
          />
        </mesh>

        {/* Badan plakat matte gelap */}
        <mesh position={[0, 0, 0.01]} receiveShadow>
          <boxGeometry args={[0.436, 0.296, 0.01]} />
          <meshStandardMaterial color="#1d1916" roughness={0.58} metalness={0.14} />
        </mesh>

        {/* Nomor Koleksi & Tanggal */}
        <Text
          position={[-0.192, 0.116, 0.0165]}
          font="/fonts/sans-body.ttf"
          fontSize={0.017}
          color="#d5ad6d"
          anchorX="left"
          anchorY="top"
        >
          {indexLabel}
        </Text>

        {/* Judul Foto */}
        <Text
          position={[-0.192, 0.084, 0.0165]}
          font="/fonts/serif-display.ttf"
          fontSize={0.031}
          maxWidth={0.38}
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
            position={[-0.192, 0.012, 0.0165]}
            font="/fonts/sans-body.ttf"
            fontSize={0.016}
            maxWidth={0.38}
            color="#b4a796"
            anchorX="left"
            anchorY="top"
          >
            {placed.memory.location}
          </Text>
        ) : null}

        {/* Cuplikan Deskripsi Cerita */}
        {snippet ? (
          <Text
            position={[-0.192, -0.02, 0.0165]}
            font="/fonts/sans-body.ttf"
            fontSize={0.016}
            maxWidth={0.38}
            lineHeight={1.34}
            color="#e2d9cb"
            anchorX="left"
            anchorY="top"
          >
            {snippet}
          </Text>
        ) : null}

        {/* Prompt kecil di kanan bawah plakat */}
        <Text
          position={[0.192, -0.122, 0.0165]}
          font="/fonts/sans-body.ttf"
          fontSize={0.0145}
          color={hovered ? '#ffdca2' : '#b29b7c'}
          anchorX="right"
          anchorY="bottom"
        >
          Klik untuk baca →
        </Text>
      </group>
    </group>
  );
}
