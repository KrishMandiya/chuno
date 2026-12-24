/* THROWAWAY test code for phase 3. */
const API = 'https://youtube.googleapis.com/youtube/v3/';
const CH = [
  ['AI', 'campusx-official', 'CampusX', 1, 1], ['AI', 'KrishNaikHindi', 'Krish Naik Hindi', 1, 1], ['AI', 'IBMTechnology', 'IBM Technology'], ['AI', 'TinaHuang1', 'Tina Huang'], ['AI', 'nicksaraev', 'Nick Saraev'],
  ['Content', 'controlz98', 'CONTROL Z', 1], ['Content', 'UC7dKJvQ1e5LN7i3cOxpkS3Q', 'Devesh Sharma', 1], ['Content', 'decodingyt', 'DecodingYT', 1, 1], ['Content', 'abhaypsrajawat', 'Abhay PS Rajawat', 1], ['Content', 'intellectualindies', 'Sahil Khanna', 1], ['Content', 'hgandotra', 'HimanshuG', 1], ['Content', 'wemakecreators', 'We Make Creators', 1], ['Content', 'StudioBinder', 'StudioBinder'], ['Content', 'ThinkMediaTV', 'Think Media'], ['Content', 'FilmBooth', 'Film Booth'], ['Content', 'LessonsfromtheScreenplay', 'Lessons from the Screenplay'],
  ['AI/ML', 'krishnaik06', 'Krish Naik'], ['AI/ML', 'statquest', 'StatQuest'], ['AI/ML', '3blue1brown', '3Blue1Brown'], ['AI/ML', 'AndrejKarpathy', 'Andrej Karpathy'], ['AI/ML', 'Deeplearningai', 'DeepLearning.AI'],
  ['Programming', 'CodeWithHarry', 'CodeWithHarry', 1], ['Programming', 'piyushgargdev', 'Piyush Garg', 1], ['Programming', 'chaiaurcode', 'Chai aur Code', 1], ['Programming', 'freecodecamp', 'freeCodeCamp'], ['Programming', 'coreyms', 'Corey Schafer'], ['Programming', 'NeetCode', 'NeetCode'],
  ['Business', 'rajshamani', 'Raj Shamani', 1], ['Business', 'ThinkSchool', 'Think School'], ['Business', 'ycombinator', 'Y Combinator'], ['Business', 'UCVeuau7DLrg7zlAjxxDbdww', 'HubSpot Marketing'], ['Business', 'AlexHormozi', 'Alex Hormozi'],
];
const FIND = [['AI', 'AI agents tutorial in hinglish', 'hi'], ['AI', 'how to use AI tools', 'en'], ['Content', 'reels script writing hooks hinglish', 'hi'], ['Content', 'video editing storytelling tutorial', 'en']];
const $ = i => document.getElementById(i), esc = x => String(x ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const sess = { get: () => { try { return sessionStorage.getItem('yk') || ''; } catch { return ''; } }, set: v => { try { v ? sessionStorage.setItem('yk', v) : sessionStorage.removeItem('yk'); } catch {} } };
let R = { units: 0, searches: 0, search: null, channels: {}, sample: [], removed: {}, yes: {}, like: {}, player: {}, total: 0 };
try { R = Object.assign(R, JSON.parse(localStorage.getItem('phase3') || '{}')); } catch {}
const save = () => { try { localStorage.setItem('phase3', JSON.stringify(R)); } catch {} };
const say = (t, c = '') => { $('log').innerHTML = `<span class="${c}">${esc(t)}</span><br><span class="m">Used so far: ${R.searches} searches and ${R.units} units.</span>`; };
window.P3 = () => R; // results only, never the key

const WHY = { API_KEY_INVALID: 'This key is not valid. Check that you copied all of it.', API_KEY_HTTP_REFERRER_BLOCKED: 'The key does not allow this page. Add this website to the key: ' + location.origin + '/*', SERVICE_DISABLED: 'YouTube Data API v3 is not turned on in your Google project. Turn it on, wait a few minutes and try again.', accessNotConfigured: 'YouTube Data API v3 is not turned on in your Google project.', API_KEY_SERVICE_BLOCKED: 'The key does not allow YouTube Data API v3. Add it under API restrictions.', quotaExceeded: "Today's limit is finished. It resets at midnight Pacific Time." };
async function yt(path, params) {
  const r = await fetch(API + path + '?' + new URLSearchParams(params), { headers: { 'X-Goog-Api-Key': sess.get() } }).catch(() => { throw Error('Could not reach YouTube. Check your internet.'); });
  path === 'search' ? R.searches++ : R.units++;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const rs = [...(j.error?.details || []).map(d => d.reason), ...(j.error?.errors || []).map(d => d.reason)].filter(Boolean);
    const e = Error(WHY[rs.find(x => WHY[x])] || j.error?.message || 'YouTube error ' + r.status); e.code = rs.join(','); throw e;
  }
  return j;
}
const chunk = (a, n) => a.length ? [a.slice(0, n), ...chunk(a.slice(n), n)] : [];
const rnd = s => () => (s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61), ((s ^ s >>> 14) >>> 0) / 4294967296);
const mix = (a, r) => { a = [...a]; for (let i = a.length; i > 1;) { const j = Math.floor(r() * i--);[a[i], a[j]] = [a[j], a[i]]; } return a; };
const time = n => (n >= 3600 ? Math.floor(n / 3600) + ':' : '') + String(Math.floor(n / 60) % 60).padStart(n >= 3600 ? 2 : 1, 0) + ':' + String(n % 60).padStart(2, 0);

async function run() {
  $('run').disabled = true;
  try {
    say('Testing search with your key...');
    const finds = [];
    for (const [sub, q, lang] of FIND) { const j = await yt('search', { part: 'snippet', type: 'video', q, relevanceLanguage: lang, videoEmbeddable: 'true', maxResults: 50 }); (j.items || []).forEach(i => finds.push([i.id.videoId, sub, 1])); R.search = `works, ${finds.length} results`; say('Search works. Looking up the channels...', 'good'); }
    const vids = [];
    R.channels = {};
    for (const [sub, h, name, hin, whole] of CH) {
      const j = await yt('channels', { part: 'snippet,contentDetails,statistics', ...(h.startsWith('UC') && h.length === 24 ? { id: h } : { forHandle: '@' + h }) }), c = j.items?.[0];
      if (!c) { R.channels[h] = { sub, name, hin, missing: 1 }; continue; }
      const up = await yt('playlistItems', { part: 'contentDetails', playlistId: c.contentDetails.relatedPlaylists.uploads, maxResults: 50 }).catch(() => ({ items: [] }));
      R.channels[h] = { sub, name, hin, id: c.id, title: c.snippet.title, pic: c.snippet.thumbnails?.default?.url, last: up.items[0]?.contentDetails.videoPublishedAt?.slice(0, 10), count: +c.statistics.videoCount };
      if (SUBJECTS[sub]) up.items.forEach(i => vids.push([i.contentDetails.videoId, sub, 0, whole]));
      say(`Checked ${Object.keys(R.channels).length} of ${CH.length} channels...`);
    }
    const seen = new Set(), all = [...vids, ...finds].filter(v => !seen.has(v[0]) && seen.add(v[0])), info = {};
    for (const c of chunk(all, 50)) (await yt('videos', { part: 'snippet,contentDetails,status', id: c.map(v => v[0]).join() })).items.forEach(i => info[i.id] = i);
    const keep = [], out = [];
    for (const [id, sub, find, whole] of all) { const v = info[id]; if (!v) continue; const g = judge(v, sub, find, whole), o = { id, sub, find, t: v.snippet.title, c: v.snippet.channelTitle, n: seconds(v.contentDetails?.duration), why: g.why, short: g.short }; (g.ok ? keep : out).push(o); }
    const r = rnd(20261224), part = (s, f, n) => { /* channels take turns, as in the real feed */ const by = {}; mix(keep.filter(v => v.sub === s && v.find == f), r).forEach(v => (by[v.c] ??= []).push(v)); const o = []; for (let i = 0; o.length < n && Object.values(by).some(a => a[i]); i++) for (const a of Object.values(by)) if (a[i] && o.length < n) o.push(a[i]); return o; };
    R.sample = mix([...part('AI', 0, 45), ...part('Content', 0, 45), ...part('AI', 1, 5), ...part('Content', 1, 5)], r);
    R.removed = {}; out.forEach(o => R.removed[o.why] = (R.removed[o.why] || 0) + 1); R.out = mix(out, r).slice(0, 40); R.total = keep.length + out.length; R.kept = keep.length;
    R.pv = keep.find(v => !v.short && v.n > 300)?.id; R.ps = keep.find(v => v.short && v.n < 61)?.id || keep.find(v => v.short)?.id;
    save(); show(); say(`Done. ${R.kept} of ${R.total} videos passed the filter. Continue with steps 2 to 4.`, 'good');
  } catch (e) { R.error = e.code || e.message; save(); say(e.message, 'bad'); }
  $('run').disabled = false;
}
const yn = (k, id, a, b) => `<div class="r"><button data-k="${k}" data-id="${esc(id)}" data-v="1" aria-pressed="${R[k][id] === 1}">${a}</button><button class="n" data-k="${k}" data-id="${esc(id)}" data-v="0" aria-pressed="${R[k][id] === 0}">${b}</button></div>`;
function score() { const j = R.sample.filter(v => R.yes[v.id] != null), y = j.filter(v => R.yes[v.id]).length; $('score').innerHTML = R.sample.length ? `<b>${j.length} of ${R.sample.length} judged.</b> ${j.length ? `${y} belong, ${j.length - y} do not. ${Math.round(y / j.length * 100)}% so far; the goal is 90%.` : 'The goal is that 90 of 100 belong.'}` : 'No videos yet.'; }
function show() {
  if (Object.keys(R.channels).length) $('chs').innerHTML = CH.map(([sub, h, name, hin]) => { const c = R.channels[h]; if (!c) return ''; return c.missing ? `<div class="it ch"><span></span><span><b>${esc(name)}</b><span class="bad">Not found with this name. I will correct it.</span></span></div>` : `<div class="it ch"><img src="${esc(c.pic)}" alt=""><span><b>${esc(c.title)}</b><span class="m">${sub}, ${hin ? 'probably Hinglish' : 'English'}, last video ${esc(c.last || 'unknown')}</span><br><a href="https://www.youtube.com/channel/${esc(c.id)}" target="_blank" rel="noopener">Open channel</a></span>${yn('like', h, 'I like it', 'Not for me')}</div>`; }).join('');
  $('vids').innerHTML = R.sample.map(v => `<div class="it"><img loading="lazy" src="https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg" alt=""><span><b>${esc(v.t)}</b><span class="m">${esc(v.c)}, ${time(v.n)}, for ${v.sub}${v.find ? ', new find' : ''}</span></span>${yn('yes', v.id, 'Yes', 'No')}</div>`).join('');
  $('out').innerHTML = R.out ? `<p>${Object.entries(R.removed).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(k)}: ${n}`).join(', ')}</p>` + R.out.map(v => `<p><b>${esc(v.t)}</b><br><span class="m">${esc(v.c)}, for ${v.sub}. Removed: ${esc(v.why)}</span></p>`).join('') : '';
  $('pq').innerHTML = [['play', 'Did the normal video play?'], ['full', 'Did full screen work?'], ['short', 'Did the Short play and fit well?'], ['resume', 'Did it continue where you stopped?']].map(([k, t]) => `<div class="r" style="align-items:center"><span style="flex:1;min-width:200px">${t}</span>${yn('player', k, 'Yes', 'No')}</div>`).join('');
  score();
}
let pl, at = 0, cur, tick, apiP;
const loadApi = () => apiP ||= new Promise((ok, no) => { window.onYouTubeIframeAPIReady = ok; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { apiP = null; no(Error('The player could not load. Check your internet.')); }; document.head.append(s); });
async function play(kind) {
  if (!R.pv) return $('pt').textContent = 'Run the tests first.';
  if (kind === 'r') { if (!cur) return $('pt').textContent = 'Play the normal video first.'; at = Math.floor(pl?.getCurrentTime?.() || at); } else { cur = kind === 's' ? R.ps : R.pv; at = 0; }
  if (!cur) return $('pt').textContent = 'No Short was found.';
  clearInterval(tick); pl?.destroy?.(); $('pw').innerHTML = `<div id="pl" class="${cur === R.ps ? 's' : ''}"><div id="yp"></div></div>`; $('pt').textContent = 'Loading...';
  try { await loadApi(); } catch (e) { return $('pt').textContent = e.message; }
  const k = cur;
  pl = new YT.Player('yp', { videoId: cur, width: '100%', height: '100%', playerVars: { start: at, playsinline: 1, rel: 0 }, events: {
    onReady: () => { R.player.ready = 1; save(); $('pt').textContent = at ? `Ready. Press play; it should start at ${time(at)}.` : 'Ready. Press play.'; tick = setInterval(() => { const n = Math.floor(pl.getCurrentTime?.() || 0); if (n) $('pt').textContent = 'At ' + time(n); }, 1000); },
    onError: e => { R.player['error_' + (k === R.ps ? 'short' : 'video')] = e.data; save(); $('pt').textContent = 'Player error ' + e.data; } } });
}
$('kf').onsubmit = e => { e.preventDefault(); const k = $('key').value.trim(); if (k) { sess.set(k); $('key').value = ''; $('key').placeholder = 'Key added'; } if (!sess.get()) return say('Paste your key first.', 'bad'); run(); };
$('forget').onclick = () => { sess.set(''); $('key').value = ''; $('key').placeholder = ''; say('The key is forgotten.'); };
$('copy').onclick = async () => { const t = JSON.stringify({ ...R, sample: R.sample.map(v => ({ t: v.t, c: v.c, sub: v.sub, find: v.find, why: v.why, yes: R.yes[v.id] })), yes: undefined }); try { await navigator.clipboard.writeText(t); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copying was blocked'; } setTimeout(() => $('copy').textContent = 'Copy results', 2000); };
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.pl) play(b.dataset.pl); if (b.dataset.k) { const { k, id, v } = b.dataset; R[k][id] = +v; save(); b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); score(); } });
if (sess.get()) $('key').placeholder = 'Key added';
show();
