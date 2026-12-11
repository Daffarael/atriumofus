import type {
  AccessPassSummary,
  AccessVerifyResult,
  Chapter,
  CoupleRole,
  ExhibitionBundle,
  GuestbookEntry,
  Memory,
  MuseumSettings,
  StorageMode,
} from '../../types/museum';

export interface UploadedMediaResult {
  url: string;
  publicId?: string | null;
  aspectRatio?: number;
}

export interface MuseumRepository {
  readonly mode: StorageMode;
  loadExhibition(): Promise<ExhibitionBundle>;
  saveSettings(settings: Partial<MuseumSettings>): Promise<MuseumSettings>;

  createChapter(input: Omit<Chapter, 'id' | 'created_at'>): Promise<Chapter>;
  updateChapter(id: string, patch: Partial<Chapter>): Promise<Chapter>;
  deleteChapter(id: string): Promise<void>;

  createMemory(input: Omit<Memory, 'id' | 'created_at'>): Promise<Memory>;
  updateMemory(id: string, patch: Partial<Memory>): Promise<Memory>;
  deleteMemory(id: string): Promise<void>;

  addGuestbookEntry(authorName: string, message: string): Promise<GuestbookEntry>;
  deleteGuestbookEntry(id: string): Promise<void>;

  uploadImage(file: File): Promise<UploadedMediaResult>;
  uploadAudio(file: File): Promise<{ url: string }>;

  // Gerbang 2 Kode Eksklusif (Dapa & Najemy)
  verifyGalleryCode(code: string): Promise<AccessVerifyResult>;
  getAccessPasses(): Promise<AccessPassSummary[]>;
  updateAccessPass(role: CoupleRole, newCode: string, displayName?: string): Promise<void>;

  // Auth untuk halaman Editor via kode tunggal atau session
  getCurrentAdminEmail(): Promise<string | null>;
  signInCuratorWithCode(code: string): Promise<{ email: string }>;
  signOutAdmin(): Promise<void>;

  // Utilitas ekspor/impor (memudahkan migrasi lokal ke online)
  exportBundle(): Promise<ExhibitionBundle>;
  importBundle(bundle: ExhibitionBundle): Promise<ExhibitionBundle>;
  resetToPlaceholder(): Promise<ExhibitionBundle>;
}
