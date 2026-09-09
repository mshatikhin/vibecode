import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { indexPhotos, matchPhotos, type PhotoIndex } from '../src/findPhotos.ts';

describe('matchPhotos', () => {
  it('collects jpg+cr3 and reports missing', () => {
    const index: PhotoIndex = new Map([
      [
        'a',
        {
          jpg: ['D:\\root\\a.JPG'],
          cr3: ['D:\\root\\a.CR3'],
        },
      ],
      ['b', { jpg: ['D:\\root\\b.jpg'], cr3: [] }],
    ]);

    const result = matchPhotos(['A', 'b', 'missing'], index);
    assert.equal(result.jpgCount, 2);
    assert.equal(result.cr3Count, 1);
    assert.deepEqual(result.missing, ['missing']);
    assert.deepEqual(result.filesToRate, [
      'D:\\root\\a.JPG',
      'D:\\root\\a.CR3',
      'D:\\root\\b.jpg',
    ]);
  });
});

describe('indexPhotos', () => {
  it('indexes nested jpg/cr3 by basename', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'rater-photos-'));
    try {
      const nested = path.join(root, 'set', 'sub');
      await mkdir(nested, { recursive: true });
      await writeFile(path.join(nested, 'shot_10.JPG'), 'jpg');
      await writeFile(path.join(nested, 'shot_10.CR3'), 'cr3');
      await writeFile(path.join(root, 'other.txt'), 'skip');

      const index = await indexPhotos(root);
      assert.equal(index.size, 1);
      const bucket = index.get('shot_10');
      assert.ok(bucket);
      assert.equal(bucket.jpg.length, 1);
      assert.equal(bucket.cr3.length, 1);
      assert.match(bucket.jpg[0], /shot_10\.JPG$/i);
      assert.match(bucket.cr3[0], /shot_10\.CR3$/i);
      assert.equal(index.has('other'), false);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
