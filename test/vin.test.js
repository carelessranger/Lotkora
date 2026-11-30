import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDigit, checkVin, cleanVin, modelYear } from '../src/domain/vin.js';

test('cleans typed and scanned VINs; I, O and Q read as the digits meant', () => {
  assert.equal(cleanVin(' 1hgcm-82633 a004352 '), '1HGCM82633A004352');
  assert.equal(cleanVin('1HGCM8263OA004352'), '1HGCM82630A004352');
});

test('the check digit catches a misread character', () => {
  assert.equal(checkDigit('1HGCM82633A004352'), '3');
  assert.deepEqual(checkVin('1HGCM82633A004352'), { ok: true, vin: '1HGCM82633A004352', why: null });
  const bad = checkVin('1HGCM82633A004353');
  assert.equal(bad.ok, false);
  assert.equal(bad.warning, true);
  assert.match(checkVin('1HGCM8263').why, /17 characters/);
});

test('model year from the VIN', () => {
  assert.equal(modelYear('1HGCM82633A004352'), 2003);
  assert.equal(modelYear('5UXWX7C5XBA000000'), 2011);
  assert.equal(modelYear('KNDJ23AU5N7000000'), 2022);
});
