# Rater

CLI на Node.js + TypeScript (без компиляции: `node --experimental-strip-types`): читает CSV со списком лучших кадров, ищет JPG/CR3 в `D:\100CANON` и через ExifTool проставляет рейтинг (по умолчанию 5★). Совместимо с Photo Mechanic Plus и Capture One.

## Требования

- Node.js **22.6+** (нативная поддержка TypeScript via strip-types)
- [ExifTool](https://exiftool.org/) — по умолчанию ищется в:

  `C:\Program Files\exiftool-13.59_64\exiftool.exe`

  Если у вас лежит `exiftool(-k).exe`, для автоматизации лучше переименовать в `exiftool.exe`. Либо укажите путь явно.

```bash
npm install
```

## Использование

1. Положите CSV со списком фото в папку [`input/`](input/) (ровно один `.csv`).
2. Запуск:

```bash
npm start          # dry-run
npm run rate:apply # запись рейтинга
```

### Опции

| Опция | Описание |
|--------|----------|
| `--csv <path>` | CSV вручную (иначе — единственный файл в `input/`) |
| `--root <path>` | Корень поиска (по умолчанию `D:\100CANON`) |
| `--exiftool <path>` | Путь к ExifTool |
| `--charset <name>` | Кодировка путей для ExifTool (на Windows по умолчанию `cp1251`) |
| `--rating <0-5>` | Рейтинг (по умолчанию `5`) |
| `--apply` | Реально записать метаданные |
| `-h`, `--help` | Справка |

## Тесты

```bash
npm test
npm run typecheck
```

Тесты на встроенном `node:test` — парсинг CSV, матчинг файлов, Prefs Photo Mechanic, CLI-флаги, sidecar.

## Что пишется в файл

**JPG** — в сам файл: `XMP:Rating`, `Rating`, `RatingPercent`, плюс синхронизация `Prefs` (Photo Mechanic).

**CR3** — рейтинг в файл и в XMP sidecar (`имя.xmp`), плюс `photomechanic:Prefs` (третий сегмент = рейтинг).
