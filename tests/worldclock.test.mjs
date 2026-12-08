// World clock search: cities, countries and abbreviations all find a zone.
import assert from 'node:assert/strict';
globalThis.navigator ??= { language: 'en-US' };
const { findCities } = await import('../js/zones.js');
const top = (q) => findCities(q, [])[0];
assert.deepEqual(top('lahore').slice(0, 2), ['Lahore', 'Asia/Karachi']);
assert.equal(top('pakistan')[1], 'Asia/Karachi');
assert.equal(top('pst')[1], 'America/Los_Angeles');
assert.equal(top('barcelona')[1], 'Europe/Madrid');
assert.equal(top('uk')[1], 'Europe/London');
assert.equal(top('utc')[1], 'UTC');
assert.equal(top('kyiv')[0], 'Kyiv');
assert.ok(findCities('united states', []).length === 8);
assert.equal(findCities('kolkata', []).filter((c) => c[0] === 'Kolkata').length, 1);
assert.ok(!findCities('lahore', ['Asia/Karachi']).length || findCities('lahore', ['Asia/Karachi'])[0][0] !== 'Lahore');
console.log('worldclock ok');
