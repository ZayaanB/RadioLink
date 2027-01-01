import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { bestRoute, connects } from '../src/routing.ts';
import { lineOfSight } from '../src/sight.ts';

const link = (from, to, distance = 1000) => ({
  from, to, offline: false, sight: { distance, clearance: 1.5, obstruction: 0 },
});
const direct = link('A', 'B');
const relay = [link('A', 'R'), link('R', 'B')];

test('terrain and outages exclude links in both directions', () => {
  const links = [direct, ...relay];
  const outages = new Set();
  assert.deepEqual(bestRoute(links, outages, 'A', 'B'), { path: ['A', 'B'], distance: 1000 });
  links[0] = { ...direct, sight: { ...direct.sight, clearance: -1 } };
  assert.deepEqual(bestRoute(links, outages, 'B', 'A'), { path: ['B', 'R', 'A'], distance: 2000 });
  outages.add('R');
  assert.equal(bestRoute(links, outages, 'A', 'B'), undefined);
  links[0] = direct;
  assert.deepEqual(bestRoute(links, outages, 'A', 'B'), { path: ['A', 'B'], distance: 1000 });
  links[0] = { ...direct, offline: true };
  assert.equal(bestRoute(links, outages, 'A', 'B'), undefined);
  outages.add('A');
  assert.equal(bestRoute([direct], outages, 'A', 'B'), undefined);
});

test('shortest distance takes priority over hops and ties are stable', () => {
  const links = [link('A', 'B', 4000), ...relay, link('A', 'Q'), link('Q', 'B'), link('R', 'Q')];
  const expected = { path: ['A', 'Q', 'B'], distance: 2000 };
  assert.deepEqual(bestRoute(links, new Set(), 'A', 'B'), expected);
  assert.deepEqual(bestRoute(links.reverse(), new Set(), 'A', 'B'), expected);
  assert.deepEqual(bestRoute([...relay, link('A', 'B', 2000)], new Set(), 'A', 'B'),
    { path: ['A', 'B'], distance: 2000 });
  assert.ok(connects(direct, 'B', 'A'));
  assert.equal(bestRoute(relay, new Set(), 'A', 'C'), undefined);
});

test('a ridge blocks the path until both antennas clear it', () => {
  const grid = { width: 3, height: 1, west: 0, east: 0.003, north: 0.001, south: 0 };
  const heights = new Uint16Array([100, 120, 100]);
  const a = { latitude: 0.0005, longitude: 0.0005 };
  const b = { latitude: 0.0005, longitude: 0.0025 };
  const low = lineOfSight(grid, heights, a, b);
  assert.ok(low.clearance < -18.5);
  assert.ok(Math.abs(low.obstruction - low.distance / 2) < 0.01);
  assert.equal(lineOfSight(grid, heights, b, a).clearance, low.clearance);
  a.antennaHeight = b.antennaHeight = 25;
  assert.ok(lineOfSight(grid, heights, a, b).clearance > 4.9);
});

test('the Earth bulge blocks long low links on flat terrain', () => {
  const grid = { width: 3, height: 1, west: 0, east: 0.3, north: 0.001, south: 0 };
  const heights = new Uint16Array([100, 100, 100]);
  const a = { latitude: 0.0005, longitude: 0.05 };
  const b = { latitude: 0.0005, longitude: 0.25 };
  assert.ok(lineOfSight(grid, heights, a, b).clearance < -8);
});

test('the bundled Mount Rainier scenario has a blocked direct link and a clear detour', () => {
  const data = name => readFileSync(new URL('../public/data/' + name, import.meta.url));
  const grid = JSON.parse(data('terrain.json'));
  const { stations, links } = JSON.parse(data('sector.json'));
  const heights = new Uint16Array(data(grid.samples).buffer);
  const site = id => stations.find(s => s.id === id);
  const checked = links.map(l => ({ ...l, sight: lineOfSight(grid, heights, site(l.from), site(l.to)) }));
  assert.ok(checked[0].sight.clearance < -260);
  assert.deepEqual(bestRoute(checked, new Set(), 'A', 'B').path, ['A', 'Relay', 'B']);
  assert.equal(bestRoute(checked, new Set(['Relay']), 'A', 'B'), undefined);
});
