import type { StorageMode } from '../types/museum';

export const ENV_CONFIG = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  cloudinaryCloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined,
  cloudinaryUploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined,
  localAdminEmail:
    (import.meta.env.VITE_LOCAL_ADMIN_EMAIL as string | undefined) || 'dapanajemy@gmail.com',
  defaultDapaCode:
    (import.meta.env.VITE_DAPA_ACCESS_CODE as string | undefined) || 'DAPA01',
  defaultNajemyCode:
    (import.meta.env.VITE_NAJEMY_ACCESS_CODE as string | undefined) || 'NAJEMY02',
};

export function isCloudConfigured(): boolean {
  return Boolean(
    ENV_CONFIG.supabaseUrl &&
      ENV_CONFIG.supabaseAnonKey &&
      !ENV_CONFIG.supabaseUrl.includes('your-project-id')
  );
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    ENV_CONFIG.cloudinaryCloudName &&
      ENV_CONFIG.cloudinaryUploadPreset &&
      !ENV_CONFIG.cloudinaryCloudName.includes('your-cloud-name')
  );
}

export function getActiveStorageMode(): StorageMode {
  return isCloudConfigured() ? 'cloud' : 'local';
}
