import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs, resolveInputCsv } from '../src/cli.ts';

describe('parseArgs', () => {
  it('parses flags including --csv', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'rater-cli-'));
    try {
      const opts = parseArgs(
        [
          '--apply',
          '--rating',
          '4',
          '--root',
          'E:\\photos',
          '--csv',
          'list.csv',
          '--charset',
          'utf8',
          '--exiftool',
          'C:\\et\\exiftool.exe',
        ],
        root
      );
      assert.equal(opts.apply, true);
      assert.equal(opts.rating, 4);
      assert.equal(opts.root, path.resolve('E:\\photos'));
      assert.equal(opts.csv, path.resolve('list.csv'));
      assert.equal(opts.charset, 'utf8');
      assert.equal(opts.exiftool, 'C:\\et\\exiftool.exe');
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('defaults csv to the single file in input/', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'rater-cli-'));
    try {
      await mkdir(path.join(root, 'input'));
      await writeFile(path.join(root, 'input', 'list.csv'), 'File\na.JPG\n', 'utf8');
      const opts = parseArgs([], root);
      assert.equal(opts.csv, path.join(root, 'input', 'list.csv'));
      assert.equal(opts.apply, false);
      assert.equal(opts.rating, 5);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('rejects invalid rating', () => {
    assert.throws(() => parseArgs(['--rating', '9', '--csv', 'x.csv'], 'C:\\proj'), /0–5/);
  });
});

describe('resolveInputCsv', () => {
  it('picks the only csv in input', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'rater-input-'));
    try {
      await writeFile(path.join(dir, 'Мила.csv'), 'File\n', 'utf8');
      await writeFile(path.join(dir, 'notes.txt'), 'x', 'utf8');
      assert.equal(resolveInputCsv(dir), path.join(dir, 'Мила.csv'));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('errors when input is empty or missing', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'rater-input-'));
    try {
      assert.throws(() => resolveInputCsv(dir), /нет CSV/);
      assert.throws(() => resolveInputCsv(path.join(dir, 'nope')), /не найдена/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('errors when several csv files exist', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'rater-input-'));
    try {
      await writeFile(path.join(dir, 'a.csv'), 'File\n', 'utf8');
      await writeFile(path.join(dir, 'b.csv'), 'File\n', 'utf8');
      assert.throws(() => resolveInputCsv(dir), /несколько CSV/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
