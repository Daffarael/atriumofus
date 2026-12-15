import { useMemo } from 'react';
import * as THREE from 'three';
import { MeshReflectorMaterial, Text } from '@react-three/drei';
import { useTiledPbrSet } from '../../config/pbrMaterials';
import {
  ARCHWAY_GAP,
  CORRIDOR_HALF_WIDTH,
  WALL_HEIGHT,
  WALL_THICKNESS,
} from '../../lib/museumLayoutGenerator';
import type { MuseumLayout, MuseumSettings } from '../../types/museum';
import {
  AtriumPlanterIsland,
  CoupleBench,
  GoldenDustMotes,
  NormalizedGltfModel,
} from './AtriumDecor';
import { ExhibitFrame } from './ExhibitFrame';

/**
 * Arsitektur Utama Atrium Senja:
 * - Lantai marmer reflektif halus + Normal/Roughness PBR asli
 * - Dinding Venetian plaster bertekstur + list lantai kayu kenari (skirting)
 * - Skylight kaca dengan kisi-kisi kayu peneduh yang menjatuhkan bayangan senja
 * - Gerbang lengkung batu antar-bab dengan plakat kuningan atas
 * - Podium Foyer penyambut tamu
 */
export function MuseumArchitecture({
  layout,
  settings,
  quality,
}: {
  layout: MuseumLayout;
  settings: MuseumSettings;
  quality: 'high' | 'balanced';
}) {
  const totalLen = Math.max(12, layout.foyerZStart - layout.sanctuaryZEnd + 2);
  const corridorLen = Math.max(8, layout.foyerZStart - layout.corridorEndZ);
  const corridorMidZ = (layout.foyerZStart + layout.corridorEndZ) * 0.5;
  const floorMidZ = (layout.foyerZStart + layout.sanctuaryZEnd) * 0.5;

  const floorTex = useTiledPbrSet(
    {
      map: '/textures/floor/color.jpg',
      normalMap: '/textures/floor/normal.jpg',
      roughnessMap: '/textures/floor/roughness.jpg',
      aoMap: '/textures/floor/ao.jpg',
    },
    [9.5, Math.max(9, Math.round(totalLen / 1.4))]
  );

  const wallTex = useTiledPbrSet(
    {
      map: '/textures/wall/color.jpg',
      normalMap: '/textures/wall/normal.jpg',
      roughnessMap: '/textures/wall/roughness.jpg',
      aoMap: '/textures/wall/ao.jpg',
    },
    [Math.max(8, Math.round(corridorLen / 1.4)), 2.5]
  );

  const limestoneTex = useTiledPbrSet(
    {
      map: '/textures/limestone/color.jpg',
      normalMap: '/textures/limestone/normal.jpg',
      roughnessMap: '/textures/limestone/roughness.jpg',
      aoMap: '/textures/limestone/ao.jpg',
    },
    [1.8, 1.8]
  );

  const woodTex = useTiledPbrSet(
    {
      map: '/textures/wood/color.jpg',
      normalMap: '/textures/wood/normal.jpg',
      roughnessMap: '/textures/wood/roughness.jpg',
      aoMap: '/textures/wood/ao.jpg',
    },
    [Math.max(4, Math.round(corridorLen / 3)), 1]
  );

  // Kisi-kisi kayu skylight di sepanjang lorong
  const louverZPositions = useMemo(() => {
    const arr: number[] = [];
    for (let z = layout.foyerZStart - 0.8; z >= layout.corridorEndZ + 0.6; z -= 1.25) {
      arr.push(Number(z.toFixed(2)));
    }
    return arr;
  }, [layout.foyerZStart, layout.corridorEndZ]);

  const foyerIntro = settings.foyer_intro.trim();
  const introFontSize =
    foyerIntro.length > 340 ? 0.0145 : foyerIntro.length > 220 ? 0.0165 : 0.019;

  return (
    <group>
      {/* ================================================================= */}
      {/* 1. LANTAI MARMER POLES REFLEKTIF (Mencakup Foyer, Lorong & Akhir) */}
      {/* ================================================================= */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, floorMidZ]}
        receiveShadow
      >
        <planeGeometry args={[14.5, totalLen]} />
        {quality === 'high' ? (
          <MeshReflectorMaterial
            map={floorTex.map}
            normalMap={floorTex.normalMap}
            normalScale={new THREE.Vector2(0.45, 0.45)}
            roughnessMap={floorTex.roughnessMap}
            color="#f2eadf"
            blur={[64, 24]}
            resolution={256}
            mixBlur={0.9}
            mixStrength={1.2}
            roughness={0.52}
            depthScale={0.4}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            metalness={0.08}
            mirror={0.3}
          />
        ) : (
          <meshStandardMaterial
            map={floorTex.map}
            normalMap={floorTex.normalMap}
            normalScale={new THREE.Vector2(0.35, 0.35)}
            roughnessMap={floorTex.roughnessMap}
            aoMap={floorTex.aoMap}
            aoMapIntensity={0.55}
            color="#f2eadf"
            roughness={0.28}
            metalness={0.14}
            envMapIntensity={1.2}
          />
        )}
      </mesh>

      {/* Karpet Batu Gelap Inlay memanjang di koridor tengah untuk panduan visual */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, corridorMidZ]} receiveShadow>
        <planeGeometry args={[2.2, corridorLen - 1.2]} />
        <meshStandardMaterial color="#3c332b" roughness={0.78} metalness={0.08} transparent opacity={0.32} />
      </mesh>

      {/* ================================================================= */}
      {/* 2. DINDING SAMPING LORONG + SKIRTING BOARD KAYU + TRACK RAIL      */}
      {/* ================================================================= */}
      {/* Dinding Kiri */}
      <mesh
        position={[-CORRIDOR_HALF_WIDTH - WALL_THICKNESS * 0.5, WALL_HEIGHT * 0.5, corridorMidZ]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, corridorLen]} />
        <meshStandardMaterial
          {...wallTex}
          normalScale={new THREE.Vector2(0.75, 0.75)}
          aoMapIntensity={0.72}
          color="#f5ede3"
          roughness={0.86}
          metalness={0.02}
        />
      </mesh>
      {/* Dinding Kanan */}
      <mesh
        position={[CORRIDOR_HALF_WIDTH + WALL_THICKNESS * 0.5, WALL_HEIGHT * 0.5, corridorMidZ]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, corridorLen]} />
        <meshStandardMaterial
          {...wallTex}
          normalScale={new THREE.Vector2(0.75, 0.75)}
          aoMapIntensity={0.72}
          color="#f5ede3"
          roughness={0.86}
          metalness={0.02}
        />
      </mesh>

      {/* Dinding Belakang Foyer */}
      <mesh
        position={[0, WALL_HEIGHT * 0.5, layout.foyerZStart + WALL_THICKNESS * 0.5]}
        receiveShadow
      >
        <boxGeometry args={[CORRIDOR_HALF_WIDTH * 2 + WALL_THICKNESS * 2, WALL_HEIGHT, WALL_THICKNESS]} />
        <meshStandardMaterial
          {...wallTex}
          normalScale={new THREE.Vector2(0.7, 0.7)}
          color="#eee3d5"
          roughness={0.88}
        />
      </mesh>

      {/* Plint / Skirting Kayu Kenari, Chair-Rail Dado & Track Rail Kiri & Kanan */}
      {[-1, 1].map((dir) => (
        <group key={`trim-${dir}`}>
          {/* Skirting Board Kayu Bawah */}
          <mesh position={[dir * (CORRIDOR_HALF_WIDTH - 0.015), 0.075, corridorMidZ]} receiveShadow>
            <boxGeometry args={[0.035, 0.15, corridorLen]} />
            <meshStandardMaterial {...woodTex} color="#4d3726" roughness={0.48} />
          </mesh>
          {/* List Molding Batu Dado / Chair-Rail (y = 0.78m) */}
          <mesh position={[dir * (CORRIDOR_HALF_WIDTH - 0.018), 0.78, corridorMidZ]} castShadow receiveShadow>
            <boxGeometry args={[0.042, 0.055, corridorLen]} />
            <meshStandardMaterial {...limestoneTex} color="#e5d9c6" roughness={0.76} />
          </mesh>
          {/* List Molding Tipis Atas Bawah Panel (y = 0.22m) */}
          <mesh position={[dir * (CORRIDOR_HALF_WIDTH - 0.012), 0.22, corridorMidZ]} receiveShadow>
            <boxGeometry args={[0.024, 0.025, corridorLen]} />
            <meshStandardMaterial {...limestoneTex} color="#e5d9c6" roughness={0.78} />
          </mesh>
          {/* Crown Molding Atas Bertingkat */}
          <mesh position={[dir * (CORRIDOR_HALF_WIDTH - 0.035), WALL_HEIGHT - 0.06, corridorMidZ]}>
            <boxGeometry args={[0.09, 0.12, corridorLen]} />
            <meshStandardMaterial color="#e8ded0" roughness={0.74} />
          </mesh>
          <mesh position={[dir * (CORRIDOR_HALF_WIDTH - 0.018), WALL_HEIGHT - 0.15, corridorMidZ]}>
            <boxGeometry args={[0.04, 0.05, corridorLen]} />
            <meshStandardMaterial color="#dfd4c4" roughness={0.78} />
          </mesh>
          {/* Track Rail Aluminium Hitam untuk Lampu Galeri */}
          <mesh position={[dir * (CORRIDOR_HALF_WIDTH - 0.85), WALL_HEIGHT - 0.14, corridorMidZ]}>
            <boxGeometry args={[0.055, 0.045, corridorLen]} />
            <meshStandardMaterial color="#1f1d1b" roughness={0.35} metalness={0.85} />
          </mesh>
        </group>
      ))}

      {/* ================================================================= */}
      {/* 3. ATAP SOFFIT + SKYLIGHT KACA & KISI-KISI KAYU GOLDEN HOUR       */}
      {/* ================================================================= */}
      {/* Overhang plafon kiri & kanan */}
      {[-1, 1].map((dir) => (
        <mesh
          key={`soffit-${dir}`}
          position={[dir * 3.5, WALL_HEIGHT + 0.08, corridorMidZ]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1.7, 0.18, corridorLen]} />
          <meshStandardMaterial color="#ece3d6" roughness={0.84} />
        </mesh>
      ))}
      {/* Dinding penutup leher skylight kiri & kanan */}
      {[-1, 1].map((dir) => (
        <mesh
          key={`curb-${dir}`}
          position={[dir * 2.7, WALL_HEIGHT + 0.42, corridorMidZ]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.14, 0.56, corridorLen]} />
          <meshStandardMaterial color="#dfd4c4" roughness={0.8} />
        </mesh>
      ))}

      {/* Kaca Skylight Transparan di atas lorong */}
      <mesh position={[0, WALL_HEIGHT + 0.65, corridorMidZ]}>
        <boxGeometry args={[5.4, 0.03, corridorLen]} />
        <meshStandardMaterial
          color="#fff4e4"
          transparent
          opacity={0.16}
          roughness={0.12}
          metalness={0.12}
          envMapIntensity={0.9}
          depthWrite={false}
        />
      </mesh>

      {/* Balok kisi kayu walnut skylight (menjatuhkan bayangan miring ke lantai!) */}
      {louverZPositions.map((zPos) => (
        <mesh key={`louver-${zPos}`} position={[0, WALL_HEIGHT + 0.46, zPos]} castShadow receiveShadow>
          <boxGeometry args={[5.35, 0.24, 0.075]} />
          <meshStandardMaterial {...woodTex} color="#543b29" roughness={0.55} />
        </mesh>
      ))}

      {/* Tutup penutup atas dinding belakang Foyer agar tidak bocor cahaya di atas */}
      <mesh position={[0, WALL_HEIGHT + 0.35, layout.foyerZStart + 0.05]}>
        <boxGeometry args={[5.6, 0.72, 0.2]} />
        <meshStandardMaterial color="#e8ded0" roughness={0.85} />
      </mesh>

      {/* ================================================================= */}
      {/* 4. FOYER SAMBUTAN (WELCOME PODIUM + TANAMAN ASLI)                 */}
      {/* ================================================================= */}
      <group position={[0, 0, -0.6]}>
        {/* Alas podium travertine */}
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.96, 0.52]} />
          <meshStandardMaterial {...limestoneTex} color="#e8dccb" roughness={0.82} />
        </mesh>
        {/* Dudukan dasar gelap */}
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[0.98, 0.06, 0.58]} />
          <meshStandardMaterial color="#25201c" roughness={0.55} metalness={0.3} />
        </mesh>
        {/* Papan pembaca miring menghadap pengamat */}
        <group position={[0, 1.0, 0.04]} rotation={[-0.36, 0, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.88, 0.52, 0.04]} />
            <meshStandardMaterial color="#b79153" roughness={0.32} metalness={0.85} />
          </mesh>
          <mesh position={[0, 0, 0.012]}>
            <boxGeometry args={[0.84, 0.48, 0.025]} />
            <meshStandardMaterial color="#181512" roughness={0.58} metalness={0.15} />
          </mesh>
          <Text
            position={[0, 0.175, 0.027]}
            font="/fonts/serif-display.ttf"
            fontSize={0.044}
            color="#e6c387"
            anchorX="center"
            anchorY="top"
          >
            {settings.exhibition_title}
          </Text>
          <Text
            position={[0, 0.115, 0.027]}
            font="/fonts/sans-body.ttf"
            fontSize={0.02}
            maxWidth={0.76}
            color="#b9ac9a"
            anchorX="center"
            anchorY="top"
          >
            {`Dapa & ${settings.recipient_name} • ${settings.exhibition_subtitle}`}
          </Text>
          <Text
            position={[0, 0.03, 0.027]}
            font="/fonts/sans-body.ttf"
            fontSize={introFontSize}
            maxWidth={0.74}
            lineHeight={1.4}
            textAlign="center"
            color="#efe7da"
            anchorX="center"
            anchorY="top"
          >
            {foyerIntro}
          </Text>
        </group>

        {/* Tanaman hias mengapit Foyer kiri & kanan */}
        <NormalizedGltfModel
          url="/models/potted_plant_01/potted_plant_01_1k.gltf"
          targetHeight={1.42}
          position={[-2.9, 0, 1.4]}
          castShadow={false}
        />
        <NormalizedGltfModel
          url="/models/potted_plant_02/potted_plant_02_1k.gltf"
          targetHeight={1.28}
          position={[2.9, 0, 1.4]}
          castShadow={false}
        />
      </group>

      {/* ================================================================= */}
      {/* 5. GERBANG LENGKUNG PEMBATAS ANTAR BAB                            */}
      {/* ================================================================= */}
      {layout.archways.map((arch, idx) => (
        <group key={arch.id} position={[0, 0, arch.zCenter]}>
          {/* Pilar Gerbang Kiri & Kanan */}
          {[-1, 1].map((dir) => (
            <group key={`arch-pier-${dir}`}>
              <mesh position={[dir * 3.45, WALL_HEIGHT * 0.5, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.55, WALL_HEIGHT, 0.85]} />
                <meshStandardMaterial {...limestoneTex} color="#e7dccb" roughness={0.82} />
              </mesh>
              {/* List kaki pilar */}
              <mesh position={[dir * 3.45, 0.075, 0]}>
                <boxGeometry args={[1.6, 0.15, 0.9]} />
                <meshStandardMaterial {...woodTex} color="#4c3726" roughness={0.5} />
              </mesh>
              {/* Tanaman sudut gerbang */}
              <NormalizedGltfModel
                url={
                  idx % 2 === 0
                    ? '/models/potted_plant_04/potted_plant_04_1k.gltf'
                    : '/models/potted_plant_02/potted_plant_02_1k.gltf'
                }
                targetHeight={0.85}
                position={[dir * 2.25, 0, 0.65]}
                castShadow={false}
              />
            </group>
          ))}

          {/* Balok Lintel Penghubung Atas Gerbang */}
          <mesh position={[0, 4.18, 0]} castShadow receiveShadow>
            <boxGeometry args={[5.5, 0.92, 0.72]} />
            <meshStandardMaterial {...limestoneTex} color="#e7dccb" roughness={0.82} />
          </mesh>
          <mesh position={[0, 3.71, 0]}>
            <boxGeometry args={[5.5, 0.05, 0.78]} />
            <meshStandardMaterial color="#b69052" roughness={0.34} metalness={0.84} />
          </mesh>

          {/* Plakat Judul Bab di Atas Gerbang Menghadap Kedatangan (+Z) */}
          <group position={[0, 4.18, 0.38]}>
            <mesh>
              <boxGeometry args={[3.9, 0.52, 0.04]} />
              <meshStandardMaterial color="#181512" roughness={0.52} metalness={0.22} />
            </mesh>
            <mesh position={[0, 0, -0.008]}>
              <boxGeometry args={[3.98, 0.58, 0.03]} />
              <meshStandardMaterial color="#b79153" roughness={0.3} metalness={0.88} />
            </mesh>
            <Text
              position={[0, 0.11, 0.028]}
              font="/fonts/serif-display.ttf"
              fontSize={0.14}
              maxWidth={3.65}
              color="#f3dfc0"
              anchorX="center"
              anchorY="middle"
            >
              {arch.isMainEntrance ? settings.exhibition_title : arch.chapter.title}
            </Text>
            <Text
              position={[0, -0.11, 0.028]}
              font="/fonts/sans-body.ttf"
              fontSize={0.062}
              maxWidth={3.65}
              color="#c8b8a2"
              anchorX="center"
              anchorY="middle"
            >
              {arch.isMainEntrance ? arch.chapter.title : arch.chapter.subtitle}
            </Text>
          </group>
        </group>
      ))}

      {/* ================================================================= */}
      {/* 6. MODULAR BAYS: PILAR DINDING, BANGKU GALERI & PLANTER TENGAH    */}
      {/* ================================================================= */}
      {layout.bays.map((bay) => (
        <group key={bay.id}>
          {/* Pilar pemisah antar bay + list panel dinding bawah */}
          {[-1, 1].map((dir) => (
            <group key={`pilaster-${bay.id}-${dir}`}>
              <mesh
                position={[dir * (CORRIDOR_HALF_WIDTH - 0.08), WALL_HEIGHT * 0.5, bay.zEnd]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[0.2, WALL_HEIGHT, 0.34]} />
                <meshStandardMaterial {...limestoneTex} color="#e7ddce" roughness={0.82} />
              </mesh>
              {/* Panel wainscot bawah antar pilar */}
              <mesh
                position={[dir * (CORRIDOR_HALF_WIDTH - 0.012), 0.5, bay.zCenter]}
                receiveShadow
              >
                <boxGeometry args={[0.022, 0.44, 3.6]} />
                <meshStandardMaterial {...wallTex} color="#ebe0d2" roughness={0.84} />
              </mesh>
            </group>
          ))}

          {/* Lampu gantung modern realistis tiap 2 bay dengan tiang gantung menempel ke atap skylight */}
          {bay.globalBayIndex % 2 === 0 && (
            <group>
              <mesh position={[0, WALL_HEIGHT + 0.495, bay.zCenter]}>
                <cylinderGeometry args={[0.012, 0.012, 0.32, 12]} />
                <meshStandardMaterial color="#1f1c19" roughness={0.35} metalness={0.85} />
              </mesh>
              <NormalizedGltfModel
                url="/models/ceiling_lamp/modern_ceiling_lamp_01_1k.gltf"
                targetHeight={0.52}
                align="top"
                position={[0, WALL_HEIGHT + 0.34, bay.zCenter]}
              />
            </group>
          )}

          {/* Pulau tengah: Planter tanaman (bangku dirender lewat layout.benches) */}
          {bay.islandProp === 'planter' && (
            <AtriumPlanterIsland
              position={[0, 0, bay.zCenter]}
              variant={bay.plantVariant}
            />
          )}
        </group>
      ))}

      {/* Semua Bangku Berdua Interaktif di Foyer & Lorong Galeri */}
      {layout.benches
        .filter((b) => !b.id.startsWith('bench-sanctuary-'))
        .map((bench) => (
          <CoupleBench key={bench.id} bench={bench} />
        ))}

      {/* ================================================================= */}
      {/* 7. LAMPU TRACK SPOTLIGHT DI PLAFON + BINGKAI FOTO & PLAKAT        */}
      {/* ================================================================= */}
      {layout.frames.map((placed, idx) => {
        const isLeft = placed.side === 'left';
        const railX = isLeft ? -CORRIDOR_HALF_WIDTH + 0.85 : CORRIDOR_HALF_WIDTH - 0.85;
        return (
          <group key={placed.memory.id}>
            {placed.side !== 'finale' && (
              <group position={[railX, WALL_HEIGHT - 0.16, placed.position[2]]}>
                {/* Tangkai ke rel hitam plafon */}
                <mesh position={[0, -0.05, 0]}>
                  <cylinderGeometry args={[0.012, 0.012, 0.1, 12]} />
                  <meshStandardMaterial color="#1f1c19" roughness={0.35} metalness={0.85} />
                </mesh>
                {/* Kepala lampu spotlight terarah turun ke bingkai dinding */}
                <group position={[0, -0.11, 0]} rotation={[0, 0, isLeft ? 0.95 : -0.95]}>
                  <mesh rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.044, 0.036, 0.16, 18]} />
                    <meshStandardMaterial color="#1f1c19" roughness={0.32} metalness={0.86} />
                  </mesh>
                  <mesh
                    position={[isLeft ? -0.078 : 0.078, 0, 0]}
                    rotation={[0, isLeft ? -Math.PI / 2 : Math.PI / 2, 0]}
                  >
                    <circleGeometry args={[0.038, 16]} />
                    <meshBasicMaterial color="#ffe7bf" />
                  </mesh>
                </group>
              </group>
            )}
            <ExhibitFrame placed={placed} index={idx} />
          </group>
        );
      })}

      {/* Partikel Debu Keemasan Halus di sepanjang koridor senja */}
      <GoldenDustMotes zMin={layout.sanctuaryZEnd + 2} zMax={layout.foyerZStart - 1} />
    </group>
  );
}
