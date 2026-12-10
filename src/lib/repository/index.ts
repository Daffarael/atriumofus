import { getActiveStorageMode } from '../../config/env';
import { CloudMuseumRepository } from './cloudAdapter';
import { LocalMuseumRepository } from './localAdapter';
import type { MuseumRepository } from './types';

let instance: MuseumRepository | null = null;

export function getMuseumRepository(): MuseumRepository {
  if (!instance) {
    instance =
      getActiveStorageMode() === 'cloud'
        ? new CloudMuseumRepository()
        : new LocalMuseumRepository();
  }
  return instance;
}
