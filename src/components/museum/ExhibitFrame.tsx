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

/** Memperkirakan tinggi blok teks yang terbungkus sebelum Troika selesai mengukur bounds persis. */
function estimateTextBlockHeight(
  text: string,
  maxWidth: number,
  fontSize: number,
  lineHeight: number,
  avgCharWidthFactor = 0.54
): number {
  const clean = text.trim();
  if (!clean) return 0;
  const maxCharsPerLine = Math.max(8, Math.floor(maxWidth / (fontSize * avgCharWidthFactor)));
  let totalLines = 0;
  for (const para of clean.split(/\r?\n/)) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      totalLines += 1;
      continue;
    }
    let lineLen = 0;
    let lines = 1;
    for (const word of words) {
      if (word.length > maxCharsPerLine) {
        if (lineLen > 0) lines += 1;
        lines += Math.ceil(word.length / maxCharsPerLine) - 1;
        lineLen = word.length % maxCharsPerLine || maxCharsPerLine;
        continue;
      }
      const needed = lineLen === 0 ? word.length : lineLen + 1 + word.length;
      if (needed <= maxCharsPerLine) {
        lineLen = needed;
      } else {
        lines += 1;
        lineLen = word.length;
      }
    }
    totalLines += lines;
  }
  return totalLines * fontSize * lineHeight;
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

  const titleText = placed.memory.title.trim();
  const locationText = placed.memory.location.trim();
  const descriptionText = placed.memory.description.trim();

  const descLen = descriptionText.length;
  const plaqueWidth = descLen > 520 ? 0.64 : 0.56;
  const innerPlaqueWidth = plaqueWidth - 0.024;
  const padX = 0.042;
  const textMaxWidth = plaqueWidth - padX * 2;
  const leftTextX = -plaqueWidth * 0.5 + padX;
  const rightTextX = plaqueWidth * 0.5 - padX;

  const isFinale = placed.side === 'finale';
  // Plakat di samping kanan foto (menempel rata di dinding), tetap menjaga jarak dari bingkai & pilar
  const plaqueLocalX = isFinale
    ? w * 0.5 + 0.58 + (plaqueWidth - 0.46) * 0.5
    : outerW * 0.5 + 0.42 + (plaqueWidth - 0.46) * 0.35;

  const titleFontSize = 0.029;
  const titleLineHeight = 1.15;
  const locationFontSize = 0.0155;
  const locationLineHeight = 1.25;
  const descFontSize = descLen > 900 ? 0.0128 : descLen > 480 ? 0.0142 : 0.0156;
  const descLineHeight = 1.38;

  const measureSig = `${titleText}\n${locationText}\n${descriptionText}\n${textMaxWidth}\n${descFontSize}`;
  const [measured, setMeasured] = useState<{
    sig: string;
    title: number | null;
    loc: number | null;
    desc: number | null;
  }>({ sig: '', title: null, loc: null, desc: null });

  const handleMeasure =
    (field: 'title' | 'loc' | 'desc') =>
    (troikaMesh: { textRenderInfo?: { blockBounds?: number[] } }) => {
      const bounds = troikaMesh?.textRenderInfo?.blockBounds;
      if (!bounds || bounds.length < 4) return;
      const h = Math.max(0, bounds[3] - bounds[1]);
      setMeasured((prev) => {
        if (
          prev.sig === measureSig &&
          prev[field] !== null &&
          Math.abs((prev[field] ?? 0) - h) < 0.001
        ) {
          return prev;
        }
        const base =
          prev.sig === measureSig ? prev : { sig: measureSig, title: null, loc: null, desc: null };
        return { ...base, [field]: h };
      });
    };

  const titleH =
    measured.sig === measureSig && measured.title !== null
      ? measured.title
      : estimateTextBlockHeight(titleText, textMaxWidth, titleFontSize, titleLineHeight, 0.56);
  const locH = locationText
    ? measured.sig === measureSig && measured.loc !== null
      ? measured.loc
      : estimateTextBlockHeight(locationText, textMaxWidth, locationFontSize, locationLineHeight, 0.52)
    : 0;
  const descH = descriptionText
    ? measured.sig === measureSig && measured.desc !== null
      ? measured.desc
      : estimateTextBlockHeight(descriptionText, textMaxWidth, descFontSize, descLineHeight, 0.52)
    : 0;

  // Koordinat lokal relatif terhadap tepi atas plakat (y = 0 -> memanjang ke bawah -y)
  const indexY = -0.04;
  const titleY = -0.07;
  const locY = titleY - Math.max(0.032, titleH) - 0.014;
  const descY = locationText
    ? locY - Math.max(0.018, locH) - 0.016
    : titleY - Math.max(0.032, titleH) - 0.018;
  const contentBottomY = descriptionText
    ? descY - Math.max(0.02, descH)
    : locationText
      ? locY - Math.max(0.018, locH)
      : titleY - Math.max(0.032, titleH);

  // Tinggi minimal 0.32m; otomatis memanjang mengikuti isi cerita agar tidak terpotong
  const plaqueHeight = Math.max(0.32, -contentBottomY + 0.078);
  const innerPlaqueHeight = plaqueHeight - 0.024;
  const plaqueTopY = Math.min(0.42, 0.04 + Math.max(0, plaqueHeight - 0.56) * 0.5);
  const ctaY = -plaqueHeight + 0.034;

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
        position={[plaqueLocalX, plaqueTopY, 0]}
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
        <mesh position={[0, -plaqueHeight * 0.5 - 0.004, 0.002]}>
          <planeGeometry args={[plaqueWidth + 0.04, plaqueHeight + 0.04]} />
          <meshBasicMaterial map={shadowTex} transparent opacity={0.48} depthWrite={false} />
        </mesh>

        {/* Plat kuningan border luar menempel ke dinding (z = 0..0.012) */}
        <mesh position={[0, -plaqueHeight * 0.5, 0.006]} castShadow receiveShadow>
          <boxGeometry args={[plaqueWidth, plaqueHeight, 0.012]} />
          <meshStandardMaterial
            color={hovered ? '#d4ad6e' : '#b89254'}
            roughness={0.34}
            metalness={0.82}
          />
        </mesh>

        {/* Badan plakat matte gelap */}
        <mesh position={[0, -plaqueHeight * 0.5, 0.01]} receiveShadow>
          <boxGeometry args={[innerPlaqueWidth, innerPlaqueHeight, 0.01]} />
          <meshStandardMaterial color="#1d1916" roughness={0.58} metalness={0.14} />
        </mesh>

        {/* Nomor Koleksi & Tanggal */}
        <Text
          position={[leftTextX, indexY, 0.0165]}
          font="/fonts/sans-body.ttf"
          fontSize={0.0165}
          maxWidth={textMaxWidth}
          overflowWrap="break-word"
          color="#d5ad6d"
          anchorX="left"
          anchorY="top"
        >
          {indexLabel}
        </Text>

        {/* Judul Foto */}
        <Text
          position={[leftTextX, titleY, 0.0165]}
          font="/fonts/serif-display.ttf"
          fontSize={titleFontSize}
          maxWidth={textMaxWidth}
          lineHeight={titleLineHeight}
          overflowWrap="break-word"
          color="#f7f1e7"
          anchorX="left"
          anchorY="top"
          onSync={handleMeasure('title')}
        >
          {titleText}
        </Text>

        {/* Lokasi */}
        {locationText ? (
          <Text
            position={[leftTextX, locY, 0.0165]}
            font="/fonts/sans-body.ttf"
            fontSize={locationFontSize}
            maxWidth={textMaxWidth}
            lineHeight={locationLineHeight}
            overflowWrap="break-word"
            color="#b4a796"
            anchorX="left"
            anchorY="top"
            onSync={handleMeasure('loc')}
          >
            {locationText}
          </Text>
        ) : null}

        {/* Deskripsi Cerita Lengkap (tidak dipotong) */}
        {descriptionText ? (
          <Text
            position={[leftTextX, descY, 0.0165]}
            font="/fonts/sans-body.ttf"
            fontSize={descFontSize}
            maxWidth={textMaxWidth}
            lineHeight={descLineHeight}
            overflowWrap="break-word"
            color="#e2d9cb"
            anchorX="left"
            anchorY="top"
            onSync={handleMeasure('desc')}
          >
            {descriptionText}
          </Text>
        ) : null}

        {/* Prompt kecil di kanan bawah plakat */}
        <Text
          position={[rightTextX, ctaY, 0.0165]}
          font="/fonts/sans-body.ttf"
          fontSize={0.014}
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
