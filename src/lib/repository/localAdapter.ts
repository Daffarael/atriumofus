import { ENV_CONFIG } from '../../config/env';
import { DEFAULT_EXHIBITION } from '../../data/defaultExhibition';
import type {
  AccessPassSummary,
  AccessVerifyResult,
  Chapter,
  CoupleRole,
  ExhibitionBundle,
  GuestbookEntry,
  Memory,
  MuseumSettings,
} from '../../types/museum';
import { compressImageFileToDataUrl, generateId } from '../utils';
import type { MuseumRepository, UploadedMediaResult } from './types';

const DB_NAME = 'the_atrium_of_us_db';
const DB_VERSION = 1;
const STORE_NAME = 'exhibition_state';
const STATE_KEY = 'bundle_v1';
const ADMIN_SESSION_KEY = 'atrium_local_admin_email';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readBundleFromIDB(): Promise<ExhibitionBundle | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as ExhibitionBundle) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function writeBundleToIDB(bundle: ExhibitionBundle): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(bundle, STATE_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export class LocalMuseumRepository implements MuseumRepository {
  readonly mode = 'local' as const;

  private async getBundle(): Promise<ExhibitionBundle> {
    const existing = await readBundleFromIDB();
    if (existing) {
      return existing;
    }
    const seed = structuredClone(DEFAULT_EXHIBITION);
    await writeBundleToIDB(seed);
    return seed;
  }

  async loadExhibition(): Promise<ExhibitionBundle> {
    return this.getBundle();
  }

  async saveSettings(patch: Partial<MuseumSettings>): Promise<MuseumSettings> {
    const bundle = await this.getBundle();
    bundle.settings = {
      ...bundle.settings,
      ...patch,
      updated_at: new Date().toISOString(),
    };
    await writeBundleToIDB(bundle);
    return bundle.settings;
  }

  async createChapter(input: Omit<Chapter, 'id' | 'created_at'>): Promise<Chapter> {
    const bundle = await this.getBundle();
    const created: Chapter = {
      ...input,
      id: generateId('ch'),
      created_at: new Date().toISOString(),
    };
    bundle.chapters.push(created);
    await writeBundleToIDB(bundle);
    return created;
  }

  async updateChapter(id: string, patch: Partial<Chapter>): Promise<Chapter> {
    const bundle = await this.getBundle();
    const idx = bundle.chapters.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Bab tidak ditemukan');
    bundle.chapters[idx] = { ...bundle.chapters[idx], ...patch };
    await writeBundleToIDB(bundle);
    return bundle.chapters[idx];
  }

  async deleteChapter(id: string): Promise<void> {
    const bundle = await this.getBundle();
    bundle.chapters = bundle.chapters.filter((c) => c.id !== id);
    bundle.memories = bundle.memories.filter((m) => m.chapter_id !== id);
    await writeBundleToIDB(bundle);
  }

  async createMemory(input: Omit<Memory, 'id' | 'created_at'>): Promise<Memory> {
    const bundle = await this.getBundle();
    const created: Memory = {
      ...input,
      id: generateId('mem'),
      created_at: new Date().toISOString(),
    };
    bundle.memories.push(created);
    await writeBundleToIDB(bundle);
    return created;
  }

  async updateMemory(id: string, patch: Partial<Memory>): Promise<Memory> {
    const bundle = await this.getBundle();
    const idx = bundle.memories.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error('Kenangan tidak ditemukan');
    bundle.memories[idx] = { ...bundle.memories[idx], ...patch };
    await writeBundleToIDB(bundle);
    return bundle.memories[idx];
  }

  async deleteMemory(id: string): Promise<void> {
    const bundle = await this.getBundle();
    bundle.memories = bundle.memories.filter((m) => m.id !== id);
    await writeBundleToIDB(bundle);
  }

  async addGuestbookEntry(authorName: string, message: string): Promise<GuestbookEntry> {
    const bundle = await this.getBundle();
    const entry: GuestbookEntry = {
      id: generateId('gb'),
      author_name: authorName.trim() || 'Najemy',
      message: message.trim(),
      created_at: new Date().toISOString(),
    };
    bundle.guestbook.unshift(entry);
    await writeBundleToIDB(bundle);
    return entry;
  }

  async deleteGuestbookEntry(id: string): Promise<void> {
    const bundle = await this.getBundle();
    bundle.guestbook = bundle.guestbook.filter((g) => g.id !== id);
    await writeBundleToIDB(bundle);
  }

  async uploadImage(file: File): Promise<UploadedMediaResult> {
    const { dataUrl, aspectRatio } = await compressImageFileToDataUrl(file, 1600, 0.88);
    return {
      url: dataUrl,
      publicId: null,
      aspectRatio,
    };
  }

  async uploadAudio(file: File): Promise<{ url: string }> {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    return { url: dataUrl };
  }

  async verifyGalleryCode(code: string): Promise<AccessVerifyResult> {
    const clean = code.trim();
    if (!clean) return { valid: false, role: null, displayName: null };
    const bundle = await this.getBundle();
    const dapaCode = (bundle.settings.dapa_access_code || ENV_CONFIG.defaultDapaCode).trim();
    const najemyCode = (bundle.settings.najemy_access_code || ENV_CONFIG.defaultNajemyCode).trim();

    if (clean.toLowerCase() === dapaCode.toLowerCase()) {
      return { valid: true, role: 'dapa', displayName: 'Dapa' };
    }
    if (clean.toLowerCase() === najemyCode.toLowerCase()) {
      return { valid: true, role: 'najemy', displayName: 'Najemy' };
    }
    return { valid: false, role: null, displayName: null };
  }

  async getAccessPasses(): Promise<AccessPassSummary[]> {
    const bundle = await this.getBundle();
    return [
      {
        role: 'dapa',
        display_name: 'Dapa',
        access_code: bundle.settings.dapa_access_code || ENV_CONFIG.defaultDapaCode,
      },
      {
        role: 'najemy',
        display_name: 'Najemy',
        access_code: bundle.settings.najemy_access_code || ENV_CONFIG.defaultNajemyCode,
      },
    ];
  }

  async updateAccessPass(role: CoupleRole, newCode: string): Promise<void> {
    const clean = newCode.trim();
    if (!clean) throw new Error('Kode masuk tidak boleh kosong');
    const passes = await this.getAccessPasses();
    const other = passes.find((p) => p.role !== role);
    if (other && other.access_code.trim().toLowerCase() === clean.toLowerCase()) {
      throw new Error('Kode masuk Dapa dan Najemy harus berbeda agar peran tidak tertukar');
    }
    if (role === 'dapa') {
      await this.saveSettings({ dapa_access_code: clean });
    } else {
      await this.saveSettings({ najemy_access_code: clean });
    }
  }

  async getCurrentAdminEmail(): Promise<string | null> {
    return localStorage.getItem(ADMIN_SESSION_KEY);
  }

  async signInAdmin(usernameOrEmail: string, password: string): Promise<{ email: string }> {
    const clean = usernameOrEmail.trim().toLowerCase();
    const allowedEmail = ENV_CONFIG.localAdminEmail.trim().toLowerCase();
    const allowedUser = allowedEmail.split('@')[0];
    if (!clean || (clean !== allowedUser && clean !== allowedEmail)) {
      throw new Error(`Gunakan username pengelola: ${allowedUser}`);
    }
    if (password !== 'Najemy3015_') {
      throw new Error('Password salah.');
    }
    localStorage.setItem(ADMIN_SESSION_KEY, allowedUser);
    return { email: allowedUser };
  }

  async signOutAdmin(): Promise<void> {
    localStorage.removeItem(ADMIN_SESSION_KEY);
  }

  async exportBundle(): Promise<ExhibitionBundle> {
    return this.getBundle();
  }

  async importBundle(bundle: ExhibitionBundle): Promise<ExhibitionBundle> {
    await writeBundleToIDB(bundle);
    return bundle;
  }

  async resetToPlaceholder(): Promise<ExhibitionBundle> {
    const seed = structuredClone(DEFAULT_EXHIBITION);
    await writeBundleToIDB(seed);
    return seed;
  }
}
