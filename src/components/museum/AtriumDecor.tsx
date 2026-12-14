import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useTiledPbrSet } from '../../config/pbrMaterials';
import { useMuseumStore } from '../../hooks/useMuseumStore';
import type { PlacedBench } from '../../types/museum';

interface NormalizedGltfProps {
  url: string;
  targetHeight: number;
  position?: [number, number, number];
  rotationY?: number;
  align?: 'bottom' | 'top';
  onlyNodeSuffix?: string;
  castShadow?: boolean;
}

/**
 * Memuat model .gltf CC0 (tanaman/furnitur asli), membersihkan sub-node yang tidak diinginkan
 * (seperti bidang tanah *_ground atau varian berulang), menormalkan tinggi skala metrik,
 * dan meletakkan alas model tepat rata pada y = 0 agar tidak pernah melayang.
 */
export function NormalizedGltfModel({
  url,
  targetHeight,
  position = [0, 0, 0],
  rotationY = 0,
  align = 'bottom',
  onlyNodeSuffix,
  castShadow = true,
}: NormalizedGltfProps) {
  const gltf = useGLTF(url);

  const normalized = useMemo(() => {
    const clone = gltf.scene.clone(true);

    // 1. Hapus node pembantu (*_ground) atau varian lain jika diminta
    const toRemove: THREE.Object3D[] = [];
    clone.traverse((child) => {
      if (child === clone) return;
      const nm = child.name.toLowerCase();
      if (nm.endsWith('_ground') || nm.includes('ground')) {
        toRemove.push(child);
        return;
      }
      if (onlyNodeSuffix && child instanceof THREE.Mesh) {
        if (!nm.endsWith(onlyNodeSuffix.toLowerCase())) {
          toRemove.push(child);
        }
      }
    });
    for (const r of toRemove) {
      r.parent?.remove(r);
    }

    // 2. Pastikan bayangan & kualitas material PBR tetap tajam (opsional castShadow untuk efisiensi daun)
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = castShadow;
        child.receiveShadow = true;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          if (mat && 'envMapIntensity' in mat) {
            (mat as THREE.MeshStandardMaterial).envMapIntensity = 0.85;
          }
        }
      }
    });

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const safeH = Math.max(0.05, size.y);
    const scale = targetHeight / safeH;

    // Bungkus dalam wrapper agar posisi alas tepat di y = 0
    const wrapper = new THREE.Group();
    clone.scale.setScalar(scale);
    clone.position.set(
      -center.x * scale,
      align === 'bottom' ? -box.min.y * scale : -box.max.y * scale,
      -center.z * scale
    );
    wrapper.add(clone);
    return wrapper;
  }, [gltf.scene, targetHeight, align, onlyNodeSuffix, castShadow]);

  return (
    <primitive
      object={normalized}
      position={position}
      rotation={[0, rotationY, 0]}
    />
  );
}

/**
 * Pulau Planter Tanaman Hias Realistis di Tengah Atrium.
 */
export function AtriumPlanterIsland({
  position,
  variant = 'pachira',
}: {
  position: [number, number, number];
  variant: 'potted_01' | 'potted_02' | 'pachira';
}) {
  const stoneTex = useTiledPbrSet(
    {
      map: '/textures/limestone/color.jpg',
      normalMap: '/textures/limestone/normal.jpg',
      roughnessMap: '/textures/limestone/roughness.jpg',
      aoMap: '/textures/limestone/ao.jpg',
    },
    [1.5, 0.6]
  );

  const woodTex = useTiledPbrSet(
    {
      map: '/textures/wood/color.jpg',
      normalMap: '/textures/wood/normal.jpg',
      roughnessMap: '/textures/wood/roughness.jpg',
      aoMap: '/textures/wood/ao.jpg',
    },
    [2, 1]
  );

  return (
    <group position={position}>
      {/* Badan planter batu travertine */}
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.38, 0.48, 1.38]} />
        <meshStandardMaterial
          {...stoneTex}
          color="#e5dac8"
          roughness={0.85}
          metalness={0.04}
        />
      </mesh>
      {/* Plinth dasar gelap anti-kotor */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[1.42, 0.06, 1.42]} />
        <meshStandardMaterial color="#2a241f" roughness={0.6} metalness={0.25} />
      </mesh>
      {/* Bibiran atas kayu walnut */}
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.44, 0.04, 1.44]} />
        <meshStandardMaterial
          {...woodTex}
          color="#6b4e38"
          roughness={0.55}
          metalness={0.05}
        />
      </mesh>
      {/* Tanah / kerikil gelap di dalam planter */}
      <mesh position={[0, 0.502, 0]} receiveShadow>
        <boxGeometry args={[1.18, 0.025, 1.18]} />
        <meshStandardMaterial color="#271e16" roughness={0.96} />
      </mesh>

      {/* Model tanaman asli CC0 */}
      {variant === 'pachira' && (
        <NormalizedGltfModel
          url="/models/pachira_aquatica_01/pachira_aquatica_01_1k.gltf"
          targetHeight={1.85}
          position={[0, 0.5, 0]}
          onlyNodeSuffix="_b"
          castShadow={false}
        />
      )}
      {variant === 'potted_01' && (
        <NormalizedGltfModel
          url="/models/potted_plant_01/potted_plant_01_1k.gltf"
          targetHeight={1.25}
          position={[0, 0.51, 0]}
          castShadow={false}
        />
      )}
      {variant === 'potted_02' && (
        <NormalizedGltfModel
          url="/models/potted_plant_02/potted_plant_02_1k.gltf"
          targetHeight={1.15}
          position={[0, 0.51, 0]}
          castShadow={false}
        />
      )}
    </group>
  );
}

/**
 * Bangku Berdua Interaktif (Couple Loveseat):
 * Kayu kenari (walnut) dengan bantalan linen krem hangat, kaki beraksen kuningan,
 * dan sandaran opsional. Klik bangku (atau tekan E di dekatnya) untuk duduk berdua & bersandar.
 */
export function CoupleBench({ bench }: { bench: PlacedBench }) {
  const [hovered, setHovered] = useState(false);
  const sitOnBench = useMuseumStore((s) => s.sitOnBench);
  const sittingBenchId = useMuseumStore((s) => s.sittingBenchId);
  const isOccupied = sittingBenchId === bench.id;

  const woodTex = useTiledPbrSet(
    {
      map: '/textures/wood/color.jpg',
      normalMap: '/textures/wood/normal.jpg',
      roughnessMap: '/textures/wood/roughness.jpg',
      aoMap: '/textures/wood/ao.jpg',
    },
    [2, 1]
  );

  const cushionColor = hovered && !isOccupied ? '#faf3e6' : '#f3eadb';

  return (
    <group
      position={bench.position}
      rotation={[0, bench.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        sitOnBench(bench.id);
      }}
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
      {/* 4 Kaki Kayu Walnut + Sepatu Kuningan */}
      {[-0.63, 0.63].map((lx) =>
        [-0.21, 0.21].map((lz) => (
          <group key={`leg-${lx}-${lz}`} position={[lx, 0, lz]}>
            <mesh position={[0, 0.19, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.065, 0.32, 0.065]} />
              <meshStandardMaterial {...woodTex} color="#543b29" roughness={0.48} />
            </mesh>
            <mesh position={[0, 0.02, 0]}>
              <boxGeometry args={[0.068, 0.04, 0.068]} />
              <meshStandardMaterial color="#b89254" roughness={0.32} metalness={0.82} />
            </mesh>
          </group>
        ))
      )}

      {/* Rangka Kayu Dudukan Bawah */}
      <mesh position={[0, 0.345, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.065, 0.56]} />
        <meshStandardMaterial {...woodTex} color="#5c412e" roughness={0.48} />
      </mesh>
      {/* List Kuningan Tipis di Rangka */}
      <mesh position={[0, 0.312, 0]}>
        <boxGeometry args={[1.505, 0.012, 0.565]} />
        <meshStandardMaterial color="#b89254" roughness={0.32} metalness={0.85} />
      </mesh>

      {/* Bantalan Dudukan Berdua Linen Krem Empuk (Permukaan Atas y = 0.465m) */}
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.52, 0.095, 0.58]} />
        <meshStandardMaterial
          color={cushionColor}
          roughness={0.82}
          metalness={0.02}
          emissive="#ffdfa8"
          emissiveIntensity={hovered && !isOccupied ? 0.06 : 0}
        />
      </mesh>
      {/* Garis Jahitan Tengah Bantalan Dua Dudukan */}
      <mesh position={[0, 0.469, 0]}>
        <boxGeometry args={[0.008, 0.004, 0.54]} />
        <meshStandardMaterial color="#dccdb8" roughness={0.9} />
      </mesh>

      {/* Sandaran Punggung Hangat (Khusus Bangku Loveseat Sanctuary) */}
      {bench.hasBackrest && (
        <group position={[0, 0.42, 0.25]} rotation={[0.14, 0, 0]}>
          {[-0.54, 0.54].map((bx) => (
            <mesh key={`post-${bx}`} position={[bx, 0.17, 0.02]} castShadow>
              <boxGeometry args={[0.055, 0.36, 0.045]} />
              <meshStandardMaterial {...woodTex} color="#543b29" roughness={0.48} />
            </mesh>
          ))}
          {/* Papan Belakang Kayu Sandaran */}
          <mesh position={[0, 0.29, 0.032]} castShadow receiveShadow>
            <boxGeometry args={[1.46, 0.24, 0.03]} />
            <meshStandardMaterial {...woodTex} color="#5c412e" roughness={0.5} />
          </mesh>
          {/* Bantalan Sandaran Empuk */}
          <mesh position={[0, 0.29, -0.005]} castShadow receiveShadow>
            <boxGeometry args={[1.42, 0.22, 0.055]} />
            <meshStandardMaterial color={cushionColor} roughness={0.84} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * Partikel debu keemasan sangat halus yang melayang di dalam sinar matahari skylight.
 */
export function GoldenDustMotes({ zMin, zMax }: { zMin: number; zMax: number }) {
  const count = 130;
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    const span = Math.max(8, zMax - zMin);
    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random distribution across skylight column
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const s3 = Math.sin(i * 39.425) * 43758.5453;
      const rx = s1 - Math.floor(s1);
      const ry = s2 - Math.floor(s2);
      const rz = s3 - Math.floor(s3);
      arr[i * 3] = (rx - 0.5) * 6.2;
      arr[i * 3 + 1] = 0.6 + ry * 3.8;
      arr[i * 3 + 2] = zMin + rz * span;
    }
    return arr;
  }, [zMin, zMax]);

  const dustSprite = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 232, 185, 1)');
    grad.addColorStop(0.35, 'rgba(255, 224, 170, 0.55)');
    grad.addColorStop(1, 'rgba(255, 210, 150, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  const pointsRef = useRef<THREE.Object3D | null>(null);

  useFrame(({ clock }) => {
    if (!pointsRef.current) return;
    const t = clock.getElapsedTime();
    pointsRef.current.position.y = Math.sin(t * 0.25) * 0.08;
    pointsRef.current.position.x = Math.cos(t * 0.18) * 0.05;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        map={dustSprite}
        size={0.032}
        color="#ffe2ad"
        transparent
        opacity={0.28}
        alphaTest={0.01}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

// Preload semua model CC0 agar tidak tersendat saat berjalan
useGLTF.preload('/models/potted_plant_01/potted_plant_01_1k.gltf');
useGLTF.preload('/models/potted_plant_02/potted_plant_02_1k.gltf');
useGLTF.preload('/models/potted_plant_04/potted_plant_04_1k.gltf');
useGLTF.preload('/models/pachira_aquatica_01/pachira_aquatica_01_1k.gltf');
useGLTF.preload('/models/ottoman_01/Ottoman_01_1k.gltf');
useGLTF.preload('/models/ceiling_lamp/modern_ceiling_lamp_01_1k.gltf');
