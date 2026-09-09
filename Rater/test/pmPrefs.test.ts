import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPmPrefsRatingToXmp,
  buildPmPrefs,
  collectMessages,
  countUpdated,
  parsePmPrefs,
  ratingToPercent,
  splitByKind,
} from '../src/pmPrefs.ts';

describe('ratingToPercent', () => {
  it('maps 0–5 to Windows percent scale', () => {
    assert.equal(ratingToPercent(0), 0);
    assert.equal(ratingToPercent(1), 1);
    assert.equal(ratingToPercent(2), 25);
    assert.equal(ratingToPercent(3), 50);
    assert.equal(ratingToPercent(4), 75);
    assert.equal(ratingToPercent(5), 99);
  });
});

describe('parsePmPrefs / buildPmPrefs', () => {
  it('parses raw Prefs', () => {
    assert.deepEqual(parsePmPrefs('0:0:3:000789'), {
      tagged: '0',
      colorClass: '0',
      rating: '3',
      frameNum: '000789',
    });
  });

  it('parses PrintConv Prefs', () => {
    assert.deepEqual(
      parsePmPrefs('Tagged:0, ColorClass:2, Rating:1, FrameNum:004200'),
      {
        tagged: '0',
        colorClass: '2',
        rating: '1',
        frameNum: '004200',
      }
    );
  });

  it('returns null for garbage', () => {
    assert.equal(parsePmPrefs(''), null);
    assert.equal(parsePmPrefs('nope'), null);
  });

  it('builds Prefs with new rating keeping other fields', () => {
    const parsed = parsePmPrefs('0:2:1:004200');
    assert.ok(parsed);
    assert.equal(buildPmPrefs(parsed, 5), '0:2:5:004200');
  });
});

describe('applyPmPrefsRatingToXmp', () => {
  it('updates attribute form Prefs', () => {
    const xml = `<rdf:Description photomechanic:Prefs="0:0:3:000789" />`;
    const next = applyPmPrefsRatingToXmp(xml, 5);
    assert.match(next, /Prefs="0:0:5:000789"/);
  });

  it('updates element form Prefs', () => {
    const xml = `<photomechanic:Prefs>0:0:3:000789</photomechanic:Prefs>`;
    const next = applyPmPrefsRatingToXmp(xml, 5);
    assert.equal(next, `<photomechanic:Prefs>0:0:5:000789</photomechanic:Prefs>`);
  });

  it('leaves text without Prefs unchanged', () => {
    const xml = `<xmp:Rating>5</xmp:Rating>`;
    assert.equal(applyPmPrefsRatingToXmp(xml, 5), xml);
  });
});

describe('countUpdated / collectMessages / splitByKind', () => {
  it('counts updated files from ExifTool output', () => {
    assert.equal(countUpdated('    12 image files updated'), 12);
    assert.equal(countUpdated('1 image file updated'), 1);
    assert.equal(countUpdated('nothing'), 0);
  });

  it('ignores ENTER pause and encoding warnings', () => {
    const errors: string[] = [];
    collectMessages(
      'Warning: FileName encoding must be specified - D:/x\n-- press ENTER --\n',
      '1 image files updated\n',
      0,
      errors
    );
    assert.deepEqual(errors, []);
  });

  it('keeps real warnings and non-zero exit', () => {
    const warnings: string[] = [];
    collectMessages('Warning: Something bad\n', '', 0, warnings);
    assert.deepEqual(warnings, ['Warning: Something bad']);

    const fatals: string[] = [];
    collectMessages('Error: boom', '', 1, fatals);
    assert.equal(fatals.length, 1);
    assert.match(fatals[0], /Error: boom/);
  });

  it('splits jpg/cr3 case-insensitively', () => {
    const { jpg, cr3 } = splitByKind([
      'a.JPG',
      'b.jpeg',
      'c.CR3',
      'd.txt',
      'e.cr3',
    ]);
    assert.deepEqual(jpg, ['a.JPG', 'b.jpeg']);
    assert.deepEqual(cr3, ['c.CR3', 'e.cr3']);
  });
});
