/* Run with: node test.js */
const assert = require('assert');
const S = require('./core.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); }
  catch (err) { console.error('FAIL ' + name); console.error('     ' + err.message); process.exitCode = 1; }
}

const A = { name: 'jan.csv', text: 'name,city\nAna,Lisbon\nBen,Berlin' };
const B = { name: 'feb.csv', text: 'name,city\nCara,Milan' };
const C = { name: 'mar.csv', text: 'city,name,orders\nMilan,Cara,4' };

test('two files with the same columns stack', () => {
  const out = S.combine([A, B], {});
  assert.deepStrictEqual(out.rows, [['name', 'city'], ['Ana', 'Lisbon'], ['Ben', 'Berlin'], ['Cara', 'Milan']]);
});

test('the header is written once', () => {
  const out = S.combine([A, B], {});
  assert.strictEqual(out.rows.filter(function (row) { return row[0] === 'name'; }).length, 1);
});

test('the row count is the total across files', () => {
  assert.strictEqual(S.combine([A, B], {}).total, 3);
});

test('rows are counted per file', () => {
  const out = S.combine([A, B], {});
  assert.deepStrictEqual(out.perFile.map(function (f) { return f.rows; }), [2, 1]);
});

test('a column only one file has is added to the others as blank', () => {
  const out = S.combine([A, C], { mode: 'union' });
  assert.deepStrictEqual(out.rows[0], ['name', 'city', 'orders']);
  assert.deepStrictEqual(out.rows[1], ['Ana', 'Lisbon', '']);
});

test('an added column is reported with the file it came from', () => {
  const out = S.combine([A, C], { mode: 'union' });
  assert.strictEqual(out.added.length, 1);
  assert.strictEqual(out.added[0].column, 'orders');
  assert.strictEqual(out.added[0].file, 'mar.csv');
});

test('a column missing from a file is reported', () => {
  const out = S.combine([A, C], { mode: 'union' });
  assert.deepStrictEqual(out.missing, [{ column: 'orders', files: ['jan.csv'] }]);
});

test('a different column order is aligned by name', () => {
  const out = S.combine([A, C], { mode: 'union' });
  assert.deepStrictEqual(out.rows[3], ['Cara', 'Milan', '4']);
});

test('only the columns every file has can be kept', () => {
  const out = S.combine([A, C], { mode: 'intersect' });
  assert.deepStrictEqual(out.rows[0], ['name', 'city']);
});

test('keeping only shared columns reports nothing missing', () => {
  const out = S.combine([A, C], { mode: 'intersect' });
  assert.deepStrictEqual(out.missing, []);
});

test('the same columns in a different order line up under intersect too', () => {
  const rows = S.combine([A, C], { mode: 'intersect' }).rows;
  assert.deepStrictEqual(rows[3], ['Cara', 'Milan']);
});

test('position mode takes the columns as they come', () => {
  const out = S.combine([A, C], { mode: 'position' });
  assert.deepStrictEqual(out.rows[3], ['Milan', 'Cara']);
});

test('a source column can be added with the file name', () => {
  const out = S.combine([A, B], { sourceColumn: true });
  assert.deepStrictEqual(out.rows[0], ['name', 'city', 'source_file']);
  assert.strictEqual(out.rows[1][2], 'jan.csv');
  assert.strictEqual(out.rows[3][2], 'feb.csv');
});

test('the source column can be named', () => {
  const out = S.combine([A, B], { sourceColumn: true, sourceHeader: 'month' });
  assert.strictEqual(out.rows[0][2], 'month');
});

test('no source column unless it is asked for', () => {
  assert.strictEqual(S.combine([A, B], {}).rows[0].length, 2);
});

test('an empty file is skipped and named', () => {
  const out = S.combine([A, { name: 'blank.csv', text: '' }], {});
  assert.strictEqual(out.skipped.length, 1);
  assert.strictEqual(out.skipped[0].name, 'blank.csv');
  assert.strictEqual(out.total, 2);
});

test('a file with only a header adds no rows', () => {
  const out = S.combine([A, { name: 'head.csv', text: 'name,city' }], {});
  assert.strictEqual(out.total, 2);
  assert.strictEqual(out.perFile.length, 2);
});

test('nothing readable is refused with a reason', () => {
  assert.match(S.combine([{ name: 'x', text: '' }], {}).reason, /no file had a header/);
});

test('no files at all is refused with a reason', () => {
  assert.match(S.combine([], {}).reason, /no file had a header/);
});

test('a trailing blank line is not a record', () => {
  const out = S.combine([{ name: 'a.csv', text: 'name\nAna\n\n' }], {});
  assert.strictEqual(out.total, 1);
});

test('a byte order mark on the first header is stripped', () => {
  const out = S.combine([{ name: 'a.csv', text: '\uFEFFname,city\nAna,Lisbon' }, B], {});
  assert.deepStrictEqual(out.rows[0], ['name', 'city']);
});

test('a semicolon file is read as columns', () => {
  const out = S.combine([{ name: 's.csv', text: 'name;city\nAna;Lisbon' }, { name: 't.csv', text: 'name;city\nBen;Berlin' }], {});
  assert.deepStrictEqual(out.rows[1], ['Ana', 'Lisbon']);
});

test('a value holding a comma is quoted on the way out', () => {
  const out = S.combine([{ name: 'a.csv', text: 'name\n"Silva, Ana"' }], {});
  assert.strictEqual(S.toCsv(out.rows).split('\n')[1], '"Silva, Ana"');
});

test('a row shorter than the header is padded', () => {
  const out = S.combine([{ name: 'a.csv', text: 'a,b,c\n1,2' }], {});
  assert.deepStrictEqual(out.rows[1], ['1', '2', '']);
});

test('a column name is matched exactly, so a case difference is reported', () => {
  const out = S.combine([{ name: 'a.csv', text: 'Name,city\nAna,Lisbon' }, { name: 'b.csv', text: 'name,city\nBen,Berlin' }], { mode: 'union' });
  assert.strictEqual(out.added.length, 1);
  assert.strictEqual(out.missing.length, 2);
});

test('the first file decides the column order', () => {
  const out = S.combine([{ name: 'a.csv', text: 'z,a\n1,2' }, { name: 'b.csv', text: 'a,z\n3,4' }], {});
  assert.deepStrictEqual(out.rows[0], ['z', 'a']);
});

test('the files that were loaded are not modified', () => {
  S.combine([A, B], { sourceColumn: true });
  assert.strictEqual(A.text, 'name,city\nAna,Lisbon\nBen,Berlin');
});

test('reads a UTF-16 file the way Excel writes one for Arabic', () => {
  const text = '\u0627\u0644\u0627\u0633\u0645';
  const bytes = new Uint8Array(2 + text.length * 2);
  bytes[0] = 0xFF; bytes[1] = 0xFE;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bytes[2 + i * 2] = code & 0xFF;
    bytes[3 + i * 2] = code >> 8;
  }
  const out = S.decodeBytes(bytes);
  assert.strictEqual(out.encoding, 'utf-16le');
  assert.strictEqual(out.text, text);
});

test('still guesses Windows-1256 for a page of Arabic bytes', () => {
  const out = S.decodeBytes(new Uint8Array([0xE3, 0xCD, 0xE3, 0xCF]));
  assert.strictEqual(out.encoding, 'windows-1256');
  assert.strictEqual(out.text, '\u0645\u062D\u0645\u062F');
});

console.log('\n' + passed + ' checks passed');
if (passed !== 29) { console.error('expected 29 checks, ran ' + passed); process.exitCode = 1; }
