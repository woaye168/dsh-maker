import {
  clearPat,
  loadPat,
  savePat,
} from '../../vendor/maker/runtime/storage.js';

/**
 * Use the actual upstream storage API. Keeping this adapter separate ensures
 * that the UI never substitutes a second, subtly different PAT file format.
 */
export function createOfficialMakerStorage() {
  return {
    async readPat() {
      return loadPat();
    },
    async savePat(pat) {
      savePat(pat);
    },
    async clearPat() {
      clearPat();
    },
  };
}
