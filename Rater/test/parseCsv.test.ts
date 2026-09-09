import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import {
  firstCsvField,
  parseCsvBasenames,
  parseCsvBasenamesFromText,
} from '../src/parseCsv.ts';

describe('firstCsvField', () => {
  it('reads unquoted field', () => {
    assert.equal(firstCsvField('2026-07-29_0146.JPG,folder,date'), '2026-07-29_0146.JPG');
  });

  it('reads quoted field with escaped quotes', () => {
    assert.equal(firstCsvField('"a""b",x'), 'a"b');
  });

  it('returns empty quoted field as empty', () => {
    assert.equal(firstCsvField('"","","",""'), '');
  });
});

describe('parseCsvBasenamesFromText', () => {
  it('skips header, empties, strips extension, dedupes case-insensitively', () => {
    const text = [
      'File,Folder,Date,Comment',
      '"","","",""',
      '2026-07-29_0146.JPG,Белое,2026-07-31,""',
      '2026-07-29_0146.jpg,dup,2026-07-31,""',
      '2026-07-29_0152.CR3,x,y,""',
      '',
    ].join('\n');

    const { order, names } = parseCsvBasenamesFromText(text);
    assert.deepEqual(order, ['2026-07-29_0146', '2026-07-29_0152']);
    assert.equal(names.size, 2);
    assert.ok(names.has('2026-07-29_0146'));
  });
});

describe('parseCsvBasenames', () => {
  it('reads a real CSV file', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'rater-csv-'));
    const file = path.join(dir, 'list.csv');
    try {
      await writeFile(
        file,
        'File,Folder\nshot_001.JPG,a\nshot_002.JPG,b\n',
        'utf8'
      );
      const { order } = await parseCsvBasenames(file);
      assert.deepEqual(order, ['shot_001', 'shot_002']);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
