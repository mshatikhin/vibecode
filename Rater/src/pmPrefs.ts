export type PmPrefs = {
  tagged: string;
  colorClass: string;
  rating: string;
  frameNum: string;
};

/** Windows / EXIF RatingPercent for 0–5 stars. */
export function ratingToPercent(rating: number): number {
  const map: Record<number, number> = { 0: 0, 1: 1, 2: 25, 3: 50, 4: 75, 5: 99 };
  return map[rating] ?? 99;
}

/** Parse Photo Mechanic Prefs (raw `0:0:3:000789` or pretty PrintConv form). */
export function parsePmPrefs(prefs: string): PmPrefs | null {
  const raw = prefs.trim().match(/^(\d+):(\d+):(\d+):(.*)$/);
  if (raw) {
    return {
      tagged: raw[1],
      colorClass: raw[2],
      rating: raw[3],
      frameNum: raw[4],
    };
  }

  const pretty = prefs.match(
    /Tagged:\s*(\d+).*ColorClass:\s*(\d+).*Rating:\s*(\d+).*FrameNum:\s*(\S+)/i
  );
  if (pretty) {
    return {
      tagged: pretty[1],
      colorClass: pretty[2],
      rating: pretty[3],
      frameNum: pretty[4],
    };
  }

  return null;
}

export function buildPmPrefs(prefs: PmPrefs, rating: number): string {
  return `${prefs.tagged}:${prefs.colorClass}:${rating}:${prefs.frameNum}`;
}

/**
 * Update photomechanic:Prefs rating inside XMP XML text.
 * Returns original text if Prefs not found / unchanged.
 */
export function applyPmPrefsRatingToXmp(text: string, rating: number): string {
  return text
    .replace(
      /(photomechanic:Prefs=["'])(\d+:\d+:)\d+(:[^"']*)(["'])/gi,
      `$1$2${rating}$3$4`
    )
    .replace(
      /(<photomechanic:Prefs>)(\d+:\d+:)\d+(:[^<]*)(<\/photomechanic:Prefs>)/gi,
      `$1$2${rating}$3$4`
    );
}

export function countUpdated(text: string): number {
  const m = text.match(/(\d+)\s+image files?\s+updated/i);
  return m ? Number(m[1]) : 0;
}

/** Collect ExifTool warnings/errors; ignore noise (ENTER pause, encoding). */
export function collectMessages(
  stderr: string,
  stdout: string,
  code: number,
  errors: string[]
): void {
  const lines = `${stderr}\n${stdout}`
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => !/^-- press ENTER --$/i.test(l))
    .filter((l) => !/^\d+\s+image files?/i.test(l))
    .filter((l) => !/FileName encoding must be specified/i.test(l));

  if (code !== 0) {
    errors.push(lines.join('; ') || `exit code ${code}`);
    return;
  }

  for (const line of lines) {
    if (/^Warning:/i.test(line) || /^Error:/i.test(line)) {
      errors.push(line);
    }
  }
}

export function splitByKind(files: string[]): { jpg: string[]; cr3: string[] } {
  return {
    jpg: files.filter((f) => /\.jpe?g$/i.test(f)),
    cr3: files.filter((f) => /\.cr3$/i.test(f)),
  };
}
