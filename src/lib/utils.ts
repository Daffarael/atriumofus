import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Mengoptimasi URL Cloudinary agar ukuran tekstur 3D tetap tajam namun sangat ringan di GPU HP/Laptop.
 */
export function optimizeMediaUrl(url: string, width = 1600): string {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url;
  }
  const [prefix, suffix] = url.split('/upload/');
  if (suffix.startsWith('f_auto') || suffix.startsWith('q_auto')) {
    return url;
  }
  return `${prefix}/upload/f_auto,q_auto:good,w_${width},c_limit/${suffix}`;
}

/**
 * Mengukur rasio lebar/tinggi alami sebuah gambar dari File atau URL.
 */
export function detectImageAspectRatio(src: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(Number((img.naturalWidth / img.naturalHeight).toFixed(4)));
      } else {
        resolve(1.3333);
      }
    };
    img.onerror = () => resolve(1.3333);
    img.src = src;
  });
}

/**
 * Memampatkan file foto secara ringan sebelum disimpan ke localStorage/IndexedDB atau diunggah.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDim = 1800,
  quality = 0.88
): Promise<{ dataUrl: string; aspectRatio: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });

    const aspectRatio = Number((img.naturalWidth / img.naturalHeight).toFixed(4));
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const targetW = Math.round(img.naturalWidth * scale);
    const targetH = Math.round(img.naturalHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/webp', quality);
    return { dataUrl, aspectRatio };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  );
}
