import assert from 'node:assert';
import { skipReason, lastUseOf, SKIP, DEFAULT_MINUTES, parseSites, isProtected } from '../js/sukoon.js';
const T = DEFAULT_MINUTES * 60_000;

const now = Date.now();
const long = now - 30 * 60 * 1000; // arrived 30 min ago
const base = { id: 1, active: false, pinned: false, audible: false, discarded: false, url: 'https://example.com' };

// The fix: a tab you used for 30 min then left 10s ago must NOT be discarded.
const justLeft = { ...base, lastAccessed: long };
assert.equal(lastUseOf(justLeft, { 1: now - 10_000 }), now - 10_000, 'leftAt wins over lastAccessed');
assert.equal(skipReason(justLeft, lastUseOf(justLeft, { 1: now - 10_000 }), now), SKIP.tooRecent, 'long-read tab survives right after you leave it');

// Falls back to lastAccessed when we never saw it deactivate (e.g. after browser restart).
assert.equal(lastUseOf(justLeft, {}), long, 'falls back to lastAccessed');
assert.equal(skipReason(justLeft, lastUseOf(justLeft, {}), now), null, 'stale tab with no leftAt still discards');

const idle = now - T - 1000;
assert.equal(skipReason(base, idle, now), null, 'idle background tab discards');
assert.equal(skipReason({ ...base, active: true }, idle, now), SKIP.active, 'active tab never discards');
assert.equal(skipReason({ ...base, pinned: true }, idle, now), SKIP.pinned, 'pinned tab never discards');
assert.equal(skipReason({ ...base, audible: true }, idle, now), SKIP.audible, 'audible tab never discards');
assert.equal(skipReason({ ...base, discarded: true }, idle, now), SKIP.discarded, 'already-unloaded tab left alone');
assert.equal(skipReason({ ...base, url: 'chrome://extensions' }, idle, now), SKIP.notWeb, 'chrome:// pages skipped');
assert.equal(skipReason(base, null, now), SKIP.noTimestamp, 'missing timestamp is skipped, not crashed');

console.log('all good');

// Meeting tabs must survive even when silent and long-idle.
const stale = now - T - 60_000;
for (const url of [
  'https://meet.google.com/abc-defg-hij',
  'https://us02web.zoom.us/j/123',
  'https://teams.microsoft.com/_#/call',
  'https://app.slack.com/huddle/T1/C2',
]) {
  assert.equal(
    skipReason({ ...base, url, audible: false }, stale, now),
    SKIP.protected,
    `silent idle meeting tab must survive: ${url}`
  );
}
assert.equal(isProtected('https://evil-meet.google.com.attacker.test/x'), false, 'suffix match must not be fooled');
assert.equal(isProtected('https://news.ycombinator.com'), false, 'ordinary sites are not protected');

console.log('meeting guards ok');

// Your own protected list and idle time from Settings.
assert.deepEqual(parseSites(' a.com, *.b.org\nc.net '), ['a.com', 'b.org', 'c.net'], 'site list parses');
assert.equal(skipReason(base, stale, now, T, ['example.com']), SKIP.protected, 'custom protected site survives');
assert.equal(skipReason(base, now - 2 * 60_000, now, 10 * 60_000), SKIP.tooRecent, 'longer idle time is respected');
console.log('settings ok');
