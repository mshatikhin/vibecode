import { readdirSync } from 'node:fs';
import path from 'node:path';

export type CliOptions = {
  csv: string;
  root: string;
  exiftool?: string;
  charset?: string;
  rating: number;
  apply: boolean;
  help: boolean;
};

export function parseArgs(argv: string[], projectRoot: string): CliOptions {
  let csvFromFlag: string | undefined;
  const opts: Omit<CliOptions, 'csv'> & { csv?: string } = {
    root: 'D:\\100CANON',
    exiftool: undefined,
    charset: undefined,
    rating: 0,
    apply: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--apply') opts.apply = true;
    else if (a === '--csv') csvFromFlag = argv[++i];
    else if (a === '--root') opts.root = argv[++i];
    else if (a === '--exiftool') opts.exiftool = argv[++i];
    else if (a === '--charset') opts.charset = argv[++i];
    else if (a === '--rating') opts.rating = Number(argv[++i]);
    else {
      console.error(`Неизвестный аргумент: ${a}`);
      opts.help = true;
    }
  }

  if (!Number.isInteger(opts.rating) || opts.rating < 0 || opts.rating > 5) {
    throw new Error(`--rating должен быть целым числом 0–5, получено: ${opts.rating}`);
  }

  const csv = csvFromFlag
    ? path.resolve(csvFromFlag)
    : opts.help
      ? path.join(projectRoot, 'input', '*.csv')
      : resolveInputCsv(path.join(projectRoot, 'input'));

  return {
    ...opts,
    csv,
    root: path.resolve(opts.root),
  };
}

/** Find exactly one *.csv in inputDir (drop the list file there). */
export function resolveInputCsv(inputDir: string): string {
  let entries: string[];
  try {
    entries = readdirSync(inputDir);
  } catch {
    throw new Error(
      `Папка input не найдена: ${inputDir}\n` +
        'Создайте её и положите туда один CSV со списком фото.'
    );
  }

  const csvs = entries
    .filter((name) => name.toLowerCase().endsWith('.csv'))
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

  if (csvs.length === 0) {
    throw new Error(
      `В папке input нет CSV: ${inputDir}\n` +
        'Положите туда файл со списком фото (первая колонка — имя файла).'
    );
  }

  if (csvs.length > 1) {
    throw new Error(
      `В папке input несколько CSV (${csvs.length}). Оставьте один или укажите --csv:\n` +
        csvs.map((n) => `  - ${n}`).join('\n')
    );
  }

  return path.join(inputDir, csvs[0]);
}

export function printHelp(): void {
  console.log(`Usage:
  node src/index.ts [options]

По умолчанию CSV берётся из папки input/ (положите туда один .csv).

Options:
  --csv <path>         CSV со списком фото (иначе — единственный файл в input/)
  --root <path>        Корень поиска фото (по умолчанию D:\\100CANON)
  --exiftool <path>    Путь к exiftool.exe
  --charset <name>     Кодировка имён файлов для ExifTool (по умолчанию cp1251 на Windows)
  --rating <0-5>       Рейтинг (по умолчанию 5)
  --apply              Реально записать рейтинг (без флага — dry-run)
  -h, --help           Справка

Примеры:
  npm start
  npm run rate:apply
`);
}
