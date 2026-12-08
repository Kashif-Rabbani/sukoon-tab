// Tab groups: every tab group in every window, as glass cards under the clock (mountTabBoard)
// and as a full-screen view (openTabGroups, the T key). Each tab shows its Sukoon status:
// resting, when it will rest, or why it stays awake. Click a tab to jump to it, × to close it.
// Reads tabs through Chrome's own tabs / tabGroups APIs; nothing leaves this computer.
import { reducedMotion } from './motion.js';
import { config as sukoonConfig, lastUseOf, skipReason, SKIP } from './sukoon.js';
import { smartGroups, byApp } from './smart.js';

const COLORS = {
  grey: '#8f959e', blue: '#5b8def', red: '#e8645a', yellow: '#f2c14e', green: '#4fb477',
  pink: '#ec6fa8', purple: '#a57cf0', cyan: '#4cc3d9', orange: '#f29a4a',
};
const X = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
const EXPAND = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';

export const tabGroupsAvailable = () => !!globalThis.chrome?.tabGroups?.query && !!chrome.tabs?.query;

const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const faviconOf = (url) => {
  const u = new URL(chrome.runtime.getURL('/_favicon/'));
  u.searchParams.set('pageUrl', url || '');
  u.searchParams.set('size', '32');
  return u.href;
};
const mins = (ms) => {
  const m = Math.max(1, Math.round(ms / 60_000));
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`;
};
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const MOON = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M20.2 14.6A8.5 8.5 0 0 1 9.4 3.8a.7.7 0 0 0-.9-.9A9.9 9.9 0 1 0 21.1 15.5a.7.7 0 0 0-.9-.9Z"/></svg>';
const gb = (b) => (b / 2 ** 30).toFixed(b < 10 * 2 ** 30 ? 1 : 0);

/** Gmail accounts from open Gmail tabs' titles ("Inbox (12) - you@x.com - Gmail"). No Gmail access:
 *  only accounts with a tab open show up, and a resting tab shows its count from when it rested. */
export function gmailAccounts(tabs) {
  const byIndex = new Map();
  for (const t of tabs) {
    const m = /^https:\/\/mail\.google\.com\/mail\/u\/(\d+)/.exec(t.url || '');
    if (!m) continue;
    const email = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(t.title || '')?.[0];
    const inbox = /^inbox\b/i.test(t.title || '');
    const unread = inbox ? +(/\(([\d,]+)\)/.exec(t.title)?.[1] || '0').replace(/,/g, '') : null;
    const prev = byIndex.get(m[1]);
    // Prefer the tab that's showing the inbox: its title carries the inbox's unread count.
    if (!prev || (inbox && prev.unread == null)) byIndex.set(m[1], { index: +m[1], email: email || prev?.email || `Account ${m[1]}`, unread, tab: t });
  }
  return [...byIndex.values()].sort((a, b) => a.index - b.index);
}

/** Rest every tab in the list Sukoon would rest if it were idle (skips active, pinned, playing, protected). */
export async function restTabs(tabs, ctx) {
  let n = 0;
  for (const t of tabs) {
    if (skipReason(t, 0, Date.now(), 0, ctx.sites)) continue;
    try { await chrome.tabs.discard(t.id); n++; } catch { /* tab went away or can't be discarded */ }
  }
  return n;
}

const memInfo = () => chrome.system?.memory?.getInfo?.().catch(() => null) ?? Promise.resolve(null);
const memHistory = async () => (await chrome.storage?.session?.get('memHist').catch(() => null))?.memHist || [];
// ponytail: rough average for a loaded tab; Chrome gives extensions no per-tab memory figure.
const TAB_MB = 120;

/** The first card in the row: memory in use (ring + last hour), awake vs resting tabs, Rest idle. */
function statsCard({ m, hist, tabs, ctx, onRest }) {
  const el = document.createElement('article');
  el.className = 'tg-card tb-stats';
  const awake = tabs.filter((t) => !t.discarded).length, resting = tabs.length - awake;
  const used = m ? m.capacity - m.availableCapacity : 0, pct = m ? Math.round((used / m.capacity) * 100) : 0;
  const R = 30, C = 2 * Math.PI * R;
  // Last hour of memory in use, as an area line from 0 to capacity.
  const pts = m ? [...hist.filter(([t]) => Date.now() - t < 3_600_000), [Date.now(), used]] : [];
  let line = '';
  if (pts.length > 1) {
    const t0 = pts[0][0], span = Math.max(1, pts.at(-1)[0] - t0);
    const xy = pts.map(([t, u]) => `${((t - t0) / span * 100).toFixed(1)},${(36 - (u / m.capacity) * 34).toFixed(1)}`);
    line = `<svg class="tb-spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="M0,36L${xy.join('L')}L100,36Z"/><path class="ln" d="M${xy.join('L')}"/></svg>`;
  }
  const mins = Math.round((pts.at(-1)?.[0] - pts[0]?.[0]) / 60_000) || 0;
  el.classList.toggle('high', pct >= 85);
  el.innerHTML = `
    <header class="tg-card-head"><span class="tg-dot"></span><b>This computer</b></header>
    <div class="tb-stats-body">
      ${m ? `<div class="tb-mem-row">
        <svg class="tb-ring" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="${R}" class="bg"/><circle cx="38" cy="38" r="${R}" class="fg" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}"/><text x="38" y="43" text-anchor="middle">${pct}%</text></svg>
        <div class="tb-mem-txt"><b>${gb(used)} GB</b><span>of ${gb(m.capacity)} GB memory in use</span></div>
      </div>
      ${line ? `<div class="tb-hist">${line}<small>Last ${mins < 2 ? 'minute' : `${mins} minutes`}</small></div>` : ''}` : '<p class="tb-note">Memory isn’t available here.</p>'}
      <div class="tb-split" title="${awake} awake, ${resting} resting">
        <i class="aw" style="flex:${awake}"></i><i class="rs" style="flex:${resting}"></i>
      </div>
      <div class="tb-legend"><span class="aw">${awake} awake</span><span class="rs">${resting} resting</span></div>
      <p class="tb-note">${resting ? `Resting tabs free about ${gb(resting * TAB_MB * 2 ** 20)} GB.` : 'No tab is resting yet.'} ${ctx.on ? `Idle tabs rest after ${ctx.minutes} min.` : 'Sukoon is off.'}</p>
      <button type="button" class="tb-rest-all" title="Rest every tab you aren't using, except pinned, playing and protected ones">${MOON}<span>Rest idle tabs</span></button>
    </div>`;
  el.querySelector('.tb-rest-all').addEventListener('click', onRest);
  return el;
}

/** What Sukoon will do with this tab: { key, label }. key styles the row: resting, live, soon, wait, keep. */
/** Same page? URL without #fragment, tracking tags (utm_*, fbclid, gclid…) or a trailing slash. Web pages only. */
export function pageKey(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  u.hash = '';
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|mc_|ref$|ref_src$|si$)/i.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  u.pathname = u.pathname.replace(/\/+$/, '') || '/';
  return u.href;
}

/** Tabs open on the same page, more than once: [{ keep, extras }]. Keeps the tab you're on, else an
 *  awake one, else the one used last; extras are the ones to close. */
export function findDuplicates(tabs) {
  const byPage = new Map();
  for (const t of tabs) {
    const k = pageKey(t.url);
    if (k) byPage.set(k, [...(byPage.get(k) || []), t]);
  }
  const rank = (t) => (t.active ? 4 : 0) + (t.pinned ? 2 : 0) + (t.discarded ? 0 : 1);
  return [...byPage.values()].filter((ts) => ts.length > 1).map((ts) => {
    const [keep, ...extras] = [...ts].sort((a, b) => rank(b) - rank(a) || (b.lastAccessed || 0) - (a.lastAccessed || 0));
    return { keep, extras };
  });
}

// Status icons (12px, currentColor). The words go in the tooltip.
const svg = (d, fill = false) => `<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"'} d="${d}"/></svg>`;
const ST_ICON = {
  resting: svg('M20.2 14.6A8.5 8.5 0 0 1 9.4 3.8a.7.7 0 0 0-.9-.9A9.9 9.9 0 1 0 21.1 15.5a.7.7 0 0 0-.9-.9Z', true),
  open: svg('M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z', true),
  playing: svg('M4 9v6h4l5 4V5L8 9H4Zm12.5-.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12'),
  soon: svg('M7 3h10M7 21h10M8 3v3.5a4 4 0 0 0 1.6 3.2L12 12l2.4-2.3A4 4 0 0 0 16 6.5V3M8 21v-3.5a4 4 0 0 1 1.6-3.2L12 12l2.4 2.3a4 4 0 0 1 1.6 3.2V21'),
  wait: svg('M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z'),
  pinned: svg('M9 4h6l-1 6 3 3H7l3-3-1-6Zm3 9v7'),
  awake: svg('M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Z'),
  dup: svg('M9 9h10v10H9zM5 15V5h10'),
};

/** { key, label, icon, short }: key styles the row; icon + short (a number, if any) show; label is the tooltip. */
export function statusOf(tab, ctx) {
  const st = (key, label, icon, short = '') => ({ key, label, icon: ST_ICON[icon] || '', short });
  if (ctx.dupIds?.has(tab.id)) return st('dup', 'Duplicate: another tab has this page open', 'dup');
  if (tab.discarded) return st('resting', 'Resting: click to wake it', 'resting');
  if (tab.active) return st('live', 'Open now', 'open');
  if (tab.audible) return st('live', 'Playing', 'playing');
  const last = lastUseOf(tab, ctx.leftAt);
  if (!ctx.on) return typeof last === 'number' ? st('wait', `Idle for ${mins(ctx.now - last)}`, '', mins(ctx.now - last)) : st('wait', '', '');
  const why = skipReason(tab, last, ctx.now, ctx.minutes * 60_000, ctx.sites);
  if (why === null) return st('soon', 'Rests at the next check', 'soon');
  if (why === SKIP.tooRecent) { const m = mins(ctx.minutes * 60_000 - (ctx.now - last)); return st('wait', `Rests in ${m}`, 'wait', m); }
  if (why === SKIP.pinned) return st('keep', 'Pinned: never rests', 'pinned');
  if (why === SKIP.protected) return st('keep', 'Kept awake (Sukoon’s Never rest list)', 'awake');
  return st('wait', '', '');
}

/** Groups in window then tab-strip order, the loose tabs, and what statusOf needs. */
async function collect() {
  const [groups, tabs, cfg, sess] = await Promise.all([
    chrome.tabGroups.query({}), chrome.tabs.query({}),
    sukoonConfig().catch(() => ({ on: false })),
    chrome.storage?.session?.get('sukoon').catch(() => ({})),
  ]);
  const byId = new Map(groups.map((g) => [g.id, { ...g, tabs: [] }]));
  const loose = { id: -1, title: 'Not in a group', color: null, tabs: [] };
  tabs.sort((a, b) => a.windowId - b.windowId || a.index - b.index);
  for (const t of tabs) (byId.get(t.groupId) || loose).tabs.push(t);
  const ordered = [...byId.values()].filter((g) => g.tabs.length)
    .sort((a, b) => a.windowId - b.windowId || a.tabs[0].index - b.tabs[0].index);
  const ctx = { ...cfg, leftAt: sess?.sukoon?.leftAt || {}, now: Date.now() };
  ctx.sites ||= [];
  return { groups: ordered, loose, tabs, ctx };
}

const matcher = (q) => (t) => !q || (t.title || '').toLowerCase().includes(q) || (t.url || '').toLowerCase().includes(q);

function empty(q) {
  const p = document.createElement('p');
  p.className = 'tg-empty';
  p.textContent = q ? 'No tab matches that.' : 'No tab groups yet. Right-click a tab and choose “Add tab to group”.';
  return p;
}

function card(g, tabs, ctx) {
  const el = document.createElement('article');
  el.className = 'tg-card';
  el.style.setProperty('--gc', COLORS[g.color] || 'rgba(255,255,255,.35)');
  el.innerHTML = `<header class="tg-card-head"><span class="tg-dot"></span><b></b><small></small><button type="button" class="tg-rest" title="Rest this group's tabs" aria-label="Rest this group's tabs">${MOON}</button></header><ul class="tg-tabs"></ul>`;
  const rest = el.querySelector('.tg-rest');
  const restable = g.tabs.filter((t) => !skipReason(t, 0, ctx.now, 0, ctx.sites));
  rest.hidden = !restable.length;
  rest.addEventListener('click', () => restTabs(restable, ctx));
  if (g.smart && g.tabs.length > 1) {
    const mk = document.createElement('button');
    mk.type = 'button';
    mk.className = 'tg-rest tg-mkgroup';
    mk.title = `Put these ${g.tabs.length} tabs in a Chrome tab group called “${g.title}”`;
    mk.setAttribute('aria-label', mk.title);
    mk.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M3 10.5h18M12 13v5M9.5 15.5h5"/></g></svg>';
    mk.addEventListener('click', () => groupInChrome(g));
    rest.before(mk);
  }
  el.querySelector('b').textContent = g.title || (g.id === -1 ? 'Not in a group' : 'Unnamed group');
  const resting = g.tabs.filter((t) => t.discarded).length;
  const small = el.querySelector('small');
  small.textContent = resting ? `${g.tabs.length} · ${resting} resting` : String(g.tabs.length);
  small.title = `${plural(g.tabs.length, 'tab')}${resting ? `, ${resting} resting` : ''}`;
  const ul = el.querySelector('ul');
  // Smart cards go one level deeper: tabs under their app (Google Docs, GitHub, Claude…) when there's more than one.
  // Only an app with 2+ tabs gets a heading; single tabs come first as plain rows (their icon says the site).
  const apps = g.smart ? byApp(tabs) : [];
  const sections = apps.length > 1
    ? [{ name: null, tabs: apps.filter((x) => x.tabs.length === 1).flatMap((x) => x.tabs) }, ...apps.filter((x) => x.tabs.length > 1)]
    : [{ name: null, tabs }];
  for (const sec of sections) {
    if (sec.name) {
      const h = document.createElement('li');
      h.className = 'tg-sub';
      h.innerHTML = `<img alt=""><span class="tg-sub-n"></span><small></small><button type="button" class="tg-x" title="Close all of these">${X}</button>`;
      h.querySelector('img').src = faviconOf(sec.tabs[0].url);
      h.querySelector('.tg-sub-n').textContent = sec.name;
      h.querySelector('small').textContent = sec.tabs.length;
      const x = h.querySelector('.tg-x');
      x.setAttribute('aria-label', `Close all ${plural(sec.tabs.length, `${sec.name} tab`)}`);
      x.title = x.getAttribute('aria-label');
      x.addEventListener('click', () => {
        let n = h.nextElementSibling;
        while (n && !n.classList.contains('tg-sub')) { const next = n.nextElementSibling; n.remove(); n = next; }
        h.remove();
        chrome.tabs.remove(sec.tabs.map((t) => t.id)).catch(() => {});
      });
      ul.append(h);
    }
    for (const t of sec.tabs) ul.append(tabRow(t, ctx, !!sec.name));
  }
  return el;
}

function tabRow(t, ctx, nested) {
  {
    const st = statusOf(t, ctx);
    const li = document.createElement('li');
    li.className = `st-${st.key}`;
    li.innerHTML = `<button type="button" class="tg-tab"><img alt=""><span class="tg-t"></span><span class="tg-s"></span></button><button type="button" class="tg-x" aria-label="Close tab" title="Close tab">${X}</button>`;
    li.querySelector('img').src = faviconOf(t.url);
    li.querySelector('.tg-t').textContent = t.title || hostOf(t.url) || t.url;
    const sEl = li.querySelector('.tg-s');
    sEl.innerHTML = st.icon;
    if (st.short) sEl.append(st.short);
    sEl.title = st.label;
    const b = li.querySelector('.tg-tab');
    b.title = `${t.title || ''}\n${hostOf(t.url)}${st.key === 'resting' ? '\nResting: click to wake it' : ''}`;
    b.addEventListener('click', async () => {
      await chrome.tabs.update(t.id, { active: true });
      await chrome.windows.update(t.windowId, { focused: true });
    });
    li.querySelector('.tg-x').addEventListener('click', () => { li.remove(); chrome.tabs.remove(t.id).catch(() => {}); });
    if (nested) li.classList.add('nested');
    return li;
  }
}

/** A smart card → a real Chrome tab group, in the window of its first tab. */
async function groupInChrome(g) {
  const ids = g.tabs.filter((t) => !t.pinned).map((t) => t.id);
  if (!ids.length) return;
  const windowId = g.tabs[0].windowId;
  try {
    const groupId = await chrome.tabs.group({ tabIds: ids, createProperties: { windowId } });
    await chrome.tabGroups.update(groupId, { title: g.title, color: g.color });
  } catch { /* a tab went away meanwhile */ }
}

/** Re-render on tab changes, and every 30 s for the "Rests in" countdowns. Returns stop(). */
function live(render) {
  let t = 0;
  const later = () => { clearTimeout(t); t = setTimeout(render, 120); };
  const events = [chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onUpdated, chrome.tabs.onMoved,
    chrome.tabs.onAttached, chrome.tabs.onDetached, chrome.tabGroups.onCreated, chrome.tabGroups.onUpdated,
    chrome.tabGroups.onRemoved, chrome.tabGroups.onMoved];
  for (const ev of events) ev.addListener(later);
  const tick = setInterval(() => { if (!document.hidden) render(); }, 30_000);
  const onVis = () => { if (!document.hidden) render(); };
  document.addEventListener('visibilitychange', onVis);
  return () => {
    for (const ev of events) ev.removeListener(later);
    clearInterval(tick);
    document.removeEventListener('visibilitychange', onVis);
  };
}

/** The "This computer" widget: memory, awake vs resting tabs, Rest idle tabs. Refreshes every 30 s
 *  and on tab changes while it's on the page. */
export function mountComputerWidget(body) {
  if (!tabGroupsAvailable()) { body.innerHTML = '<p class="tb-note">Open Sukoon Tab as your new tab to see this.</p>'; return; }
  let stop = () => {}, shown = false;
  const render = async () => {
    if (body.isConnected) shown = true;
    else if (shown) return stop(); // the widget was removed
    const [{ tabs, ctx }, m, hist] = await Promise.all([collect(), memInfo(), memHistory()]);
    const card = statsCard({ m, hist, tabs, ctx, onRest: () => restTabs(tabs, ctx).then(render) });
    const inner = card.querySelector('.tb-stats-body');
    body.classList.add('tb-stats-w');
    body.classList.toggle('high', card.classList.contains('high'));
    body.replaceChildren(inner);
  };
  stop = live(render);
  render();
}

/** Fit cards into as few columns as possible: short groups stack under each other as long as the
 *  stack is no taller than the tallest card, then the columns share the board's width. When that
 *  still needs more columns than fit, cards go to the shortest column (plain masonry). */
export function columnsFor(heights, maxCols, gap = 12) {
  const tallest = Math.max(...heights);
  const cols = [];
  for (const [i, h] of heights.entries()) {
    const c = cols.find((col) => col.h + gap + h <= tallest + 1);
    if (c) { c.items.push(i); c.h += gap + h; } else cols.push({ h, items: [i] });
  }
  if (cols.length <= maxCols) return cols.map((c) => c.items);
  const out = Array.from({ length: maxCols }, () => ({ h: -gap, items: [] }));
  for (const [i, h] of heights.entries()) {
    const c = out.reduce((a, b) => (b.h < a.h ? b : a));
    c.items.push(i); c.h += gap + h;
  }
  return out.map((c) => c.items);
}

const MIN_W = 270, MAX_W = 440, GAP = 12;
function pack(row, cards) {
  // Keep the board's own order across re-packs (on resize the cards come back in column order).
  cards.forEach((c, i) => { c.dataset.i ??= String(i); });
  cards.sort((a, b) => a.dataset.i - b.dataset.i);
  const width = row.clientWidth - 8;
  const maxCols = Math.max(1, Math.floor((width + GAP) / (MIN_W + GAP)));
  // Measure at the narrowest width: titles are one line, so a card's height doesn't depend on its width.
  const probe = document.createElement('div');
  probe.className = 'tb-col';
  probe.style.width = `${MIN_W}px`;
  row.replaceChildren(probe);
  const heights = cards.map((c) => { probe.replaceChildren(c); return c.offsetHeight; });
  const cols = columnsFor(heights, maxCols, GAP);
  const w = Math.min(MAX_W, Math.floor((width - GAP * (cols.length - 1)) / cols.length));
  row.style.setProperty('--col-w', `${w}px`);
  row.replaceChildren(...cols.map((items) => {
    const col = document.createElement('div');
    col.className = 'tb-col';
    col.append(...items.map((i) => cards[i]));
    return col;
  }));
}

/** The board under the clock: a grid of group cards that scrolls down, a filter, and a button for the full view. */
export function mountTabBoard(root) {
  root.innerHTML = `
    <header class="tb-head">
      <div class="s-seg tb-view" role="tablist" aria-label="View">
        <button type="button" role="tab" data-view="groups">Tab groups</button>
        <button type="button" role="tab" data-view="smart" title="Your tabs sorted by kind: mail, docs, code, calls…">Smart</button>
      </div>
      <span class="tb-sum"></span>
      <input class="tb-filter" type="search" placeholder="Filter tabs" aria-label="Filter tabs" spellcheck="false">
      <button type="button" class="tb-more" title="All tab groups (T)" aria-label="All tab groups">${EXPAND}</button>
    </header>
    <div class="tb-mail" hidden></div>
    <div class="tb-dups" hidden></div>
    <div class="tb-row"></div>`;
  const mail = root.querySelector('.tb-mail');
  const dupsEl = root.querySelector('.tb-dups');
  const row = root.querySelector('.tb-row');
  const sum = root.querySelector('.tb-sum');
  const filter = root.querySelector('.tb-filter');
  // Tab groups (Chrome's own) or Smart (sorted by kind, see smart.js). Remembered on this computer.
  let view = localStorage.getItem('tb:view') === 'smart' ? 'smart' : 'groups';
  const viewBtns = root.querySelectorAll('.tb-view button');
  const showView = () => viewBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.view === view)));
  viewBtns.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.view === view) return;
    view = b.dataset.view;
    localStorage.setItem('tb:view', view);
    showView();
    render();
  }));
  showView();
  root.querySelector('.tb-more').addEventListener('click', openTabGroups);

  // Hover a card that scrolls: after a moment it lifts out and grows upward to show every tab,
  // × on each row. While it's open the board doesn't re-render under you; it catches up after.
  let open = null, hoverT = 0, dirty = false;
  const expand = (card) => {
    const list = card.querySelector('.tg-tabs');
    if (open || !card.isConnected || list.scrollHeight <= list.clientHeight + 2) return;
    const r = card.getBoundingClientRect();
    const ph = document.createElement('div');
    ph.className = 'tg-ph';
    ph.style.height = `${r.height}px`;
    card.replaceWith(ph);
    const maxH = Math.max(r.height, r.bottom - 72);
    Object.assign(card.style, { left: `${r.left}px`, width: `${r.width}px`, bottom: `${innerHeight - r.bottom}px`, maxHeight: `${maxH}px`, height: 'auto' });
    card.classList.add('tg-float');
    document.body.append(card);
    // Grow upward from its own height to the height its tabs need (its foot stays put).
    const full = Math.min(card.offsetHeight, maxH);
    card.style.height = `${r.height}px`;
    card.offsetHeight; // start from here
    card.classList.add('tg-grow');
    card.style.height = `${full}px`;
    open = { card, ph, h: r.height };
    card.addEventListener('mouseleave', collapse, { once: true });
  };
  const collapse = () => {
    if (!open) return;
    const { card, ph, h } = open;
    open = null;
    const settle = () => {
      if (card.classList.contains('tg-float') === false) return;
      card.classList.remove('tg-float', 'tg-grow', 'tg-shrink');
      for (const k of ['left', 'width', 'bottom', 'maxHeight', 'height']) card.style[k] = '';
      if (ph.isConnected) ph.replaceWith(card); else card.remove();
      if (dirty) { dirty = false; render(); }
    };
    if (reducedMotion()) return settle();
    // Shrink back down to its place on the board, then drop in.
    card.classList.add('tg-shrink');
    card.style.height = `${h}px`;
    const onEnd = (e) => { if (e.propertyName === 'height') { card.removeEventListener('transitionend', onEnd); settle(); } };
    card.addEventListener('transitionend', onEnd);
    setTimeout(settle, 320);
  };
  row.addEventListener('mouseover', (e) => {
    const card = e.target.closest('.tg-card');
    clearTimeout(hoverT);
    if (card) hoverT = setTimeout(() => expand(card), 280);
  });
  row.addEventListener('mouseleave', () => clearTimeout(hoverT));

  const render = async () => {
    if (open) { dirty = true; return; }
    const { groups, loose, tabs, ctx } = await collect();
    const accounts = gmailAccounts(tabs);
    // Duplicates: a bar naming them, and one button that closes every extra copy.
    const dups = findDuplicates(tabs);
    const extras = dups.flatMap((d) => d.extras);
    ctx.dupIds = new Set(extras.map((t) => t.id));
    dupsEl.hidden = !extras.length;
    if (extras.length) {
      dupsEl.innerHTML = `<span class="tb-dups-t"></span><span class="tb-dups-list"></span><button type="button" class="tb-dups-x"></button>`;
      dupsEl.querySelector('.tb-dups-t').textContent = `${plural(extras.length, 'duplicate tab')} open`;
      dupsEl.querySelector('.tb-dups-list').textContent = dups.slice(0, 4)
        .map((d) => `${(d.keep.title || hostOf(d.keep.url)).slice(0, 40)} ×${d.extras.length + 1}`).join(', ') + (dups.length > 4 ? ` and ${dups.length - 4} more` : '');
      dupsEl.querySelector('.tb-dups-list').title = dups.map((d) => `${d.keep.title || d.keep.url} ×${d.extras.length + 1}`).join('\n');
      const x = dupsEl.querySelector('.tb-dups-x');
      x.textContent = `Close ${plural(extras.length, 'duplicate')}`;
      x.title = 'Keeps one tab of each page: the one you’re on, or the awake one';
      x.addEventListener('click', () => chrome.tabs.remove(extras.map((t) => t.id)).catch(() => {}));
    }
    mail.hidden = !accounts.length;
    mail.replaceChildren(...accounts.map((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tb-acct${a.tab.discarded ? ' resting' : ''}`;
      b.innerHTML = '<span class="tb-av"></span><span class="tb-em"></span><span class="tb-n"></span>';
      b.querySelector('.tb-av').textContent = a.email[0].toUpperCase();
      b.querySelector('.tb-em').textContent = a.email;
      b.querySelector('.tb-n').textContent = a.unread ? a.unread.toLocaleString() : '';
      b.title = `${a.email}${a.unread != null ? `: ${a.unread} unread in Inbox` : ''}${a.tab.discarded ? ' (when it last loaded)' : ''}`;
      b.addEventListener('click', async () => {
        await chrome.tabs.update(a.tab.id, { active: true });
        await chrome.windows.update(a.tab.windowId, { focused: true });
      });
      return b;
    }));
    const q = filter.value.trim().toLowerCase();
    const match = matcher(q);
    const shown = (view === 'smart' ? smartGroups(tabs) : loose.tabs.length ? [...groups, loose] : groups)
      .map((g) => ({ g, tabs: g.tabs.filter(match) })).filter(({ tabs: ts }) => ts.length);
    const resting = tabs.filter((t) => t.discarded).length;
    sum.textContent = `${view === 'smart' ? plural(shown.length, 'kind') : plural(groups.length, 'group')}, ${plural(tabs.length, 'tab')}${resting ? `, ${resting} resting` : ''}${ctx.on ? '' : '. Sukoon is off'}`;
    const top = row.scrollTop;
    root.hidden = false;
    if (shown.length) pack(row, shown.map(({ g, tabs: ts }) => card(g, ts, ctx)));
    else row.replaceChildren(empty(q));
    row.scrollTop = top;
  };
  filter.addEventListener('input', render);
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { collapse(); if (row.querySelector('.tg-card')) pack(row, [...row.querySelectorAll('.tg-card')]); }, 150); });
  live(render);
  return render();
}

let overlay = null;

export function openTabGroups() {
  if (overlay || !tabGroupsAvailable()) return;
  overlay = document.createElement('div');
  overlay.className = 'tg-overlay';
  overlay.innerHTML = `
    <div class="tg-scrim"></div>
    <section class="tg-panel" role="dialog" aria-modal="true" aria-label="Tab groups">
      <header class="tg-head">
        <h2>Tab groups</h2>
        <input class="tg-filter" type="search" placeholder="Filter tabs" aria-label="Filter tabs" spellcheck="false">
        <label class="tg-loose"><input type="checkbox" checked> Ungrouped</label>
        <button type="button" class="tg-close" aria-label="Close">${X}</button>
      </header>
      <div class="tg-grid"></div>
    </section>`;
  document.body.append(overlay);
  const grid = overlay.querySelector('.tg-grid');
  const filter = overlay.querySelector('.tg-filter');
  const looseBox = overlay.querySelector('.tg-loose input');

  const render = async () => {
    const { groups, loose, ctx } = await collect();
    if (!overlay) return;
    const q = filter.value.trim().toLowerCase();
    const match = matcher(q);
    const shown = (looseBox.checked ? [...groups, loose] : groups)
      .map((g) => ({ g, tabs: g.tabs.filter(match) })).filter(({ tabs }) => tabs.length);
    grid.replaceChildren(...shown.map(({ g, tabs }) => card(g, tabs, ctx)));
    if (!shown.length) grid.append(empty(q));
  };
  const stop = live(render);

  const close = () => {
    if (!overlay) return;
    stop();
    removeEventListener('keydown', onKey, true);
    const el = overlay;
    overlay = null;
    el.classList.remove('in');
    setTimeout(() => el.remove(), reducedMotion() ? 0 : 300);
  };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  addEventListener('keydown', onKey, true);
  overlay.querySelector('.tg-scrim').addEventListener('click', close);
  overlay.querySelector('.tg-close').addEventListener('click', close);
  filter.addEventListener('input', render);
  looseBox.addEventListener('change', render);

  render().then(() => {
    requestAnimationFrame(() => overlay?.classList.add('in'));
    filter.focus();
  });
}
