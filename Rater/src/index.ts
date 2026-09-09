#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, printHelp } from './cli.ts';
import { parseCsvBasenames } from './parseCsv.ts';
import { indexPhotos, matchPhotos } from './findPhotos.ts';
import { resolveExiftool, verifyExiftool, ratePhotos } from './ratePhotos.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2), PROJECT_ROOT);
  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  console.log(opts.apply ? 'Режим: APPLY (запись рейтинга)' : 'Режим: DRY-RUN (без записи)');
  console.log(`CSV:  ${opts.csv}`);
  console.log(`Root: ${opts.root}`);
  console.log(`Rating: ${opts.rating}`);

  const { order } = await parseCsvBasenames(opts.csv);
  console.log(`\nИмён в CSV (уникальных): ${order.length}`);

  console.log('Сканирование папки…');
  const index = await indexPhotos(opts.root);
  console.log(`Проиндексировано basename'ов с JPG/CR3: ${index.size}`);

  const { filesToRate, missing, jpgCount, cr3Count } = matchPhotos(order, index);

  console.log(`\nНайдено файлов к рейтингу: ${filesToRate.length}`);
  console.log(`  JPG: ${jpgCount}`);
  console.log(`  CR3: ${cr3Count}`);
  console.log(`Не найдено имён: ${missing.length}`);

  if (missing.length) {
    console.log('\nMissing:');
    for (const m of missing) console.log(`  - ${m}`);
  }

  if (filesToRate.length === 0) {
    console.log('\nНечего обновлять.');
    process.exit(missing.length ? 1 : 0);
  }

  if (!opts.apply) {
    console.log('\nБудут обработаны (dry-run):');
    for (const f of filesToRate) console.log(`  ${f}`);
    console.log('\nДля записи запустите с флагом --apply');
    process.exit(0);
  }

  const exiftool = await resolveExiftool(opts.exiftool);
  const ver = await verifyExiftool(exiftool);
  console.log(`\nExifTool: ${exiftool} (v${ver})`);
  console.log('Запись рейтинга…');

  const { updated, errors, filenameCharset } = await ratePhotos(
    exiftool,
    filesToRate,
    opts.rating,
    { filenameCharset: opts.charset }
  );

  console.log(`Charset filename: ${filenameCharset}`);
  console.log(`\nОбновлено файлов (по отчёту ExifTool): ${updated}`);
  if (errors.length) {
    console.log('\nСообщения ExifTool:');
    for (const e of errors) console.log(`  ${e}`);
  } else {
    console.log('Предупреждений нет.');
  }

  console.log(
    '\nГотово. В Photo Mechanic / Capture One обновите папку (Read Metadata), если звёзды не появились сразу.'
  );
  process.exit(errors.length ? 1 : 0);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
