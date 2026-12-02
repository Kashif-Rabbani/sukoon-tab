// Gmail accounts: every Gmail account signed in on this browser, in Gmail's own order (/u/0, /u/1,
// …). Click one to open its inbox.
//
// Found through Gmail's inbox feed (mail.google.com/mail/u/N/feed/atom), read with the browser's
// own Gmail sign-in: it says which email is signed in at each number. BetterTab asks /u/0, /u/1,
// … until a number isn't signed in. No password or token is involved, and the list is kept only
// on this computer ('gacc:list', left out of backups).
import * as store from './store.js';
import { note } from './quiet-errors.js';

const CACHE = 'gacc:list';
const MAX = 10;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

async function readSlot(u) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`https://mail.google.com/mail/u/${u}/feed/atom`, { credentials: 'include', cache: 'no-store', signal: ctrl.signal });
    if (!r.ok) return null;
    const xml = await r.text();
    // <title>Gmail - Inbox for name@gmail.com</title>
    const email = ((xml.match(/<title>([^<]*)<\/title>/) || [])[1]?.match(EMAIL) || xml.match(EMAIL) || [])[0];
    if (!email) return null;
    return { index: u, email };
  } finally {
    clearTimeout(t);
  }
}

/** [{ index, email }] in /u/N order. Throws when Gmail can't be reached at all. */
export async function fetchGoogleAccounts() {
  const list = [];
  for (let u = 0; u < MAX; u++) {
    const acc = await readSlot(u);
    // a number past the last account isn't signed in (or Gmail sends it back to /u/0)
    if (!acc || list.some((a) => a.email.toLowerCase() === acc.email.toLowerCase())) break;
    list.push(acc);
  }
  await store.set({ [CACHE]: list });
  return list;
}

/** The last list straight away (fresh: false), or a fresh one, falling back to the last. */
export async function loadGoogleAccounts({ fresh = true } = {}) {
  const cached = (await store.get(CACHE))[CACHE] || [];
  if (!fresh) return cached;
  try { return await fetchGoogleAccounts(); } catch (e) { note('Gmail accounts not readable right now', e); return cached; }
}

// Opened by the account's number, like Gmail's own addresses.
const SERVICES = {
  gmail: { label: 'Gmail', url: (u) => `https://mail.google.com/mail/u/${u}/#inbox` },
  drive: { label: 'Drive', url: (u) => `https://drive.google.com/drive/u/${u}/my-drive` },
  calendar: { label: 'Calendar', url: (u) => `https://calendar.google.com/calendar/u/${u}/r` },
  account: { label: 'Account', url: (u) => `https://myaccount.google.com/u/${u}/` },
};

// Gmail's four-colour M
const GMAIL = '<svg viewBox="0 0 48 36" aria-hidden="true"><path fill="#4285f4" d="M3.3 36h7.6V17.5L0 9.4v23.3C0 34.5 1.5 36 3.3 36z"/><path fill="#34a853" d="M37.1 36h7.6c1.8 0 3.3-1.5 3.3-3.3V9.4l-10.9 8.1z"/><path fill="#fbbc04" d="M37.1 3.4v14.1L48 9.4V5c0-4.1-4.6-6.4-7.9-4z"/><path fill="#ea4335" d="M10.9 17.5V3.4L24 13.2l13.1-9.8v14.1L24 27.3z"/><path fill="#c5221f" d="M0 5v4.4l10.9 8.1V3.4L7.9 1C4.6-1.4 0 .9 0 5z"/></svg>';
const X = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';

export const googleWidgets = {
  gaccounts: {
    name: 'Gmail accounts',
    description: 'Every Gmail account signed in on this browser. Click one to open its inbox.',
    icon: GMAIL,
    theme: {}, // its own look ("Default"): white, like Gmail
    hideName: true, // it has its own heading with the Gmail logo
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ open: 'gmail', hidden: [] }),
    mount(body, w, api) {
      const d = w.data;
      body.innerHTML = `
        <div class="gm">
          <div class="gm-head"><span class="gm-logo">${GMAIL}</span><span class="gm-title">Accounts</span><span class="gm-count"></span></div>
          <ul class="gm-list" aria-label="Gmail accounts"></ul>
          <div class="gm-empty" hidden><p></p><a class="gm-open" target="_blank" rel="noopener" href="https://mail.google.com/mail/u/0/#inbox">Open Gmail</a></div>
        </div>`;
      const list = body.querySelector('.gm-list'), empty = body.querySelector('.gm-empty');
      let all = [];

      function draw(accounts = all) {
        all = accounts;
        const hidden = new Set((d.hidden || []).map((e) => e.toLowerCase()));
        const shown = all.filter((a) => !hidden.has(a.email.toLowerCase()));
        const svc = SERVICES[d.open] || SERVICES.gmail;
        body.querySelector('.gm-count').textContent = shown.length ? String(shown.length) : '';
        empty.hidden = shown.length > 0;
        list.hidden = !shown.length;
        empty.querySelector('p').textContent = all.length
          ? 'All your accounts are hidden. Show them again from Edit.'
          : 'Sign in to Gmail in this browser and your accounts show up here.';
        list.replaceChildren(...shown.map((acc) => {
          const li = document.createElement('li');
          li.className = 'gm-item';
          const a = document.createElement('a');
          a.className = 'gm-row';
          a.href = svc.url(acc.index);
          a.title = `Open ${svc.label} for ${acc.email}`;
          if (d.newTab) { a.target = '_blank'; a.rel = 'noopener'; }
          const [user, domain] = acc.email.split('@');
          a.innerHTML = '<span class="gm-mail"><b></b><span></span></span>';
          a.querySelector('b').textContent = user;
          a.querySelector('.gm-mail span').textContent = '@' + domain;
          // take it off this list (Edit → "Show hidden accounts" brings it back)
          const x = document.createElement('button');
          x.type = 'button';
          x.className = 'gm-x';
          x.innerHTML = X;
          x.title = 'Remove from this list';
          x.setAttribute('aria-label', `Remove ${acc.email} from this list`);
          x.addEventListener('click', () => {
            d.hidden = [...new Set([...(d.hidden || []), acc.email])];
            api.save();
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
              li.animate([{ opacity: 1, height: li.offsetHeight + 'px', marginBottom: '2px' }, { opacity: 0, height: '0px', marginBottom: '0px' }], { duration: 220, easing: 'ease' }).finished.then(() => draw(), () => draw());
            } else draw();
          });
          li.append(a, x);
          return li;
        }));
        api.setCount('');
      }

      // What we had straight away, then a fresh look; again when you come back to the tab and every few minutes.
      const refresh = () => { if (body.isConnected) loadGoogleAccounts().then((l) => { if (body.isConnected) draw(l); }, note); };
      loadGoogleAccounts({ fresh: false }).then((l) => draw(l), note);
      refresh();
      const every = setInterval(() => { if (!body.isConnected) clearInterval(every); else if (!document.hidden) refresh(); }, 5 * 60 * 1000);
      const onVis = () => { if (!body.isConnected) document.removeEventListener('visibilitychange', onVis); else if (!document.hidden) refresh(); };
      document.addEventListener('visibilitychange', onVis);
    },
    settings: (w) => [
      { label: 'Click opens', choice: Object.entries(SERVICES).map(([id, s]) => [id, s.label]), get: () => w.data.open || 'gmail', set: (v) => { w.data.open = v; } },
      { label: 'Open in a new tab', get: () => !!w.data.newTab, set: (v) => { w.data.newTab = v; } },
      { note: 'Accounts show in Gmail’s order. Hover one and press × to remove it from this list (you stay signed in).' },
      { actions: [{ label: 'Show hidden accounts', disabled: () => !(w.data.hidden || []).length, run: () => { w.data.hidden = []; } }] },
    ],
  },
};
