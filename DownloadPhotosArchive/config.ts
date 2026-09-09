import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export const config = {
  /** Корневая папка проекта */
  rootDir,

  /**
   * Glob для поиска папок альбомов. Если задан — pathsFile не используется.
   * Поддерживаются * и **. Можно писать «**Name**» вместо «**» + «*Name*».
   * Пример: "\\\\Home\\Archive\\Canon_Archive\\**Name**"
   */
  pathsGlob: "\\\\Home\\Archive\\Canon_Archive\\**Name**",

  /** Файл со списком путей (используется, если pathsGlob не задан) */
  pathsFile: path.join(rootDir, "paths.txt"),

  /** Папка для скачанных файлов */
  resultsDir: path.join(rootDir, "results"),

  /** Имя подпапки с отредактированными фото внутри каждого альбома */
  editFolderName: "edit",

  /** Минимальная длинная сторона (px) для «высокого разрешения» в статистике */
  highResMinLongEdge: 3000,

  /** Расширения файлов, считающихся изображениями */
  imageExtensions: new Set([
    ".jpg",
    ".jpeg",
    ".png",
    ".tif",
    ".tiff",
    ".webp",
    ".heic",
    ".heif",
  ]),

  /** Имена системных/скрытых файлов, которые не копируются */
  systemHiddenNames: new Set([
    "thumbs.db",
    "desktop.ini",
    "ehthumbs.db",
    ".ds_store",
  ]),
};
