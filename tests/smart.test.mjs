// node tests/smart.test.mjs
import assert from 'node:assert/strict';
import { kindOf, smartGroups } from '../js/smart.js';

const k = (url, title = '') => kindOf({ url, title });
assert.equal(k('https://mail.google.com/mail/u/0/#inbox'), 'mail');
assert.equal(k('https://meet.google.com/abc-defg'), 'meet');
assert.equal(k('https://github.com/pulls'), 'code');
assert.equal(k('https://github.example.com/x', 'Pull request #4 · GitHub'), 'code');
assert.equal(k('https://acme.atlassian.net/browse/X-1'), 'work');
assert.equal(k('https://jira.corp.example/browse/BIZOPS-1', '[BIZOPS-37317] AI Document Hub - Jira'), 'work');
assert.equal(k('https://docs.google.com/spreadsheets/d/1'), 'docs');
assert.equal(k('https://acme.app.box.com/file/1', 'report.pdf | Powered by Box'), 'docs');
assert.equal(k('https://www.google.com/search?q=x'), 'search');
assert.equal(k('https://www.google.com/maps/place/x'), 'travel');
assert.equal(k('https://global.flixbus.com/checkout'), 'travel');
assert.equal(k('https://claude.ai/new'), 'ai');
assert.equal(k('https://github.example.com/settings/tokens', 'Personal Access Tokens'), 'code');
assert.equal(k('https://jira.example.com/browse/X-1', 'Ticket'), 'work');
assert.equal(k('https://mygithubfan.com/', 'Fan page'), 'other');
assert.equal(k('https://example.org/', 'Hello'), 'other');
assert.deepEqual(smartGroups([
  { url: 'chrome://extensions' }, { url: 'https://zoom.us/j/1' }, { url: 'https://mail.google.com/' }, { url: 'https://x.org' },
]).map((g) => [g.title, g.tabs.length]), [['Mail', 1], ['Calls & chat', 1], ['Everything else', 1]]);
console.log('smart ok');

import { appOf, byApp } from '../js/smart.js';
const a = (url) => appOf({ url });
assert.equal(a('https://docs.google.com/document/d/1'), 'Google Docs');
assert.equal(a('https://docs.google.com/spreadsheets/d/1'), 'Google Sheets');
assert.equal(a('https://mail.google.com/mail/u/1/#inbox'), 'Gmail');
assert.equal(a('https://github.com/x/y'), 'GitHub');
assert.equal(a('https://github.example.com/settings'), 'GitHub');
assert.equal(a('https://claude.ai/new'), 'Claude');
assert.equal(a('https://acme.atlassian.net/wiki/spaces/X'), 'Confluence');
assert.equal(a('https://acme.atlassian.net/browse/X-1'), 'Jira');
assert.equal(a('https://acme.app.box.com/file/1'), 'Box');
assert.equal(a('https://global.flixbus.com/checkout'), 'Flixbus');
assert.equal(a('https://www.bbc.co.uk/news'), 'Bbc');
assert.deepEqual(byApp([{ url: 'https://github.com/a' }, { url: 'https://claude.ai' }, { url: 'https://github.com/b' }]).map((g) => [g.name, g.tabs.length]), [['GitHub', 2], ['Claude', 1]]);
console.log('apps ok');

// A site's pages stay together, and a busy unknown site gets its own card.
const g = smartGroups([
  { url: 'https://elevenlabs.io/app' }, { url: 'https://elevenlabs.io/studio' }, { url: 'https://elevenlabs.io/voices' },
  { url: 'https://shop.example.com/a', title: 'Shoes' }, { url: 'https://shop.example.com/cart', title: 'Your cart' }, { url: 'https://shop.example.com/b', title: 'Socks' },
  { url: 'https://one.org' },
]).map((x) => [x.title, x.tabs.length]);
assert.deepEqual(g, [['Shopping', 3], ['Elevenlabs', 3], ['Everything else', 1]]);
assert.equal(appOf({ url: 'https://search.google.com/search-console/performance' }), 'Search Console');
assert.equal(appOf({ url: 'https://play.google.com/console/u/0/developers' }), 'Play Console');
assert.equal(appOf({ url: 'https://www.bing.com/webmasters/home' }), 'Bing Webmaster');
console.log('sites ok');
