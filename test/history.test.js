import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, costTable, estimateFrom, guessColumns, parseCsv, readTickets } from '../src/domain/history.js';

const CSV = `RO Date,Stock #,VIN,Op Description,Labor Hours,Line Total
11/02/2026,T201,1HGCM82633A004352,"PDR LF door, 2 dings",1.0,$150.00
11/03/2026,T202,,Repair dent LF door and refinish,3.5,"$425.00"
11/04/2026,T203,,LF door dent repair,3,400
11/05/2026,T204,,Driver door dent repair + blend,4,450
11/05/2026,T205,,Front bumper paint scuffs,2,320
11/06/2026,T206,,Full recon detail,4,"1,200.00"
11/06/2026,T207,,Customer pay waived,0,0
`;

test('reads quoted CSV with commas inside cells', () => {
  const rows = parseCsv('a,b\n"x, y","he said ""hi"""\n');
  assert.deepEqual(rows, [['a', 'b'], ['x, y', 'he said "hi"']]);
  assert.deepEqual(parseCsv('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
});

test('finds the columns from common dealer-system headers', () => {
  const c = guessColumns(['RO Date', 'Stock #', 'VIN', 'Op Description', 'Labor Hours', 'Line Total']);
  assert.deepEqual(c, { date: 0, vin: 2, stock: 1, description: 3, panel: null, cost: 5, hours: 4 });
});

test('sorts each line into a panel and a kind of repair', () => {
  assert.deepEqual(classify('PDR LF door, 2 dings'), { panel: 'driver front door', repair: 'pdr' });
  assert.deepEqual(classify('Front bumper paint scuffs'), { panel: 'front bumper', repair: 'paint' });
  assert.deepEqual(classify('Full recon detail'), { panel: null, repair: 'detail' });
});

test('turns tickets into what this store really pays', () => {
  const { tickets, skipped } = readTickets(CSV);
  assert.equal(tickets.length, 6);
  assert.equal(skipped, 1);
  assert.equal(tickets[0].ro_date, '2026-11-02');
  assert.equal(tickets[5].cost, 1200);
  const table = costTable(tickets);
  assert.deepEqual(table['dent|driver front door'], { repair: 'dent', panel: 'driver front door', cost: 425, hours: 3.5, count: 3 });
  const est = estimateFrom(table, 'dent', 'driver front door');
  assert.equal(est.cost, 425);
  assert.match(est.basis, /3 past dent jobs on the driver front door/);
  assert.equal(estimateFrom(table, 'dent', 'hood').cost, 425); // same repair anywhere
  assert.equal(estimateFrom(table, 'crack', 'windshield'), null); // no history yet
});
