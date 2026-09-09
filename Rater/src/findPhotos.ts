import { readdir } from 'node:fs/promises';
import path from 'node:path';

const JPG_EXT = new Set(['.jpg', '.jpeg']);
const CR3_EXT = new Set(['.cr3']);

export type PhotoBucket = {
  jpg: string[];
  cr3: string[];
};

export type PhotoIndex = Map<string, PhotoBucket>;

export type MatchResult = {
  filesToRate: string[];
  missing: string[];
  jpgCount: number;
  cr3Count: number;
};

/** Recursively index JPG/JPEG and CR3 under rootDir. */
export async function indexPhotos(rootDir: string): Promise<PhotoIndex> {
  const index: PhotoIndex = new Map();
  await walk(rootDir, index);
  return index;
}

async function walk(dir: string, index: PhotoIndex): Promise<void> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`Предупреждение: не удалось прочитать ${dir}: ${message}`);
    return;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full, index);
      continue;
    }
    if (!entry.isFile()) continue;

    const ext = path.extname(entry.name).toLowerCase();
    const isJpg = JPG_EXT.has(ext);
    const isCr3 = CR3_EXT.has(ext);
    if (!isJpg && !isCr3) continue;

    const key = path.parse(entry.name).name.toLowerCase();
    if (!key) continue;

    let bucket = index.get(key);
    if (!bucket) {
      bucket = { jpg: [], cr3: [] };
      index.set(key, bucket);
    }

    if (isJpg) bucket.jpg.push(full);
    else bucket.cr3.push(full);
  }
}

/** Match CSV basenames to indexed files. */
export function matchPhotos(order: string[], index: PhotoIndex): MatchResult {
  const filesToRate: string[] = [];
  const missing: string[] = [];
  let jpgCount = 0;
  let cr3Count = 0;

  for (const base of order) {
    const bucket = index.get(base.toLowerCase());
    if (!bucket || (bucket.jpg.length === 0 && bucket.cr3.length === 0)) {
      missing.push(base);
      continue;
    }
    for (const f of bucket.jpg) {
      filesToRate.push(f);
      jpgCount++;
    }
    for (const f of bucket.cr3) {
      filesToRate.push(f);
      cr3Count++;
    }
  }

  return { filesToRate, missing, jpgCount, cr3Count };
}
