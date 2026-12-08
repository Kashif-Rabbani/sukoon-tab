// node tests/dups.test.mjs
import assert from 'node:assert/strict';
import { pageKey, findDuplicates } from '../js/tabgroups.js';

assert.equal(pageKey('https://a.com/x/?utm_source=t&b=2&a=1#top'), pageKey('https://a.com/x?a=1&b=2'));
assert.notEqual(pageKey('https://a.com/x?id=1'), pageKey('https://a.com/x?id=2'));
assert.equal(pageKey('chrome://newtab/'), null);

const t = (id, url, extra = {}) => ({ id, url, lastAccessed: id, ...extra });
const d = findDuplicates([
  t(1, 'https://github.com/pulls', { discarded: true }),
  t(2, 'https://github.com/pulls#x'),
  t(3, 'https://github.com/pulls/', { discarded: true, lastAccessed: 99 }),
  t(4, 'https://docs.google.com/d/1', { active: true }),
  t(5, 'https://docs.google.com/d/1?utm_medium=mail'),
  t(6, 'https://only.once.com'),
  t(7, 'chrome://newtab'), t(8, 'chrome://newtab'),
]);
assert.deepEqual(d.map((x) => [x.keep.id, x.extras.map((e) => e.id)]), [[2, [3, 1]], [4, [5]]]);
console.log('dups ok');
