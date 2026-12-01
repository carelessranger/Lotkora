import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carTagUrl, readScan } from '../src/domain/scan.js';

test('reads VIN barcodes, including the leading I on imports', () => {
  assert.deepEqual(readScan('1HGCM82633A004352'), { kind: 'vin', vin: '1HGCM82633A004352', warning: null });
  assert.deepEqual(readScan('I1HGCM82633A004352'), { kind: 'vin', vin: '1HGCM82633A004352', warning: null });
});

test('reads Lotkora car tags and stock stickers', () => {
  const id = '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90';
  assert.deepEqual(readScan(carTagUrl(id)), { kind: 'car', id });
  assert.deepEqual(readScan('t2041a'), { kind: 'stock', stock: 'T2041A' });
  assert.equal(readScan('https://example.com/anything?x=1'), null);
  assert.equal(readScan(''), null);
});
