import { access, readFile, writeFile } from 'node:fs/promises';
import { constants, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import {
  applyPmPrefsRatingToXmp,
  buildPmPrefs,
  collectMessages,
  countUpdated,
  parsePmPrefs,
  ratingToPercent,
  splitByKind,
} from './pmPrefs.ts';

const DEFAULT_CANDIDATES = [
  'C:\\Program Files\\exiftool-13.59_64\\exiftool.exe',
  'C:\\Program Files\\exiftool-13.59_64\\exiftool(-k).exe',
];

const BATCH_SIZE = 50;

/** Windows Russian ANSI — needed for Cyrillic folder names with ExifTool. */
export const DEFAULT_FILENAME_CHARSET =
  process.platform === 'win32' ? 'cp1251' : 'utf8';

export type RateOptions = {
  filenameCharset?: string;
};

export type RateResult = {
  updated: number;
  errors: string[];
  filenameCharset: string;
};

export type ExiftoolResult = {
  stdout: string;
  stderr: string;
  code: number;
};

export async function resolveExiftool(explicit?: string): Promise<string> {
  const fromEnv = process.env.EXIFTOOL_PATH;
  const candidates = [explicit, fromEnv, ...DEFAULT_CANDIDATES, 'exiftool'].filter(
    (c): c is string => Boolean(c)
  );

  for (const candidate of candidates) {
    if (candidate === 'exiftool') {
      return candidate;
    }
    try {
      await access(candidate, constants.F_OK);
      return candidate;
    } catch {
      // try next
    }
  }

  throw new Error(
    'ExifTool не найден. Укажите --exiftool или EXIFTOOL_PATH.\n' +
      `Ожидался путь вроде: ${DEFAULT_CANDIDATES[0]}`
  );
}

export async function ratePhotos(
  exiftool: string,
  files: string[],
  rating: number,
  options: RateOptions = {}
): Promise<RateResult> {
  const filenameCharset = options.filenameCharset || DEFAULT_FILENAME_CHARSET;
  const percent = ratingToPercent(rating);
  const charsetArgs = ['-charset', `filename=${filenameCharset}`];
  const ratingArgs = [
    '-overwrite_original',
    '-P',
    `-XMP:Rating=${rating}`,
    `-Rating=${rating}`,
    `-RatingPercent=${percent}`,
  ];

  const { jpg, cr3 } = splitByKind(files);

  let updated = 0;
  const errors: string[] = [];

  const runBatches = async (batchFiles: string[], extraArgs: string[] = []) => {
    for (let i = 0; i < batchFiles.length; i += BATCH_SIZE) {
      const batch = batchFiles.slice(i, i + BATCH_SIZE);
      const { stdout, stderr, code } = await runExiftool(exiftool, [
        ...charsetArgs,
        ...ratingArgs,
        ...extraArgs,
        '--',
        ...batch,
      ]);
      updated += countUpdated(`${stdout}\n${stderr}`);
      collectMessages(stderr, stdout, code, errors);
    }
  };

  if (jpg.length) {
    console.log(`  JPG: запись рейтинга (${jpg.length})…`);
    await runBatches(jpg);
    console.log(`  JPG: синхронизация Photo Mechanic Prefs…`);
    await syncPmPrefsInFiles(exiftool, jpg, rating, charsetArgs, errors);
  }

  if (cr3.length) {
    console.log(`  CR3: запись в файл (${cr3.length})…`);
    await runBatches(cr3);
    console.log(`  CR3: синхронизация Photo Mechanic Prefs в файле…`);
    await syncPmPrefsInFiles(exiftool, cr3, rating, charsetArgs, errors);

    const withSidecar: string[] = [];
    const withoutSidecar: string[] = [];
    for (const f of cr3) {
      if (findSidecar(f)) withSidecar.push(f);
      else withoutSidecar.push(f);
    }

    if (withSidecar.length) {
      console.log(`  CR3: обновление XMP sidecar (${withSidecar.length})…`);
      await runBatches(withSidecar, ['-srcfile', '%d%f.xmp']);
      for (const f of withSidecar) {
        const sidecar = findSidecar(f);
        if (sidecar) {
          try {
            await updatePmPrefsRating(sidecar, rating);
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            errors.push(`Prefs ${sidecar}: ${message}`);
          }
        }
      }
    }

    if (withoutSidecar.length) {
      console.log(`  CR3: создание XMP sidecar (${withoutSidecar.length})…`);
      for (const f of withoutSidecar) {
        const { stdout, stderr, code } = await runExiftool(exiftool, [
          ...charsetArgs,
          '-P',
          `-XMP:Rating=${rating}`,
          `-Rating=${rating}`,
          '-o',
          '%d%f.xmp',
          '--',
          f,
        ]);
        const combined = `${stdout}\n${stderr}`;
        if (/files? created|files? updated/i.test(combined)) updated += 1;
        collectMessages(stderr, stdout, code, errors);
      }
    }
  }

  return { updated, errors, filenameCharset };
}

export async function verifyExiftool(exiftool: string): Promise<string> {
  const { stdout, code } = await runExiftool(exiftool, ['-ver']);
  if (code !== 0) {
    throw new Error(`Не удалось запустить ExifTool: ${exiftool}`);
  }
  return stdout.trim();
}

export function findSidecar(filePath: string): string | null {
  const dir = path.dirname(filePath);
  const base = path.parse(filePath).name;
  for (const ext of ['.xmp', '.XMP']) {
    const candidate = path.join(dir, base + ext);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

export async function updatePmPrefsRating(
  xmpPath: string,
  rating: number
): Promise<void> {
  const text = await readFile(xmpPath, 'utf8');
  const next = applyPmPrefsRatingToXmp(text, rating);
  if (next !== text) {
    await writeFile(xmpPath, next, 'utf8');
  }
}

async function syncPmPrefsInFiles(
  exiftool: string,
  files: string[],
  rating: number,
  charsetArgs: string[],
  errors: string[]
): Promise<void> {
  const prefsTags = ['XMP-photomech:Prefs', 'IPTC:Prefs'];

  for (const file of files) {
    for (const tag of prefsTags) {
      const { stdout, stderr, code } = await runExiftool(exiftool, [
        ...charsetArgs,
        '-n',
        '-s3',
        `-${tag}`,
        '--',
        file,
      ]);
      if (code !== 0) {
        collectMessages(stderr, stdout, code, errors);
        continue;
      }

      const prefs = stdout.trim();
      const parsed = parsePmPrefs(prefs);
      if (!parsed) continue;

      const next = buildPmPrefs(parsed, rating);
      if (next === prefs) continue;

      const write = await runExiftool(exiftool, [
        ...charsetArgs,
        '-overwrite_original',
        '-P',
        `-${tag}=${next}`,
        '--',
        file,
      ]);
      collectMessages(write.stderr, write.stdout, write.code, errors);
    }
  }
}

export function runExiftool(
  exiftool: string,
  args: string[]
): Promise<ExiftoolResult> {
  return new Promise((resolve) => {
    const needsKeypress = /exiftool\(-k\)/i.test(path.basename(exiftool));
    const child = spawn(exiftool, args, {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (d: Buffer) => {
      stdout += d.toString();
    });
    child.stderr.on('data', (d: Buffer) => {
      stderr += d.toString();
    });

    child.on('error', (err: Error) => {
      resolve({ stdout, stderr: err.message, code: 1 });
    });

    child.on('close', (code) => {
      resolve({ stdout, stderr, code: code ?? 1 });
    });

    if (needsKeypress) {
      child.stdin.write('\n');
    }
    child.stdin.end();
  });
}
