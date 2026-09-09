import {
  copyFile,
  mkdir,
  readdir,
  access,
  constants,
  stat,
} from "node:fs/promises";
import { execFile } from "node:child_process";
import { imageSizeFromFile } from "image-size/fromFile";
import path from "node:path";
import { promisify } from "node:util";
import { config } from "./config.js";
import {
  getPathsSourceDescription,
  resolveSourcePaths,
} from "./resolve-paths.js";

const execFileAsync = promisify(execFile);

const dryRun = process.argv.includes("--dry-run");
const statsOnly = process.argv.includes("--stats");

async function exists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function isHiddenName(name: string): boolean {
  if (name.startsWith(".")) return true;
  return config.systemHiddenNames.has(name.toLowerCase());
}

async function loadWindowsHiddenPaths(root: string): Promise<Set<string>> {
  if (process.platform !== "win32") return new Set();

  try {
    const { stdout } = await execFileAsync("cmd", ["/c", "attrib", `${root}\\*`], {
      maxBuffer: 10 * 1024 * 1024,
    });

    const hidden = new Set<string>();
    for (const line of stdout.split(/\r?\n/)) {
      if (!/(^|\s)H(\s|$)/.test(line)) continue;

      const filePath = line.replace(/^\S+(?:\s+\S+)*\s{2,}/, "").trim();
      if (filePath) hidden.add(path.normalize(filePath));
    }

    return hidden;
  } catch {
    return new Set();
  }
}

async function collectRootFiles(
  dir: string,
  windowsHiddenPaths: Set<string>,
): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || isHiddenName(entry.name)) continue;

    const fullPath = path.join(dir, entry.name);
    if (!windowsHiddenPaths.has(path.normalize(fullPath))) {
      files.push(fullPath);
    }
  }

  return files;
}

async function copyEditFiles(sourceRoot: string): Promise<number> {
  const parentName = path.basename(sourceRoot);
  const editSource = path.join(sourceRoot, config.editFolderName);
  const destination = path.join(config.resultsDir, parentName);

  const windowsHiddenPaths = await loadWindowsHiddenPaths(editSource);
  const sourceFiles = await collectRootFiles(editSource, windowsHiddenPaths);

  if (sourceFiles.length === 0) {
    console.warn(`⚠ Пропуск: в корне edit нет файлов → ${sourceRoot}`);
    return 0;
  }

  if (dryRun) {
    console.log(`[dry-run] ${editSource} (${sourceFiles.length} файлов)`);
    console.log(`         → ${destination}`);
    return sourceFiles.length;
  }

  await mkdir(destination, { recursive: true });

  for (const sourceFile of sourceFiles) {
    const fileName = path.basename(sourceFile);
    const destFile = path.join(destination, fileName);
    await copyFile(sourceFile, destFile);
  }

  console.log(`✓ ${parentName} (${sourceFiles.length} файлов)`);
  return sourceFiles.length;
}

function isImageFile(filePath: string): boolean {
  return config.imageExtensions.has(path.extname(filePath).toLowerCase());
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} ГБ`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} МБ`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${bytes} Б`;
}

function megapixels(width: number, height: number): number {
  return (width * height) / 1_000_000;
}

function formatResolution(width: number, height: number): string {
  return `${width}×${height} (${megapixels(width, height).toFixed(1)} МП)`;
}

type ImageInfo = {
  filePath: string;
  album: string;
  fileName: string;
  width: number;
  height: number;
  longEdge: number;
  bytes: number;
};

type AlbumStats = {
  name: string;
  images: ImageInfo[];
  otherFiles: string[];
  totalBytes: number;
};

async function collectResultFiles(): Promise<AlbumStats[]> {
  if (!(await exists(config.resultsDir))) return [];

  const albums = await readdir(config.resultsDir, { withFileTypes: true });
  const stats: AlbumStats[] = [];

  for (const album of albums) {
    if (!album.isDirectory() || isHiddenName(album.name)) continue;

    const albumPath = path.join(config.resultsDir, album.name);
    const entries = await readdir(albumPath, { withFileTypes: true });
    const albumStats: AlbumStats = {
      name: album.name,
      images: [],
      otherFiles: [],
      totalBytes: 0,
    };

    for (const entry of entries) {
      if (!entry.isFile() || isHiddenName(entry.name)) continue;

      const filePath = path.join(albumPath, entry.name);
      const fileStat = await stat(filePath);
      albumStats.totalBytes += fileStat.size;

      if (!isImageFile(filePath)) {
        albumStats.otherFiles.push(entry.name);
        continue;
      }

      try {
        const dimensions = await imageSizeFromFile(filePath);
        if (!dimensions.width || !dimensions.height) {
          albumStats.otherFiles.push(`${entry.name} (не удалось прочитать)`);
          continue;
        }

        albumStats.images.push({
          filePath,
          album: album.name,
          fileName: entry.name,
          width: dimensions.width,
          height: dimensions.height,
          longEdge: Math.max(dimensions.width, dimensions.height),
          bytes: fileStat.size,
        });
      } catch {
        albumStats.otherFiles.push(`${entry.name} (ошибка чтения)`);
      }
    }

    if (albumStats.images.length > 0 || albumStats.otherFiles.length > 0) {
      stats.push(albumStats);
    }
  }

  return stats;
}

async function printImageStatistics(): Promise<void> {
  const albumStats = await collectResultFiles();
  const allImages = albumStats.flatMap((album) => album.images);
  const allOther = albumStats.flatMap((album) =>
    album.otherFiles.map((name) => `${album.name}/${name}`),
  );
  const totalBytes = albumStats.reduce((sum, album) => sum + album.totalBytes, 0);

  console.log("\n--- Статистика изображений ---\n");

  if (allImages.length === 0 && allOther.length === 0) {
    console.log("В папке results нет файлов для анализа.");
    return;
  }

  const totalFiles = allImages.length + allOther.length;
  console.log(`Всего файлов: ${totalFiles}`);
  console.log(`Изображений: ${allImages.length}`);
  console.log(`Прочие / непрочитанные: ${allOther.length}`);
  console.log(`Общий размер: ${formatSize(totalBytes)}`);

  if (allImages.length === 0) {
    console.log("\n⚠ Изображений не найдено — проверьте содержимое results.");
    if (allOther.length > 0) {
      console.log("\nФайлы:");
      for (const file of allOther) console.log(`  ${file}`);
    }
    return;
  }

  const longEdges = allImages.map((img) => img.longEdge);
  const megapixelValues = allImages.map((img) => megapixels(img.width, img.height));
  const minImage = allImages.reduce((min, img) =>
    img.longEdge < min.longEdge ? img : min,
  );
  const maxImage = allImages.reduce((max, img) =>
    img.longEdge > max.longEdge ? img : max,
  );
  const avgLongEdge = Math.round(
    longEdges.reduce((sum, value) => sum + value, 0) / longEdges.length,
  );
  const avgMegapixels =
    megapixelValues.reduce((sum, value) => sum + value, 0) / megapixelValues.length;

  const highRes = allImages.filter(
    (img) => img.longEdge >= config.highResMinLongEdge,
  );
  const lowRes = allImages.filter((img) => img.longEdge < config.highResMinLongEdge);

  console.log("\nРазрешение:");
  console.log(
    `  Мин: ${formatResolution(minImage.width, minImage.height)} — ${minImage.album}/${minImage.fileName}`,
  );
  console.log(
    `  Макс: ${formatResolution(maxImage.width, maxImage.height)} — ${maxImage.album}/${maxImage.fileName}`,
  );
  console.log(`  Среднее: ~${avgLongEdge} px по длинной стороне, ~${avgMegapixels.toFixed(1)} МП`);

  console.log(
    `\nВысокое разрешение (≥ ${config.highResMinLongEdge} px): ${highRes.length} из ${allImages.length} (${Math.round((highRes.length / allImages.length) * 100)}%)`,
  );

  if (lowRes.length > 0) {
    console.log(`\n⚠ Ниже порога высокого разрешения (${lowRes.length}):`);
    const preview = lowRes
      .sort((a, b) => a.longEdge - b.longEdge)
      .slice(0, 15);
    for (const img of preview) {
      console.log(
        `  ${img.album}/${img.fileName} — ${formatResolution(img.width, img.height)}`,
      );
    }
    if (lowRes.length > 15) {
      console.log(`  ... и ещё ${lowRes.length - 15}`);
    }
  } else {
    console.log("\n✓ Все изображения соответствуют порогу высокого разрешения.");
  }

  if (allOther.length > 0) {
    console.log("\nПрочие файлы:");
    for (const file of allOther.slice(0, 10)) console.log(`  ${file}`);
    if (allOther.length > 10) console.log(`  ... и ещё ${allOther.length - 10}`);
  }

  console.log("\nПо папкам:");
  for (const album of albumStats) {
    if (album.images.length === 0) {
      console.log(`  ${album.name}: нет изображений (${album.otherFiles.length} прочих)`);
      continue;
    }

    const albumLongEdges = album.images.map((img) => img.longEdge);
    const albumMin = Math.min(...albumLongEdges);
    const albumMax = Math.max(...albumLongEdges);
    const albumHighRes = album.images.filter(
      (img) => img.longEdge >= config.highResMinLongEdge,
    ).length;

    console.log(
      `  ${album.name}: ${album.images.length} img, ${albumMin}–${albumMax} px, высокое: ${albumHighRes}/${album.images.length}, ${formatSize(album.totalBytes)}`,
    );
  }
}

async function main(): Promise<void> {
  if (statsOnly) {
    await printImageStatistics();
    return;
  }

  const paths = await resolveSourcePaths();

  if (paths.length === 0) {
    console.error(`Пути не найдены (${getPathsSourceDescription()}).`);
    process.exit(1);
  }

  console.log(`Источник: ${getPathsSourceDescription()}\n`);
  console.log(
    dryRun
      ? `Режим проверки: ${paths.length} путей\n`
      : `Копирование edit из ${paths.length} папок в ${config.resultsDir}\n`,
  );

  let copied = 0;
  let skipped = 0;
  let failed = 0;

  for (const sourceRoot of paths) {
    try {
      if (!(await exists(sourceRoot))) {
        console.warn(`⚠ Пропуск: путь недоступен → ${sourceRoot}`);
        skipped++;
        continue;
      }

      const editSource = path.join(sourceRoot, config.editFolderName);
      if (!(await exists(editSource))) {
        console.warn(`⚠ Пропуск: нет папки edit → ${sourceRoot}`);
        skipped++;
        continue;
      }

      const fileCount = await copyEditFiles(sourceRoot);
      if (fileCount > 0 && !dryRun) copied++;
      else if (fileCount === 0) skipped++;
    } catch (error) {
      failed++;
      const message = error instanceof Error ? error.message : String(error);
      console.error(`✗ Ошибка: ${sourceRoot}\n  ${message}`);
    }
  }

  console.log("\n--- Итог ---");
  if (dryRun) {
    console.log(`Проверено: ${paths.length}`);
  } else {
    console.log(`Скопировано: ${copied}`);
    console.log(`Пропущено: ${skipped}`);
    console.log(`Ошибок: ${failed}`);

    if (copied > 0) {
      await printImageStatistics();
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
