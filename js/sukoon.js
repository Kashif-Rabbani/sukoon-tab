// Sukoon (سکون): idle tabs rest, freeing their memory. Click a resting tab to wake it.
// Shared by the background worker (background.js) and the page (Settings → Sukoon → Rest now).
// Settings live in Sukoon Tab's state: sukoonOn, sukoonMinutes, sukoonSites.

export const DEFAULT_MINUTES = 5;

// Never rest these, however idle. tab.audible only catches a tab while it is actually making
// noise, so a silent stretch in a call would otherwise make it eligible.
export const DEFAULT_SITES = [
  'meet.google.com', 'zoom.us', 'teams.microsoft.com', 'teams.live.com',
  'webex.com', 'whereby.com', 'discord.com', 'slack.com',
];

export const SKIP = {
  active: 'active',
  pinned: 'pinned',
  audible: 'playing audio',
  protected: 'protected site',
  discarded: 'already resting',
  notWeb: 'not a web page',
  noTimestamp: 'no timestamp',
  tooRecent: 'recently used',
};

/** "a.com, b.org\nc.net" → ['a.com', 'b.org', 'c.net'] */
export const parseSites = (s) => String(s ?? '').split(/[\s,]+/).map((d) => d.trim().toLowerCase().replace(/^\*?\./, '')).filter(Boolean);

export function isProtected(url, list = DEFAULT_SITES) {
  let host;
  try { host = new URL(url).hostname.toLowerCase(); } catch { return false; }
  return list.some((d) => host === d || host.endsWith(`.${d}`));
}

// When the tab was last finished with. leftAt (when you switched away) beats
// tab.lastAccessed, which is when you switched *to* it and never ticks after.
export function lastUseOf(tab, leftAt) {
  const left = leftAt[tab.id];
  if (typeof left === 'number') return left;
  return typeof tab.lastAccessed === 'number' ? tab.lastAccessed : null;
}

// Pure: null means "rest it", otherwise the reason it was skipped.
export function skipReason(tab, lastUse, now, thresholdMs = DEFAULT_MINUTES * 60_000, sites = DEFAULT_SITES) {
  if (tab.active) return SKIP.active;
  if (tab.pinned) return SKIP.pinned;
  if (tab.audible) return SKIP.audible;
  if (tab.discarded) return SKIP.discarded;
  if (!/^https?:\/\//i.test(tab.url || '')) return SKIP.notWeb;
  if (isProtected(tab.url, sites)) return SKIP.protected;
  if (typeof lastUse !== 'number') return SKIP.noTimestamp;
  if (now - lastUse < thresholdMs) return SKIP.tooRecent;
  return null;
}

/** { on, minutes, sites } from Sukoon Tab's saved settings. */
export async function config() {
  const s = (await chrome.storage.local.get('state')).state?.settings || {};
  return {
    on: s.sukoonOn !== false,
    minutes: Math.max(1, +s.sukoonMinutes || DEFAULT_MINUTES),
    sites: s.sukoonSites == null ? DEFAULT_SITES : parseSites(s.sukoonSites),
  };
}

/** Rest every idle tab now. force: run even with Sukoon switched off. Returns how many rested. */
export async function sweep({ force = false } = {}) {
  const cfg = await config();
  if (!cfg.on && !force) return 0;
  const now = Date.now();
  const { leftAt = {} } = (await chrome.storage.session.get('sukoon')).sukoon || {};
  let rested = 0;
  for (const tab of await chrome.tabs.query({})) {
    if (skipReason(tab, lastUseOf(tab, leftAt), now, cfg.minutes * 60_000, cfg.sites)) continue;
    try { await chrome.tabs.discard(tab.id); rested++; } catch { /* tab went away or can't be discarded */ }
  }
  return rested;
}
