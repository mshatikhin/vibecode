import { readFile } from 'node:fs/promises';
import path from 'node:path';

export type CsvBasenames = {
  names: Set<string>;
  order: string[];
};

/** Parse CSV text: unique basenames from the first column. */
export function parseCsvBasenamesFromText(text: string): CsvBasenames {
  const lines = text.split(/\r?\n/);
  const seen = new Set<string>();
  const order: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const first = firstCsvField(line);
    if (!first) continue;

    if (i === 0 && /^file$/i.test(first)) continue;

    const base = path.parse(first).name;
    if (!base) continue;

    const key = base.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    order.push(base);
  }

  return { names: seen, order };
}

export async function parseCsvBasenames(csvPath: string): Promise<CsvBasenames> {
  const text = await readFile(csvPath, 'utf8');
  return parseCsvBasenamesFromText(text);
}

/** Extract first CSV field, handling simple double quotes. */
export function firstCsvField(line: string): string {
  if (line.startsWith('"')) {
    let out = '';
    for (let i = 1; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (line[i + 1] === '"') {
          out += '"';
          i++;
          continue;
        }
        break;
      }
      out += ch;
    }
    return out.trim();
  }

  const comma = line.indexOf(',');
  return (comma === -1 ? line : line.slice(0, comma)).trim();
}
