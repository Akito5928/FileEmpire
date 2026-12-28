import test from 'node:test';
import assert from 'node:assert';
import Real from '7z-wasm';
import { readFileSync } from 'node:fs';
import { sevenZip } from '../src/sevenzip.js';
import { PACK, csvToJson, jsonToCsv } from '../src/formats.js';
const wasmBinary = readFileSync('node_modules/7z-wasm/7zz.wasm'), Z = o => Real({ ...o, wasmBinary });
for (const format of Object.values(PACK)) test('往復 ' + format, async () => {
  const c = await sevenZip(Z, { op: 'create', format, level: 5, files: [{ name: 'a.txt', data: new TextEncoder().encode('hello') }] });
  const name = 'a.' + Object.keys(PACK).find(k => PACK[k] === format);
  const x = await sevenZip(Z, { op: 'extract', files: [{ name, data: c.outputs[0].data }] });
  assert.equal(new TextDecoder().decode(x.outputs[0].data), 'hello');
});
test('CSVとJSON', () => { const csv = 'a,b\n"1,2",x'; assert.equal(jsonToCsv(csvToJson(csv)), csv); });
