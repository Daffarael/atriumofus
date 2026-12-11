import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ENV_CONFIG, isCloudinaryConfigured } from '../../config/env';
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
import { detectImageAspectRatio } from '../utils';
import type { MuseumRepository, UploadedMediaResult } from './types';

export class CloudMuseumRepository implements MuseumRepository {
  readonly mode = 'cloud' as const;
  private supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(
      ENV_CONFIG.supabaseUrl!,
      ENV_CONFIG.supabaseAnonKey!
    );
  }

  getSupabaseClient(): SupabaseClient {
    return this.supabase;
  }

  async loadExhibition(): Promise<ExhibitionBundle> {
    const [settingsRes, chaptersRes, memoriesRes, guestbookRes] = await Promise.all([
      this.supabase.from('museum_settings').select('*').limit(1).maybeSingle(),
      this.supabase.from('chapters').select('*').order('sort_order', { ascending: true }),
      this.supabase.from('memories').select('*').order('sort_order', { ascending: true }),
      this.supabase.from('guestbook_entries').select('*').order('created_at', { ascending: false }),
    ]);

    if (chaptersRes.error) throw chaptersRes.error;
    if (memoriesRes.error) throw memoriesRes.error;

    return {
      settings: (settingsRes.data as MuseumSettings) || DEFAULT_EXHIBITION.settings,
      chapters: (chaptersRes.data as Chapter[]) || [],
      memories: (memoriesRes.data as Memory[]) || [],
      guestbook: (guestbookRes.data as GuestbookEntry[]) || [],
    };
  }

  async saveSettings(patch: Partial<MuseumSettings>): Promise<MuseumSettings> {
    const { data: current } = await this.supabase
      .from('museum_settings')
      .select('id')
      .limit(1)
      .maybeSingle();

    if (current?.id) {
      const { data, error } = await this.supabase
        .from('museum_settings')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', current.id)
        .select()
        .single();
      if (error) throw error;
      return data as MuseumSettings;
    }

    const { data, error } = await this.supabase
      .from('museum_settings')
      .insert({ ...DEFAULT_EXHIBITION.settings, ...patch, id: undefined })
      .select()
      .single();
    if (error) throw error;
    return data as MuseumSettings;
  }

  async createChapter(input: Omit<Chapter, 'id' | 'created_at'>): Promise<Chapter> {
    const { data, error } = await this.supabase
      .from('chapters')
      .insert(input)
      .select()
      .single();
    if (error) throw error;
    return data as Chapter;
  }

  async updateChapter(id: string, patch: Partial<Chapter>): Promise<Chapter> {
    const { data, error } = await this.supabase
      .from('chapters')
      .update(patch)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Chapter;
  }

  async deleteChapter(id: string): Promise<void> {
    const { error } = await this.supabase.from('chapters').delete().eq('id', id);
    if (error) throw error;
  }

  async createMemory(input: Omit<Memory, 'id' | 'created_at'>): Promise<Memory> {
    const { data, error } = await this.supabase
      .from('memories')
      .insert(input)
      .select()
      .single();
    if (error) throw error;
    return data as Memory;
  }

  async updateMemory(id: string, patch: Partial<Memory>): Promise<Memory> {
    const { data, error } = await this.supabase
      .from('memories')
      .update(patch)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Memory;
  }

  async deleteMemory(id: string): Promise<void> {
    const { data: row } = await this.supabase
      .from('memories')
      .select('cloudinary_public_id')
      .eq('id', id)
      .maybeSingle();

    const { error } = await this.supabase.from('memories').delete().eq('id', id);
    if (error) throw error;

    // Bersihkan file di Cloudinary via Serverless Endpoint (opsional/graceful)
    if (row?.cloudinary_public_id) {
      const { data: sessionData } = await this.supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (token) {
        fetch('/api/cloudinary-delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ publicId: row.cloudinary_public_id, resourceType: 'image' }),
        }).catch(() => {});
      }
    }
  }

  async addGuestbookEntry(authorName: string, message: string): Promise<GuestbookEntry> {
    const { data, error } = await this.supabase
      .from('guestbook_entries')
      .insert({ author_name: authorName.trim() || 'Najemy', message: message.trim() })
      .select()
      .single();
    if (error) throw error;
    return data as GuestbookEntry;
  }

  async deleteGuestbookEntry(id: string): Promise<void> {
    const { error } = await this.supabase.from('guestbook_entries').delete().eq('id', id);
    if (error) throw error;
  }

  async uploadImage(file: File): Promise<UploadedMediaResult> {
    if (!isCloudinaryConfigured()) {
      throw new Error('Konfigurasi Cloudinary (VITE_CLOUDINARY_CLOUD_NAME & PRESET) belum diisi di .env');
    }
    const cloudName = ENV_CONFIG.cloudinaryCloudName!.trim();
    const uploadPreset = ENV_CONFIG.cloudinaryUploadPreset!.trim();

    let fileBlob: Blob = file;
    try {
      const buf = await file.arrayBuffer();
      fileBlob = new Blob([buf], { type: file.type || 'image/jpeg' });
    } catch {
      throw new Error('File foto gagal dibaca dari perangkat (jika dari OneDrive, unduh dulu ke laptop).');
    }

    const formData = new FormData();
    formData.append('file', fileBlob, file.name);
    formData.append('upload_preset', uploadPreset);
    formData.append('folder', 'the-atrium-of-us/photos');

    let res: Response;
    try {
      res = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        { method: 'POST', body: formData }
      );
    } catch (err: any) {
      throw new Error(`Koneksi ke Cloudinary (${cloudName}) gagal: ${err?.message || 'Failed to fetch'}`);
    }
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.error?.message || 'Gagal mengunggah foto ke Cloudinary');
    }
    const ratio =
      json.width && json.height
        ? Number((json.width / json.height).toFixed(4))
        : await detectImageAspectRatio(json.secure_url);

    return {
      url: json.secure_url,
      publicId: json.public_id,
      aspectRatio: ratio,
    };
  }

  async uploadAudio(file: File): Promise<{ url: string }> {
    if (!isCloudinaryConfigured()) {
      throw new Error('Konfigurasi Cloudinary belum diisi di .env');
    }
    const cloudName = ENV_CONFIG.cloudinaryCloudName!.trim();
    const uploadPreset = ENV_CONFIG.cloudinaryUploadPreset!.trim();

    let fileBlob: Blob = file;
    try {
      const buf = await file.arrayBuffer();
      fileBlob = new Blob([buf], { type: file.type || 'audio/mpeg' });
    } catch {
      throw new Error('File audio gagal dibaca dari perangkat.');
    }

    const formData = new FormData();
    formData.append('file', fileBlob, file.name);
    formData.append('upload_preset', uploadPreset);
    formData.append('folder', 'the-atrium-of-us/audio');

    let res: Response;
    try {
      res = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/video/upload`,
        { method: 'POST', body: formData }
      );
    } catch (err: any) {
      throw new Error(`Koneksi ke Cloudinary (${cloudName}) gagal: ${err?.message || 'Failed to fetch'}`);
    }
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.error?.message || 'Gagal mengunggah audio ke Cloudinary');
    }
    return { url: json.secure_url };
  }

  async verifyGalleryCode(code: string): Promise<AccessVerifyResult> {
    const clean = code.trim();
    if (!clean) return { valid: false, role: null, displayName: null };
    const { data, error } = await this.supabase.rpc('verify_gallery_code', {
      input_code: clean,
    });
    if (error) {
      throw error;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.valid) {
      return { valid: false, role: null, displayName: null };
    }
    return {
      valid: true,
      role: row.role as CoupleRole,
      displayName: row.display_name || (row.role === 'dapa' ? 'Dapa' : 'Najemy'),
    };
  }

  async getAccessPasses(): Promise<AccessPassSummary[]> {
    const { data, error } = await this.supabase
      .from('access_passes')
      .select('role, display_name, access_code')
      .order('role', { ascending: true });
    if (error) throw error;
    return (data as AccessPassSummary[]) || [];
  }

  async updateAccessPass(role: CoupleRole, newCode: string, displayName?: string): Promise<void> {
    const clean = newCode.trim();
    if (!clean) throw new Error('Kode masuk tidak boleh kosong');
    const passes = await this.getAccessPasses();
    const other = passes.find((p) => p.role !== role);
    if (other && other.access_code.trim().toLowerCase() === clean.toLowerCase()) {
      throw new Error('Kode masuk Dapa dan Najemy harus berbeda agar peran tidak tertukar');
    }
    const payload: Record<string, string> = { access_code: clean };
    if (displayName) payload.display_name = displayName;
    const { error } = await this.supabase
      .from('access_passes')
      .update(payload)
      .eq('role', role);
    if (error) throw error;
  }

  async getCurrentAdminEmail(): Promise<string | null> {
    const { data } = await this.supabase.auth.getSession();
    return data.session?.user?.email || null;
  }

  async signInCuratorWithCode(code: string): Promise<{ email: string }> {
    if (code.trim() !== 'dapanajemy3015') {
      throw new Error('Kode masuk belum cocok.');
    }
    const { data: existing } = await this.supabase.auth.getSession();
    if (existing.session?.user?.email) {
      return { email: existing.session.user.email };
    }
    const adminEmail = ENV_CONFIG.localAdminEmail.trim().toLowerCase();
    const { data, error } = await this.supabase.auth.signInWithPassword({
      email: adminEmail,
      password: 'Najemy3015_',
    });
    if (error) {
      throw new Error(
        `Gagal membuka sesi Editor di Supabase (${error.message}). Pastikan akun ${adminEmail} aktif di Supabase Authentication.`
      );
    }
    return { email: data.user?.email || adminEmail };
  }

  async signOutAdmin(): Promise<void> {
    await this.supabase.auth.signOut();
  }

  async exportBundle(): Promise<ExhibitionBundle> {
    return this.loadExhibition();
  }

  async importBundle(_bundle: ExhibitionBundle): Promise<ExhibitionBundle> {
    throw new Error('Impor JSON langsung hanya tersedia untuk pengisian awal; pada Mode Online gunakan tambah/edit langsung.');
  }

  async resetToPlaceholder(): Promise<ExhibitionBundle> {
    throw new Error('Reset placeholder dinonaktifkan pada Mode Online demi menjaga data asli Anda.');
  }
}
