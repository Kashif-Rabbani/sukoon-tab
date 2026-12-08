// Background worker: runs Sukoon (js/sukoon.js) once a minute while it's switched on.
import { sweep } from './js/sukoon.js';

const ALARM = 'sukoon';

// { leftAt: {tabId: ts}, activeByWindow: {windowId: tabId} }: survives worker restarts,
// cleared on browser restart.
const load = async () => (await chrome.storage.session.get('sukoon')).sukoon || { leftAt: {}, activeByWindow: {} };
const keep = (s) => chrome.storage.session.set({ sukoon: s });

// Only creates if absent, so waking the worker never resets the countdown.
async function ensureAlarm() {
  if (!(await chrome.alarms.get(ALARM))) await chrome.alarms.create(ALARM, { periodInMinutes: 1 });
}

// Without this, the first tab you switch away from has no leftAt and falls back to lastAccessed.
async function seedActiveTabs() {
  const s = await load();
  for (const tab of await chrome.tabs.query({ active: true })) s.activeByWindow[tab.windowId] = tab.id;
  await keep(s);
}

// The idle clock starts when you leave a tab, not when you opened it.
chrome.tabs.onActivated.addListener(async ({ tabId, windowId }) => {
  const s = await load();
  const previous = s.activeByWindow[windowId];
  if (previous && previous !== tabId) s.leftAt[previous] = Date.now();
  s.activeByWindow[windowId] = tabId;
  delete s.leftAt[tabId];
  await keep(s);
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const s = await load();
  delete s.leftAt[tabId];
  await keep(s);
});

ensureAlarm();
seedActiveTabs();
chrome.runtime.onInstalled.addListener(ensureAlarm);
chrome.runtime.onStartup.addListener(ensureAlarm);
// Memory in use, once a minute for the last hour: the history line on the new tab's stats card.
async function sampleMemory() {
  const m = await chrome.system?.memory?.getInfo().catch(() => null);
  if (!m) return;
  const { memHist = [] } = await chrome.storage.session.get('memHist');
  memHist.push([Date.now(), m.capacity - m.availableCapacity]);
  await chrome.storage.session.set({ memHist: memHist.slice(-60) });
}

chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) { sweep(); sampleMemory(); } });
sampleMemory();
