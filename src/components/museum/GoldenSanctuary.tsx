import { useState } from 'react';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import { useTiledPbrSet } from '../../config/pbrMaterials';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import {
  CORRIDOR_HALF_WIDTH,
  SANCTUARY_HALF_WIDTH,
  SANCTUARY_LENGTH,
  WALL_THICKNESS,
} from '../../lib/museumLayoutGenerator';
import type { Memory, MuseumLayout, MuseumSettings } from '../../types/museum';
import { NormalizedGltfModel } from './AtriumDecor';

/**
 * Ruang Akhir ("The Golden Sanctuary"):
 * Pavilion yang lebih luas dan tenang di ujung lorong, dilengkapi atap kaca skylight besar,
 * pohon atrium utama di tengah, bangku berdua, foto istimewa akhir, serta Pedestal Surat & Buku Tamu.
 */
export function GoldenSanctuary({
  layout,
  settings,
  featuredMemory,
}: {
  layout: MuseumLayout;
  settings: MuseumSettings;
  featuredMemory: Memory | null;
}) {
  const [pedestalHovered, setPedestalHovered] = useState(false);
  const setLetterModalOpen = useMuseumStore((s) => s.setLetterModalOpen);
  const focusFrame = useMuseumStore((s) => s.focusFrame);

  const wallTex = useTiledPbrSet(
    {
      map: '/textures/wall/color.jpg',
      normalMap: '/textures/wall/normal.jpg',
      roughnessMap: '/textures/wall/roughness.jpg',
      aoMap: '/textures/wall/ao.jpg',
    },
    [3.5, 1.8]
  );

  const limestoneTex = useTiledPbrSet(
    {
      map: '/textures/limestone/color.jpg',
      normalMap: '/textures/limestone/normal.jpg',
      roughnessMap: '/textures/limestone/roughness.jpg',
      aoMap: '/textures/limestone/ao.jpg',
    },
    [2.5, 1.5]
  );

  const woodTex = useTiledPbrSet(
    {
      map: '/textures/wood/color.jpg',
      normalMap: '/textures/wood/normal.jpg',
      roughnessMap: '/textures/wood/roughness.jpg',
      aoMap: '/textures/wood/ao.jpg',
    },
    [2, 2]
  );

  const H = 5.4;
  const cz = layout.sanctuaryCenterZ;
  const endZ = layout.sanctuaryZEnd;
  const entryZ = layout.corridorEndZ;
  const sideWingWidth = SANCTUARY_HALF_WIDTH - CORRIDOR_HALF_WIDTH;

  const featuredIdx = featuredMemory
    ? layout.frames.findIndex((f) => f.memory.id === featuredMemory.id)
    : -1;

  return (
    <group>
      {/* Dinding Kiri & Kanan Sanctuary */}
      {[-1, 1].map((dir) => (
        <group key={`sanc-wall-${dir}`}>
          <mesh
            position={[dir * (SANCTUARY_HALF_WIDTH + WALL_THICKNESS * 0.5), H * 0.5, cz]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[WALL_THICKNESS, H, SANCTUARY_LENGTH]} />
            <meshStandardMaterial {...wallTex} color="#f5ece1" roughness={0.86} />
          </mesh>
          {/* List lantai kayu */}
          <mesh position={[dir * (SANCTUARY_HALF_WIDTH - 0.015), 0.075, cz]}>
            <boxGeometry args={[0.03, 0.15, SANCTUARY_LENGTH]} />
            <meshStandardMaterial {...woodTex} color="#4d3726" roughness={0.5} />
          </mesh>
          {/* Dinding penghubung depan (mengisi pelebaran dari 4.2m ke 6.2m) */}
          <mesh
            position={[
              dir * (CORRIDOR_HALF_WIDTH + sideWingWidth * 0.5),
              H * 0.5,
              entryZ,
            ]}
            receiveShadow
          >
            <boxGeometry args={[sideWingWidth + WALL_THICKNESS, H, WALL_THICKNESS]} />
            <meshStandardMaterial {...wallTex} color="#efe4d6" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {/* Dinding Paling Belakang Sanctuary */}
      <mesh
        position={[0, H * 0.5, endZ - WALL_THICKNESS * 0.5]}
        receiveShadow
      >
        <boxGeometry args={[SANCTUARY_HALF_WIDTH * 2 + WALL_THICKNESS * 2, H, WALL_THICKNESS]} />
        <meshStandardMaterial {...wallTex} color="#efe3d4" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.075, endZ + 0.015]}>
        <boxGeometry args={[SANCTUARY_HALF_WIDTH * 2, 0.15, 0.03]} />
        <meshStandardMaterial {...woodTex} color="#4d3726" roughness={0.5} />
      </mesh>

      {/* Panel Kayu Vertikal Arsitektural di Dinding Belakang Sanctuary */}
      {Array.from({ length: 19 }).map((_, idx) => {
        const x = -2.25 + idx * 0.25;
        return (
          <mesh key={`slat-${idx}`} position={[x, 2.55, endZ + 0.03]} castShadow receiveShadow>
            <boxGeometry args={[0.055, 4.7, 0.06]} />
            <meshStandardMaterial {...woodTex} color="#583f2c" roughness={0.52} />
          </mesh>
        );
      })}

      {/* Atap Plafon Sanctuary dengan Skylight Kubah Tengah Besar (7.6m x 7.6m) */}
      {[-1, 1].map((dir) => (
        <mesh key={`s-ceil-x-${dir}`} position={[dir * 5.05, H + 0.08, cz]} receiveShadow>
          <boxGeometry args={[2.5, 0.2, SANCTUARY_LENGTH]} />
          <meshStandardMaterial color="#ece3d6" roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, H + 0.08, entryZ - 1.2]} receiveShadow>
        <boxGeometry args={[8.0, 0.2, 2.4]} />
        <meshStandardMaterial color="#ece3d6" roughness={0.85} />
      </mesh>
      <mesh position={[0, H + 0.08, endZ + 1.2]} receiveShadow>
        <boxGeometry args={[8.0, 0.2, 2.4]} />
        <meshStandardMaterial color="#ece3d6" roughness={0.85} />
      </mesh>

      {/* Kaca Skylight Sanctuary + Kisi Balok Kayu Bersilang */}
      <mesh position={[0, H + 0.45, cz]}>
        <boxGeometry args={[7.8, 0.03, 7.8]} />
        <meshStandardMaterial
          color="#fff3e0"
          transparent
          opacity={0.15}
          roughness={0.1}
          metalness={0.1}
          envMapIntensity={0.9}
          depthWrite={false}
        />
      </mesh>
      {[-3.0, -1.8, -0.6, 0.6, 1.8, 3.0].map((offset) => (
        <mesh key={`s-beam-${offset}`} position={[0, H + 0.28, cz + offset]} castShadow>
          <boxGeometry args={[7.8, 0.24, 0.08]} />
          <meshStandardMaterial {...woodTex} color="#4e3726" roughness={0.55} />
        </mesh>
      ))}

      {/* ================================================================= */}
      {/* POHON ATRIUM UTAMA DI PUSAT RUANGAN + BANGKU BERDUA               */}
      {/* ================================================================= */}
      <group position={[0, 0, cz]}>
        {/* Planter Bundar Travertine */}
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.38, 1.44, 0.56, 36]} />
          <meshStandardMaterial {...limestoneTex} color="#e9decb" roughness={0.82} />
        </mesh>
        {/* Ring Atas Kayu */}
        <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.44, 1.44, 0.045, 40]} />
          <meshStandardMaterial {...woodTex} color="#5e432e" roughness={0.58} />
        </mesh>
        {/* Tanah Gelap di dalam planter */}
        <mesh position={[0, 0.568, 0]} receiveShadow>
          <cylinderGeometry args={[1.2, 1.2, 0.024, 36]} />
          <meshStandardMaterial color="#271e16" roughness={0.96} />
        </mesh>

        {/* Pohon indoor besar realistik */}
        <NormalizedGltfModel
          url="/models/pachira_aquatica_01/pachira_aquatica_01_1k.gltf"
          targetHeight={3.35}
          position={[0, 0.565, 0]}
          onlyNodeSuffix="_b"
        />

        {/* Sepasang Ottoman untuk duduk santai di kiri & kanan */}
        <NormalizedGltfModel
          url="/models/ottoman_01/Ottoman_01_1k.gltf"
          targetHeight={0.46}
          position={[-2.65, 0, 0]}
          rotationY={Math.PI / 2}
        />
        <NormalizedGltfModel
          url="/models/ottoman_01/Ottoman_01_1k.gltf"
          targetHeight={0.46}
          position={[2.65, 0, 0]}
          rotationY={-Math.PI / 2}
        />
      </group>

      {/* Tanaman sudut Sanctuary */}
      <NormalizedGltfModel
        url="/models/potted_plant_01/potted_plant_01_1k.gltf"
        targetHeight={1.65}
        position={[-4.9, 0, endZ + 1.2]}
        castShadow={false}
      />
      <NormalizedGltfModel
        url="/models/potted_plant_01/potted_plant_01_1k.gltf"
        targetHeight={1.65}
        position={[4.9, 0, endZ + 1.2]}
        castShadow={false}
      />

      {/* ================================================================= */}
      {/* PEDESTAL INTERAKTIF: SURAT PENUTUP & BUKU TAMU                   */}
      {/* ================================================================= */}
      <group
        position={layout.letterPedestalPos}
        onClick={(e) => {
          e.stopPropagation();
          setLetterModalOpen(true);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setPedestalHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setPedestalHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.96, 0.58]} />
          <meshStandardMaterial {...limestoneTex} color="#eadfce" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[0.98, 0.06, 0.64]} />
          <meshStandardMaterial color="#25201c" roughness={0.5} metalness={0.3} />
        </mesh>

        {/* Buku / Lembaran Surat Berlapis Kuningan di Atas Pedestal */}
        <group position={[0, 1.0, 0.02]} rotation={[-0.28, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.78, 0.52, 0.04]} />
            <meshStandardMaterial
              color={pedestalHovered ? '#dfc084' : '#b89254'}
              roughness={0.28}
              metalness={0.86}
            />
          </mesh>
          {/* Kertas surat hangat */}
          <mesh position={[0, 0, 0.026]}>
            <boxGeometry args={[0.66, 0.44, 0.014]} />
            <meshStandardMaterial
              color="#f8f1e4"
              emissive="#ffdfa8"
              emissiveIntensity={pedestalHovered ? 0.14 : 0.02}
              roughness={0.82}
            />
          </mesh>
          <Text
            position={[0, 0.12, 0.038]}
            font="/fonts/serif-display.ttf"
            fontSize={0.044}
            maxWidth={0.58}
            textAlign="center"
            color="#2b2118"
            anchorX="center"
            anchorY="middle"
          >
            {settings.finale_letter_title}
          </Text>
          <Text
            position={[0, -0.02, 0.038]}
            font="/fonts/sans-body.ttf"
            fontSize={0.022}
            maxWidth={0.56}
            textAlign="center"
            color="#5c4b3b"
            anchorX="center"
            anchorY="middle"
          >
            Surat Tentang Kita & Buku Tamu Kenangan
          </Text>
          <Text
            position={[0, -0.14, 0.038]}
            font="/fonts/sans-body.ttf"
            fontSize={0.02}
            color={pedestalHovered ? '#9c5a18' : '#7a6348'}
            anchorX="center"
            anchorY="middle"
          >
            [ Klik untuk Membuka Surat & Mengisi Pesan ]
          </Text>
        </group>

        {/* Cahaya hangat khusus menyinari pedestal surat */}
        <pointLight
          position={[0, 2.25, 0.45]}
          intensity={pedestalHovered ? 6 : 3.8}
          distance={5.5}
          decay={2}
          color="#ffe0ad"
        />
      </group>

      {/* ================================================================= */}
      {/* PLAKAT JUDUL BESAR & TOMBOL CEPAT KE FOTO UNGGULAN DI DINDING     */}
      {/* ================================================================= */}
      <group position={[0, 2.85, endZ + 0.09]}>
        <mesh castShadow>
          <boxGeometry args={[3.4, 1.32, 0.06]} />
          <meshStandardMaterial color="#181512" roughness={0.5} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0, -0.01]}>
          <boxGeometry args={[3.48, 1.4, 0.05]} />
          <meshStandardMaterial color="#b79153" roughness={0.3} metalness={0.88} />
        </mesh>
        <Text
          position={[0, 0.34, 0.035]}
          font="/fonts/sans-body.ttf"
          fontSize={0.08}
          color="#d5ad6d"
          anchorX="center"
          anchorY="middle"
        >
          THE GOLDEN SANCTUARY
        </Text>
        <Text
          position={[0, 0.06, 0.035]}
          font="/fonts/serif-display.ttf"
          fontSize={0.21}
          maxWidth={3.1}
          textAlign="center"
          color="#fbf4e9"
          anchorX="center"
          anchorY="middle"
        >
          {settings.exhibition_title}
        </Text>
        {featuredMemory && featuredIdx >= 0 ? (
          <Text
            position={[0, -0.35, 0.035]}
            font="/fonts/sans-body.ttf"
            fontSize={0.075}
            maxWidth={2.9}
            color="#cbb79b"
            anchorX="center"
            anchorY="middle"
            onClick={(e) => {
              e.stopPropagation();
              focusFrame(featuredIdx);
            }}
          >
            {featuredMemory.title}
          </Text>
        ) : null}
      </group>
    </group>
  );
}
