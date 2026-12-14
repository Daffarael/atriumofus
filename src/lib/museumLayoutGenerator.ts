import type {
  ArchwayPlacement,
  Chapter,
  CorridorBay,
  Memory,
  MuseumLayout,
  PlacedBench,
  PlacedFrame,
  WallCollider,
} from '../types/museum';

export const CORRIDOR_HALF_WIDTH = 4.2; // Lebar lorong 8.4m
export const WALL_THICKNESS = 0.35;
export const WALL_HEIGHT = 4.6;
export const BAY_LENGTH = 4.6; // Setiap segmen panjang 4.6m (sangat lega antar bingkai)
export const FRAME_CENTER_Y = 1.68;
export const ARCHWAY_GAP = 1.6;
export const SANCTUARY_HALF_WIDTH = 6.2; // Ruang akhir lebar 12.4m
export const SANCTUARY_LENGTH = 12.4;

/**
 * Menghitung ukuran bingkai 3D berdasarkan aspect ratio foto asli
 * agar foto portrait, landscape, atau square tampil proporsional tanpa distorsi.
 */
function computeFrameDimensions(aspectRatio: number): { width: number; height: number } {
  const safeRatio = Math.max(0.55, Math.min(2.1, aspectRatio || 1.3333));
  const maxWidth = 1.95;
  const maxHeight = 1.55;

  let width = 1.55 * Math.sqrt(safeRatio);
  let height = width / safeRatio;

  if (width > maxWidth) {
    width = maxWidth;
    height = width / safeRatio;
  }
  if (height > maxHeight) {
    height = maxHeight;
    width = height * safeRatio;
  }
  return {
    width: Number(width.toFixed(3)),
    height: Number(height.toFixed(3)),
  };
}

/**
 * Membangun seluruh tata letak museum secara dinamis dari daftar Bab & Kenangan.
 * Koridor otomatis memanjang/memendek serta memperbarui collider dinding & posisi Ruang Akhir.
 */
export function generateMuseumLayout(
  chaptersInput: Chapter[],
  memoriesInput: Memory[]
): MuseumLayout {
  const chapters = [...chaptersInput].sort((a, b) => a.sort_order - b.sort_order);
  const memoriesByChapter = new Map<string, Memory[]>();

  for (const ch of chapters) {
    memoriesByChapter.set(ch.id, []);
  }

  const sortedMemories = [...memoriesInput].sort((a, b) => a.sort_order - b.sort_order);
  for (const mem of sortedMemories) {
    const bucket = memoriesByChapter.get(mem.chapter_id);
    if (bucket) {
      bucket.push(mem);
    } else if (chapters.length > 0) {
      memoriesByChapter.get(chapters[0].id)!.push(mem);
    }
  }

  const foyerZStart = 4.2;
  const foyerZEnd = -4.2;

  const bays: CorridorBay[] = [];
  const archways: ArchwayPlacement[] = [];
  const frames: PlacedFrame[] = [];
  const benches: PlacedBench[] = [];
  const colliders: WallCollider[] = [];

  // Dinding belakang Foyer (Z = +4.2) pas di permukaan dinding tanpa pembatas udara
  colliders.push({
    minX: -CORRIDOR_HALF_WIDTH - WALL_THICKNESS,
    maxX: CORRIDOR_HALF_WIDTH + WALL_THICKNESS,
    minZ: foyerZStart,
    maxZ: foyerZStart + WALL_THICKNESS,
  });

  // Dinding kiri & kanan Foyer
  colliders.push(
    {
      minX: -CORRIDOR_HALF_WIDTH - WALL_THICKNESS,
      maxX: -CORRIDOR_HALF_WIDTH,
      minZ: foyerZEnd,
      maxZ: foyerZStart,
    },
    {
      minX: CORRIDOR_HALF_WIDTH,
      maxX: CORRIDOR_HALF_WIDTH + WALL_THICKNESS,
      minZ: foyerZEnd,
      maxZ: foyerZStart,
    }
  );

  // Bangku Berdua pembuka di Foyer kanan (langsung terlihat saat masuk museum)
  benches.push({
    id: 'bench-foyer-right',
    position: [2.35, 0, 0.15],
    rotationY: Math.PI / 2,
    hasBackrest: true,
  });
  colliders.push({
    minX: 2.04,
    maxX: 2.66,
    minZ: -0.62,
    maxZ: 0.92,
    blocksCamera: false,
  });

  // Collider podium sambutan di Foyer tengah (0, 0, -0.6) pas ukuran alas 0.98m x 0.58m
  colliders.push({
    minX: -0.49,
    maxX: 0.49,
    minZ: -0.89,
    maxZ: -0.31,
    blocksCamera: false,
  });

  let cursorZ = foyerZEnd;
  let globalIndex = 1;
  let globalBayIndex = 0;

  const activeChapters =
    chapters.length > 0
      ? chapters
      : [
          {
            id: 'fallback-ch',
            title: 'Bab I: Galeri Kita',
            subtitle: 'Ruang pameran kenangan',
            sort_order: 1,
          },
        ];

  activeChapters.forEach((chapter, chIdx) => {
    const chMemories = memoriesByChapter.get(chapter.id) || [];

    // Tambahkan gerbang lengkung pemisah antar bab
    const archZ = cursorZ - ARCHWAY_GAP * 0.5;
    archways.push({
      id: `arch-${chapter.id}`,
      chapter,
      chapterNumber: chIdx + 1,
      zCenter: archZ,
      isMainEntrance: chIdx === 0,
    });

    // Collider pilar kiri & kanan gerbang lengkung pas ukuran fisik pilar (1.6m x 0.85m)
    colliders.push(
      {
        minX: -CORRIDOR_HALF_WIDTH - WALL_THICKNESS,
        maxX: -2.66,
        minZ: archZ - 0.43,
        maxZ: archZ + 0.43,
      },
      {
        minX: 2.66,
        maxX: CORRIDOR_HALF_WIDTH + WALL_THICKNESS,
        minZ: archZ - 0.43,
        maxZ: archZ + 0.43,
      },
      {
        minX: -CORRIDOR_HALF_WIDTH - WALL_THICKNESS,
        maxX: -CORRIDOR_HALF_WIDTH,
        minZ: cursorZ - ARCHWAY_GAP,
        maxZ: cursorZ,
      },
      {
        minX: CORRIDOR_HALF_WIDTH,
        maxX: CORRIDOR_HALF_WIDTH + WALL_THICKNESS,
        minZ: cursorZ - ARCHWAY_GAP,
        maxZ: cursorZ,
      }
    );

    cursorZ -= ARCHWAY_GAP;

    // Minimal 1 bay per bab agar ruang bab tetap tampak meski belum ada foto
    const bayCount = Math.max(1, Math.ceil(chMemories.length / 2));
    const plantCycle: Array<'potted_01' | 'potted_02' | 'pachira'> = [
      'pachira',
      'potted_01',
      'potted_02',
    ];

    for (let b = 0; b < bayCount; b++) {
      const zStart = cursorZ;
      const zEnd = cursorZ - BAY_LENGTH;
      const zCenter = (zStart + zEnd) * 0.5;

      // Selang-seling dekorasi pulau tengah dimulai dari Bangku Berdua agar selalu tersedia sejak ruang pertama
      let islandProp: 'none' | 'bench' | 'planter' = 'none';
      if (b % 2 === 0) {
        islandProp = globalBayIndex % 2 === 0 ? 'bench' : 'planter';
      }

      const bay: CorridorBay = {
        id: `bay-${chapter.id}-${b}`,
        chapterId: chapter.id,
        zStart,
        zEnd,
        zCenter,
        bayIndexInChapter: b,
        globalBayIndex,
        islandProp,
        plantVariant: plantCycle[globalBayIndex % plantCycle.length],
      };
      bays.push(bay);

      // Wall colliders bay ini
      colliders.push(
        {
          minX: -CORRIDOR_HALF_WIDTH - WALL_THICKNESS,
          maxX: -CORRIDOR_HALF_WIDTH,
          minZ: zEnd,
          maxZ: zStart,
        },
        {
          minX: CORRIDOR_HALF_WIDTH,
          maxX: CORRIDOR_HALF_WIDTH + WALL_THICKNESS,
          minZ: zEnd,
          maxZ: zStart,
        }
      );

      // Tempatkan maks. 2 bingkai di bay ini (kiri & kanan)
      const leftMem = chMemories[b * 2];
      const rightMem = chMemories[b * 2 + 1];

      // Island prop collider pas dengan ukuran objek 3D aslinya
      if (islandProp === 'bench') {
        const benchId = `bench-bay-${globalBayIndex}`;
        benches.push({
          id: benchId,
          position: [0, 0, zCenter],
          rotationY: leftMem || !rightMem ? Math.PI / 2 : -Math.PI / 2,
          hasBackrest: false,
        });
        colliders.push({
          minX: -0.3,
          maxX: 0.3,
          minZ: zCenter - 0.77,
          maxZ: zCenter + 0.77,
          blocksCamera: false,
        });
      } else if (islandProp === 'planter') {
        colliders.push({
          minX: -0.71,
          maxX: 0.71,
          minZ: zCenter - 0.71,
          maxZ: zCenter + 0.71,
          blocksCamera: false,
        });
      }

      const pair: Array<{ mem: Memory | undefined; side: 'left' | 'right' }> = [
        { mem: leftMem, side: 'left' },
        { mem: rightMem, side: 'right' },
      ];

      for (const item of pair) {
        if (!item.mem) continue;
        const { width, height } = computeFrameDimensions(item.mem.aspect_ratio);
        const isLeft = item.side === 'left';
        const wallX = isLeft ? -CORRIDOR_HALF_WIDTH : CORRIDOR_HALF_WIDTH;
        const rotY = isLeft ? Math.PI / 2 : -Math.PI / 2;

        // Plakat berada di sebelah kanan bingkai dilihat dari arah hadap pengamat
        const plaqueOffsetAlongWall = width * 0.5 + 0.42;
        const plaqueZ = isLeft ? zCenter + plaqueOffsetAlongWall : zCenter - plaqueOffsetAlongWall;

        const focusDistance = Math.max(2.15, Math.min(2.75, width * 1.15 + 0.65));
        const focusX = isLeft ? wallX + focusDistance : wallX - focusDistance;

        frames.push({
          memory: item.mem,
          chapter,
          globalIndex,
          position: [wallX, FRAME_CENTER_Y, zCenter],
          rotationY: rotY,
          side: item.side,
          frameWidth: width,
          frameHeight: height,
          plaquePosition: [wallX + (isLeft ? 0.015 : -0.015), FRAME_CENTER_Y - 0.16, plaqueZ],
          spotlightPos: [
            isLeft ? -CORRIDOR_HALF_WIDTH + 0.85 : CORRIDOR_HALF_WIDTH - 0.85,
            WALL_HEIGHT - 0.28,
            zCenter,
          ],
          focusCameraPos: [focusX, 1.65, zCenter],
          focusLookAt: [wallX, FRAME_CENTER_Y, zCenter],
        });
        globalIndex++;
      }

      cursorZ = zEnd;
      globalBayIndex++;
    }
  });

  // Gerbang menuju The Golden Sanctuary (Ruang Akhir)
  const sanctuaryEntryZ = cursorZ - ARCHWAY_GAP * 0.5;
  const finaleDummyChapter: Chapter = {
    id: 'golden-sanctuary',
    title: 'The Golden Sanctuary',
    subtitle: 'Ruang Surat & Janji ke Depan',
    sort_order: 999,
  };
  archways.push({
    id: 'arch-sanctuary',
    chapter: finaleDummyChapter,
    chapterNumber: activeChapters.length + 1,
    zCenter: sanctuaryEntryZ,
  });

  colliders.push(
    {
      minX: -CORRIDOR_HALF_WIDTH - WALL_THICKNESS,
      maxX: -2.66,
      minZ: sanctuaryEntryZ - 0.43,
      maxZ: sanctuaryEntryZ + 0.43,
    },
    {
      minX: 2.66,
      maxX: CORRIDOR_HALF_WIDTH + WALL_THICKNESS,
      minZ: sanctuaryEntryZ - 0.43,
      maxZ: sanctuaryEntryZ + 0.43,
    },
    {
      minX: -CORRIDOR_HALF_WIDTH - WALL_THICKNESS,
      maxX: -CORRIDOR_HALF_WIDTH,
      minZ: cursorZ - ARCHWAY_GAP,
      maxZ: cursorZ,
    },
    {
      minX: CORRIDOR_HALF_WIDTH,
      maxX: CORRIDOR_HALF_WIDTH + WALL_THICKNESS,
      minZ: cursorZ - ARCHWAY_GAP,
      maxZ: cursorZ,
    }
  );

  const corridorEndZ = cursorZ - ARCHWAY_GAP;
  const sanctuaryCenterZ = corridorEndZ - SANCTUARY_LENGTH * 0.5;
  const sanctuaryZEnd = corridorEndZ - SANCTUARY_LENGTH;

  // Perimeter colliders Ruang Akhir (Sanctuary 12.4m x 12.4m)
  colliders.push(
    // Dinding kiri & kanan Sanctuary
    {
      minX: -SANCTUARY_HALF_WIDTH - WALL_THICKNESS,
      maxX: -SANCTUARY_HALF_WIDTH,
      minZ: sanctuaryZEnd,
      maxZ: corridorEndZ,
    },
    {
      minX: SANCTUARY_HALF_WIDTH,
      maxX: SANCTUARY_HALF_WIDTH + WALL_THICKNESS,
      minZ: sanctuaryZEnd,
      maxZ: corridorEndZ,
    },
    // Dinding depan kiri & kanan sambungan dari lorong ke ruang lebar Sanctuary
    {
      minX: -SANCTUARY_HALF_WIDTH - WALL_THICKNESS,
      maxX: -CORRIDOR_HALF_WIDTH,
      minZ: corridorEndZ - WALL_THICKNESS * 0.5,
      maxZ: corridorEndZ + WALL_THICKNESS * 0.5,
    },
    {
      minX: CORRIDOR_HALF_WIDTH,
      maxX: SANCTUARY_HALF_WIDTH + WALL_THICKNESS,
      minZ: corridorEndZ - WALL_THICKNESS * 0.5,
      maxZ: corridorEndZ + WALL_THICKNESS * 0.5,
    },
    // Dinding paling belakang Sanctuary
    {
      minX: -SANCTUARY_HALF_WIDTH - WALL_THICKNESS,
      maxX: SANCTUARY_HALF_WIDTH + WALL_THICKNESS,
      minZ: sanctuaryZEnd - WALL_THICKNESS,
      maxZ: sanctuaryZEnd,
    },
    // Planter pohon bundar di pusat Golden Sanctuary (collider lingkaran murni tanpa sudut kotak tak terlihat)
    {
      minX: -1.44,
      maxX: 1.44,
      minZ: sanctuaryCenterZ - 1.44,
      maxZ: sanctuaryCenterZ + 1.44,
      blocksCamera: false,
      circle: { x: 0, z: sanctuaryCenterZ, radius: 1.44 },
    },
    // Pedestal Surat Interaktif pas ukuran fisik 0.98m x 0.64m
    {
      minX: -0.49,
      maxX: 0.49,
      minZ: sanctuaryZEnd + 2.48,
      maxZ: sanctuaryZEnd + 3.12,
      blocksCamera: false,
    }
  );

  // Bangku Berdua (Couple Loveseat) di Golden Sanctuary (Kiri, Kanan menghadap pohon skylight, dan Tengah menghadap foto utama)
  const sanctuaryBenches: PlacedBench[] = [
    {
      id: 'bench-sanctuary-front',
      position: [0, 0, sanctuaryCenterZ - 2.35],
      rotationY: 0,
      hasBackrest: true,
    },
    {
      id: 'bench-sanctuary-left',
      position: [-3.05, 0, sanctuaryCenterZ],
      rotationY: -Math.PI / 2,
      hasBackrest: true,
    },
    {
      id: 'bench-sanctuary-right',
      position: [3.05, 0, sanctuaryCenterZ],
      rotationY: Math.PI / 2,
      hasBackrest: true,
    },
  ];

  for (const sb of sanctuaryBenches) {
    benches.push(sb);
    const alongX = Math.abs(Math.cos(sb.rotationY)) > 0.7;
    const halfX = alongX ? 0.77 : 0.31;
    const halfZ = alongX ? 0.31 : 0.77;
    colliders.push({
      minX: sb.position[0] - halfX,
      maxX: sb.position[0] + halfX,
      minZ: sb.position[2] - halfZ,
      maxZ: sb.position[2] + halfZ,
      blocksCamera: false,
    });
  }

  const featuredMemory =
    sortedMemories.find((m) => m.is_featured) || sortedMemories[sortedMemories.length - 1] || null;

  return {
    foyerZStart,
    foyerZEnd,
    bays,
    archways,
    frames,
    benches,
    corridorEndZ,
    sanctuaryCenterZ,
    sanctuaryZEnd,
    letterPedestalPos: [0, 0, sanctuaryZEnd + 2.8],
    featuredFinalePos: featuredMemory ? [0, 1.9, sanctuaryZEnd + 0.08] : null,
    colliders,
    spawnPosition: [0, 1.65, 2.4],
  };
}
