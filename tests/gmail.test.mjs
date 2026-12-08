// node tests/gmail.test.mjs
import assert from 'node:assert/strict';
import { gmailAccounts } from '../js/tabgroups.js';

const t = (id, url, title, extra = {}) => ({ id, url, title, ...extra });
const got = gmailAccounts([
  t(1, 'https://mail.google.com/mail/u/1/#label/x', 'Receipts - work@corp.com - Corp Mail'),
  t(2, 'https://mail.google.com/mail/u/0/#inbox', 'Inbox (1,204) - me@gmail.com - Gmail'),
  t(3, 'https://mail.google.com/mail/u/1/#inbox', 'Inbox (3) - work@corp.com - Corp Mail'),
  t(4, 'https://mail.google.com/mail/u/2/#inbox', 'Inbox - side@gmail.com - Gmail'),
  t(5, 'https://example.com', 'Inbox (9) - nope@x.com'),
]);
assert.deepEqual(got.map((a) => [a.index, a.email, a.unread, a.tab.id]), [
  [0, 'me@gmail.com', 1204, 2],
  [1, 'work@corp.com', 3, 3],
  [2, 'side@gmail.com', 0, 4],
]);
console.log('gmail ok');
