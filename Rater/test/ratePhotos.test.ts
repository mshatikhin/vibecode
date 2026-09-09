import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, mkdtemp, rm, readFile } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { findSidecar, updatePmPrefsRating } from '../src/ratePhotos.ts';

describe('findSidecar', () => {
  it('finds lowercase and uppercase .xmp next to CR3', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'rater-xmp-'));
    try {
      const cr3 = path.join(dir, 'shot.CR3');
      await writeFile(cr3, 'raw');
      assert.equal(findSidecar(cr3), null);

      const xmp = path.join(dir, 'shot.xmp');
      await writeFile(xmp, '<xmp/>');
      assert.equal(findSidecar(cr3), xmp);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('updatePmPrefsRating', () => {
  it('writes Prefs rating into sidecar on disk', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'rater-prefs-'));
    try {
      await mkdir(dir, { recursive: true });
      const xmp = path.join(dir, 'shot.xmp');
      await writeFile(
        xmp,
        `<x:xmpmeta>
  <photomechanic:Prefs>0:0:3:000789</photomechanic:Prefs>
  <xmp:Rating>3</xmp:Rating>
</x:xmpmeta>
`,
        'utf8'
      );

      await updatePmPrefsRating(xmp, 5);
      const text = await readFile(xmp, 'utf8');
      assert.match(text, /<photomechanic:Prefs>0:0:5:000789<\/photomechanic:Prefs>/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
