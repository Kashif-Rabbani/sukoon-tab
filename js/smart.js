// Smart view: sorts open tabs into kinds (mail, docs, code…) by their address and title.
// Rules only, on this computer: nothing is sent anywhere. First matching kind wins.

const KINDS = [
  { key: 'mail', title: 'Mail', color: 'red', hosts: ['mail.google.com', 'outlook.live.com', 'outlook.office.com', 'outlook.office365.com', 'mail.yahoo.com', 'proton.me', 'mail.proton.me', 'fastmail.com', 'hey.com'] },
  { key: 'meet', title: 'Calls & chat', color: 'green', hosts: ['meet.google.com', 'zoom.us', 'teams.microsoft.com', 'teams.live.com', 'slack.com', 'app.slack.com', 'discord.com', 'web.whatsapp.com', 'web.telegram.org', 'messenger.com', 'webex.com', 'whereby.com', 'chat.google.com'] },
  { key: 'cal', title: 'Calendar', color: 'cyan', hosts: ['calendar.google.com', 'cal.com', 'calendly.com'], paths: [/^outlook\.(live|office)\.com\/calendar/] },
  { key: 'ai', title: 'AI', color: 'purple', hosts: ['chatgpt.com', 'chat.openai.com', 'claude.ai', 'gemini.google.com', 'perplexity.ai', 'copilot.microsoft.com', 'poe.com', 'huggingface.co', 'console.anthropic.com', 'platform.openai.com', 'aistudio.google.com'] },
  { key: 'code', title: 'Code', color: 'grey', hosts: ['github.com', 'gitlab.com', 'bitbucket.org', 'stackoverflow.com', 'npmjs.com', 'pypi.org', 'codepen.io', 'codesandbox.io', 'replit.com', 'vercel.com', 'netlify.com', 'developer.mozilla.org', 'localhost', '127.0.0.1'], paths: [/^(?:[\w-]+\.)*(?:github|gitlab|gitea|bitbucket)\.[\w.-]+\//], words: /\b(github|gitlab|bitbucket|pull request|merge request|stack overflow|api reference|docs?\b.*\bsdk)\b/i },
  { key: 'work', title: 'Projects & tickets', color: 'blue', hosts: ['atlassian.net', 'linear.app', 'notion.so', 'notion.site', 'asana.com', 'trello.com', 'monday.com', 'clickup.com', 'jira.com', 'confluence.com', 'airtable.com', 'miro.com', 'figma.com', 'harvestapp.com'], paths: [/^(?:[\w-]+\.)*(?:jira|confluence|wiki)\.[\w.-]+\//], words: /\b(jira|confluence|sprint|backlog|roadmap)\b/i },
  { key: 'docs', title: 'Docs & files', color: 'yellow', hosts: ['docs.google.com', 'drive.google.com', 'sheets.google.com', 'slides.google.com', 'onedrive.live.com', 'sharepoint.com', 'dropbox.com', 'box.com', 'app.box.com', 'quip.com', 'paper.dropbox.com'], words: /\.(pdf|docx?|xlsx?|pptx?|csv)\b|google (docs|sheets|slides)/i },
  { key: 'watch', title: 'Watch & listen', color: 'pink', hosts: ['youtube.com', 'netflix.com', 'primevideo.com', 'twitch.tv', 'vimeo.com', 'open.spotify.com', 'music.youtube.com', 'music.apple.com', 'soundcloud.com', 'hotstar.com', 'disneyplus.com'] },
  { key: 'social', title: 'Social', color: 'pink', hosts: ['x.com', 'twitter.com', 'facebook.com', 'instagram.com', 'linkedin.com', 'reddit.com', 'threads.net', 'bsky.app', 'mastodon.social', 'tiktok.com', 'pinterest.com'] },
  { key: 'shop', title: 'Shopping', color: 'orange', hosts: ['amazon.com', 'amazon.de', 'amazon.co.uk', 'amazon.in', 'ebay.com', 'etsy.com', 'aliexpress.com', 'ikea.com', 'zalando.de', 'bol.com', 'walmart.com', 'target.com', 'bestbuy.com'], words: /\b(checkout|cart|basket|order)\b/i },
  { key: 'travel', title: 'Travel & maps', color: 'cyan', hosts: ['booking.com', 'airbnb.com', 'expedia.com', 'skyscanner.net', 'kayak.com', 'flixbus.com', 'global.flixbus.com', 'trainline.com', 'maps.google.com', 'tripadvisor.com', 'ryanair.com', 'klm.com', 'bahn.de'], paths: [/^(www\.)?google\.[a-z.]+\/maps/], words: /\b(flight|hotel|travel|trip|bus from|train)\b/i },
  { key: 'news', title: 'News & reading', color: 'green', hosts: ['news.ycombinator.com', 'medium.com', 'substack.com', 'nytimes.com', 'theguardian.com', 'bbc.com', 'bbc.co.uk', 'theverge.com', 'techcrunch.com', 'wikipedia.org', 'arxiv.org', 'dev.to', 'hashnode.com'] },
  { key: 'search', title: 'Searches', color: 'grey', paths: [/^(www\.)?google\.[a-z.]+\/search/, /^(www\.)?bing\.com\/search/, /^duckduckgo\.com\/\?/, /^search\.brave\.com\/search/] },
  { key: 'money', title: 'Banking & money', color: 'green', hosts: ['paypal.com', 'wise.com', 'revolut.com', 'stripe.com', 'n26.com', 'bunq.com'], words: /\b(bank|banking|invoice|payment)\b/i },
];
const OTHER = { key: 'other', title: 'Everything else', color: 'grey' };
export const SMART_KINDS = [...KINDS, OTHER];

const hostMatch = (host, list) => list?.some((d) => host === d || host.endsWith(`.${d}`));

/** Which kind a tab is: 'mail', 'code', … or 'other'. */
export function kindOf(tab) {
  let u;
  try { u = new URL(tab.url || tab.pendingUrl || ''); } catch { return 'other'; }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const hostPath = host + u.pathname + u.search;
  const title = tab.title || '';
  for (const k of KINDS) if (hostMatch(host, k.hosts) || k.paths?.some((re) => re.test(hostPath))) return k.key;
  // Titles catch the rest (a PDF on any site, a Jira on a company domain…)
  for (const k of KINDS) if (k.words?.test(title)) return k.key;
  return 'other';
}

/** Tabs sorted into kinds, in the order above, as group-shaped objects for the board's cards.
 *  A site's pages stay together: the site goes to the kind most of its tabs match. An unknown site
 *  with OWN_CARD or more tabs gets a card of its own instead of joining "Everything else". */
export const OWN_CARD = 3;
export function smartGroups(tabs) {
  const sites = new Map(); // app/site name → tabs
  for (const t of tabs) {
    if (!/^https?:/i.test(t.url || t.pendingUrl || '')) continue; // new tabs, settings pages…
    const a = appOf(t);
    sites.set(a, [...(sites.get(a) || []), t]);
  }
  const by = new Map(), own = [];
  for (const [name, ts] of sites) {
    const votes = new Map();
    for (const t of ts) { const k = kindOf(t); votes.set(k, (votes.get(k) || 0) + 1); }
    const known = [...votes].filter(([k]) => k !== 'other').sort((x, y) => y[1] - x[1]);
    const kind = known[0]?.[0] || 'other';
    if (kind === 'other' && ts.length >= OWN_CARD) { own.push({ id: `smart:site:${name}`, title: name, color: 'grey', smart: true, tabs: ts }); continue; }
    by.set(kind, [...(by.get(kind) || []), ...ts]);
  }
  return [
    ...SMART_KINDS.filter((k) => k.key !== 'other' && by.has(k.key)).map((k) => ({ id: `smart:${k.key}`, title: k.title, color: k.color, smart: true, tabs: by.get(k.key) })),
    ...own,
    ...(by.has('other') ? [{ id: 'smart:other', title: OTHER.title, color: OTHER.color, smart: true, tabs: by.get('other') }] : []),
  ];
}

// Second level: which app or site a tab belongs to, e.g. Google Docs vs Google Sheets, GitHub, Claude.
// [test against "host/path", name]. First match wins; anything else is named after its site.
const APPS = [
  [/^search\.google\.com\/search-console/, 'Search Console'], [/^play\.google\.com\/console/, 'Play Console'],
  [/^analytics\.google\./, 'Google Analytics'], [/^console\.cloud\.google\.|^cloud\.google\./, 'Google Cloud'],
  [/^console\.firebase\.google\./, 'Firebase'], [/^ads\.google\./, 'Google Ads'], [/^bing\.com\/webmasters/, 'Bing Webmaster'],
  [/^appstoreconnect\.apple\.com/, 'App Store Connect'],
  [/^mail\.google\./, 'Gmail'], [/^docs\.google\.[^/]+\/document/, 'Google Docs'], [/^docs\.google\.[^/]+\/spreadsheets/, 'Google Sheets'],
  [/^docs\.google\.[^/]+\/presentation/, 'Google Slides'], [/^docs\.google\.[^/]+\/forms/, 'Google Forms'], [/^drive\.google\./, 'Google Drive'],
  [/^calendar\.google\./, 'Google Calendar'], [/^meet\.google\./, 'Google Meet'], [/^chat\.google\./, 'Google Chat'],
  [/^gemini\.google\.|^aistudio\.google\./, 'Gemini'], [/^(www\.)?google\.[^/]+\/maps/, 'Google Maps'], [/^maps\.google\./, 'Google Maps'],
  [/^(www\.)?google\.[^/]+\/search/, 'Google Search'], [/^(music\.)?youtube\.com|^youtu\.be/, 'YouTube'],
  [/^(?:[\w-]+\.)*github(?:\.[\w-]+)+\/|^github\.com/, 'GitHub'], [/^(?:[\w-]+\.)*gitlab(?:\.[\w-]+)+\//, 'GitLab'],
  [/^claude\.ai|^console\.anthropic\.com/, 'Claude'], [/^chatgpt\.com|^chat\.openai\.com|^platform\.openai\.com/, 'ChatGPT'],
  [/^perplexity\.ai/, 'Perplexity'], [/^copilot\.microsoft\.com/, 'Copilot'],
  [/\.atlassian\.net\/wiki/, 'Confluence'], [/\.atlassian\.net\//, 'Jira'], [/^(?:[\w-]+\.)*jira\./, 'Jira'], [/^(?:[\w-]+\.)*(?:confluence|wiki)\./, 'Confluence'],
  [/^(?:[\w-]+\.)*box\.com/, 'Box'], [/^(?:[\w-]+\.)*zoom\.us/, 'Zoom'], [/^(app\.)?slack\.com|\.slack\.com/, 'Slack'],
  [/^teams\.(microsoft|live)\.com/, 'Teams'], [/^outlook\.(live|office|office365)\.com/, 'Outlook'], [/sharepoint\.com/, 'SharePoint'],
  [/^(www\.)?notion\.(so|site)|\.notion\.site/, 'Notion'], [/^linear\.app/, 'Linear'], [/^(www\.)?figma\.com/, 'Figma'],
  [/\.harvestapp\.com/, 'Harvest'], [/^(www\.)?amazon\./, 'Amazon'], [/^(x|twitter)\.com/, 'X'], [/^(www\.)?linkedin\.com/, 'LinkedIn'],
  [/^(www\.|old\.)?reddit\.com/, 'Reddit'], [/^stackoverflow\.com/, 'Stack Overflow'], [/^news\.ycombinator\.com/, 'Hacker News'],
  [/^(\w+\.)?wikipedia\.org/, 'Wikipedia'], [/^open\.spotify\.com/, 'Spotify'], [/^(www\.)?netflix\.com/, 'Netflix'],
];
// Two-part endings where the site name is the label before them (bbc.co.uk → bbc).
const SLD = /\.(co|com|org|net|ac|gov|edu)\.[a-z]{2}$/;

/** "Google Docs", "GitHub", "Claude"…, or the site's own name ("flixbus.com" → "Flixbus"). */
export function appOf(tab) {
  let u;
  try { u = new URL(tab.url || tab.pendingUrl || ''); } catch { return 'Other'; }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const hostPath = host + u.pathname;
  for (const [re, name] of APPS) if (re.test(hostPath)) return name;
  const parts = host.replace(SLD, '').split('.');
  const label = parts.length > 1 ? parts[parts.length - 2] : parts[0];
  return label ? label[0].toUpperCase() + label.slice(1) : host;
}

/** Tabs split by app, in order of first appearance: [{ name, tabs }]. */
export function byApp(tabs) {
  const m = new Map();
  for (const t of tabs) { const a = appOf(t); m.set(a, [...(m.get(a) || []), t]); }
  return [...m].map(([name, ts]) => ({ name, tabs: ts }));
}
