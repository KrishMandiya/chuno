/* THROWAWAY test page for phase 3. Rules are in steps.js. Progress stays in this browser. */
const $ = i => document.getElementById(i), esc = x => String(x ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const NAME = { All: 'All', AI: 'AI', Content: 'Content' }, SUBS = ['AI', 'Content'], KEY = 'path1';
const TICK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
let pool = [], byId = new Map(), st = blank(), tab = 'All', feed = [], shown = 0, undo = null, open = null, player = null, toastT;
try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
/* Where each unfinished video stopped: { id: { at: seconds, when: time } }. Kept apart from progress, so Undo cannot change it. */
let pos = {}, touched = false; try { pos = JSON.parse(localStorage.getItem('path1pos') || '{}'); } catch {}
const savePos = () => { try { localStorage.setItem('path1pos', JSON.stringify(pos)); } catch {} };
function remember() {
  if (!open || !touched || !player?.getCurrentTime) return;
  const t = Math.floor(player.getCurrentTime() || 0), n = byId.get(open)?.n || 0;
  if (t < 10 || t > n - 10) delete pos[open]; else pos[open] = { at: t, when: Date.now() };
  savePos();
}
const forget = id => { if (pos[id]) { delete pos[id]; savePos(); } };
const unfinished = () => Object.keys(pos).filter(id => { const v = byId.get(id); return v && subs().includes(v.s) && !st.no.includes(id) && !st[v.s].done.includes(id); }).sort((a, b) => pos[b].when - pos[a].when);
const bar = v => pos[v.id] ? `<span class="pb"><i style="width:${Math.min(100, pos[v.id].at / v.n * 100)}%"></i></span>` : '';
const subs = () => tab === 'All' ? SUBS : [tab];
const mins = n => n >= 3600 ? `${Math.floor(n / 3600)} hr ${Math.round(n % 3600 / 60)} min` : `${Math.max(1, Math.round(n / 60))} min`;
const clock = n => (n >= 3600 ? Math.floor(n / 3600) + ':' : '') + String(Math.floor(n / 60) % 60).padStart(n >= 3600 ? 2 : 1, 0) + ':' + String(n % 60).padStart(2, 0);
const today = () => new Date().toDateString();
const count = s => { const m = (PATH[s][st[s].step]?.main || []).filter(id => !st.no.includes(id)); return [m.filter(id => st[s].done.includes(id)).length, m.length]; };

function where() {
  $('tabs').innerHTML = Object.keys(NAME).map(k => `<button data-tab="${k}" aria-pressed="${tab === k}">${NAME[k]}</button>`).join('');
  $('where').innerHTML = subs().map(s => {
    const k = st[s].step, p = PATH[s][k];
    if (!p) return tab === 'All' ? `<button class="sub" data-tab="${s}"><span class="m">${NAME[s]}</span><b>All steps finished</b></button>` : `<div class="step"><h2>All steps finished</h2><p class="m">You can go back to any step.</p><div class="btns"><button class="btn wide" data-act="steps" data-s="${s}">See all steps</button></div></div>`;
    const [a, n] = count(s), seg = `<div class="seg">${Array.from({ length: n }, (_, i) => `<i class="${i < a ? 'y' : ''}"></i>`).join('')}</div>`, nx = PATH[s][k + 1]?.name;
    if (tab === 'All') return `<button class="sub" data-tab="${s}"><span class="m">${NAME[s]}, step ${k + 1} of ${PATH[s].length}</span><b>${esc(p.name)}</b>${seg}</button>`;
    return `<div class="step"><span class="m">Step ${k + 1} of ${PATH[s].length}</span><h2>${esc(p.name)}</h2><p class="m">${a} of ${n} main lessons done.${nx ? ` Finish them to open ${esc(nx)}.` : ''}${p.note ? ' ' + esc(p.note) : ''}</p>${seg}<div class="btns">${a >= n ? `<button class="btn go wide" data-act="skip" data-s="${s}">${nx ? 'Open ' + esc(nx) : 'Finish this path'}</button>` : ''}${st[s].easy ? `<button class="btn wide" data-act="normal" data-s="${s}">Easier videos are on. Show all videos</button>` : ''}<button class="btn" data-act="steps" data-s="${s}">See all steps</button>${a < n ? `<button class="btn" data-act="skip" data-s="${s}">I know this step</button>` : ''}</div></div>`;
  }).join('') + unfinished().slice(0, 1).map(id => { const v = byId.get(id); return `<button class="row cont" data-open="${esc(id)}">${pic(v)}<span><span class="tag">Continue watching</span><span class="t">${esc(v.t)}</span><span class="m">${mins(v.n - pos[id].at)} left</span></span></button>`; }).join('');
}
const TAG = o => o.why === 'main' ? 'Main lesson' : o.why === 'next' ? 'From the next step: ' + PATH[o.v.s][o.v.k].name : o.why === 'new' ? 'New find' : '';
const pic = (v, big) => `<span class="pic"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/${esc(v.id)}/${big ? 'hq720' : 'mqdefault'}.jpg" data-fb="https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg"><span class="len">${clock(v.n)}</span>${bar(v)}</span>`;
const text = o => `${TAG(o) ? `<span class="tag">${esc(TAG(o))}</span>` : ''}<span class="t">${esc(o.v.t)}</span><span class="m">${tab === 'All' ? NAME[o.v.s] + ', ' : ''}${esc(o.v.c)}</span>`;
function card(o, i) {
  const id = esc(o.v.id);
  return o.why === 'main' || i % 3 === 0
    ? `<article class="big" data-card="${id}"><button data-open="${id}" aria-label="Watch ${esc(o.v.t)}">${pic(o.v, 1)}</button><div class="r"><button data-open="${id}">${text(o)}</button><button class="ok" data-done="${id}">${TICK}Done</button></div></article>`
    : `<button class="row" data-card="${id}" data-open="${id}">${pic(o.v)}<span>${text(o)}</span></button>`;
}
function more() { const part = feed.slice(shown, shown + 12); $('feed').insertAdjacentHTML('beforeend', part.map((o, i) => card(o, shown + i)).join('')); shown += part.length; ending(); }
function ending() {
  const names = subs().map(s => PATH[s][st[s].step + 1]?.name).filter(Boolean);
  $('end').innerHTML = (shown < feed.length ? '<p class="m">Loading more</p>' : `<p class="m">That is everything for ${subs().length > 1 ? 'these steps' : 'this step'}.${names.length ? ` Finish the main lessons to open ${esc(names.join(' and '))}.` : ''}</p>`) + '<p class="m">Videos and pictures from YouTube</p><button data-act="reset">Start the test again</button>';
}
function draw(top = true) { where(); feed = build(pool, st, subs(), today()); shown = 0; $('feed').innerHTML = ''; more(); if (top) scrollTo(0, 0); }
function toast(t, canUndo) { clearTimeout(toastT); $('toast').innerHTML = `<span>${esc(t)}</span>${canUndo ? '<button data-act="undo">Undo</button>' : '<span style="width:8px"></span>'}`; $('toast').hidden = false; toastT = setTimeout(() => $('toast').hidden = true, 6000); }
const keep = () => undo = JSON.stringify(st);
/* The feed stays still: only the finished card leaves, unless a new step opens. */
function drop(id) { feed = feed.filter((o, i) => { if (o.v.id !== id) return true; if (i < shown) shown--; return false; }); document.querySelector(`[data-card="${CSS.escape(id)}"]`)?.remove(); where(); if (shown < feed.length && $('feed').childElementCount < 6) more(); else ending(); }
function done(id) {
  const v = byId.get(id), s = v.s; forget(id); if (st[s].done.includes(id)) return where();
  keep(); st[s].done.push(id);
  const was = st[s].step, main = PATH[s][was]?.main.includes(id), up = main && advance(st, s); save();
  if (up) { closeWatch(); draw(); return opened(s, was); }
  drop(id); const [a, n] = count(s); toast(main ? `Done. ${a} of ${n} main lessons.` : 'Done.', true);
}
function opened(s, was) {
  const p = PATH[s][st[s].step], sheet = $('dlg');
  sheet.innerHTML = `<div class="sh"><h2>${esc(PATH[s][was].name)} is finished</h2><p class="m">${p ? `${esc(p.name)} is now open. Your ${NAME[s]} videos have changed to match it.${p.note ? ' ' + esc(p.note) : ''}` : `You finished every ${NAME[s]} step.`}</p><div class="btns"><button class="btn go wide" data-act="close" data-goto="${s}">${p ? 'Show ' + esc(p.name) : 'Close'}</button><button class="btn wide" style="background:var(--soft)" data-act="undo">Undo</button></div></div>`;
  sheet.showModal();
}
function steps(s) {
  $('dlg').innerHTML = `<div class="sh"><h2>${NAME[s]} steps</h2><p class="m">Tap a step to move there.</p>${PATH[s].map((p, k) => { const d = p.main.filter(id => st[s].done.includes(id)).length, now = k === st[s].step; return `<button class="st ${now ? 'now' : k < st[s].step ? 'y' : ''}" data-act="jump" data-s="${s}" data-k="${k}"><span class="no">${k < st[s].step ? TICK : k + 1}</span><span><b>${esc(p.name)}</b><span class="m">${now ? 'You are here, ' : ''}${d} of ${p.main.length} main lessons done</span></span></button>`; }).join('')}<div class="btns"><button class="btn wide" style="background:var(--soft)" data-act="close">Close</button></div></div>`;
  $('dlg').showModal();
}
let apiP; const api = () => apiP ||= new Promise((ok, no) => { window.onYouTubeIframeAPIReady = ok; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { apiP = null; no(); }; document.head.append(s); });
async function watch(id) {
  remember(); touched = false;
  const o = feed.find(o => o.v.id === id) || { v: byId.get(id), why: '' }, v = o.v, at = pos[id]?.at || 0; open = id;
  if ($('watch').hidden) history.pushState({ w: 1 }, '');
  $('watch').hidden = false; $('watch').scrollTop = 0; document.body.style.overflow = 'hidden'; $('toast').hidden = true;
  const nx = left(st, v.s).filter(x => x !== id)[0];
  $('bd').innerHTML = `${TAG(o) ? `<span class="tag">${esc(TAG(o))}</span>` : ''}<h1>${esc(v.t)}</h1><p class="m">${esc(v.c)}, ${mins(v.n)}${at ? `. Continues from ${clock(at)}` : ''}</p><div class="btns"><button class="btn go wide" data-done="${esc(id)}">Done</button><button class="btn" data-act="hard">Too hard</button><button class="btn" data-act="no">Not useful</button></div>${nx ? `<h2>Next main lesson</h2><button class="row" data-open="${esc(nx)}">${pic(byId.get(nx))}<span><span class="t">${esc(byId.get(nx).t)}</span><span class="m">${esc(byId.get(nx).c)}</span></span></button>` : ''}`;
  player?.destroy?.(); player = null; $('pw').innerHTML = '<div id="yp"></div>'; $('back').focus({ preventScroll: true });
  try { await api(); } catch { $('pw').innerHTML = '<p style="color:#fff;padding:20px">The player could not load. Check your internet.</p>'; return; }
  if (open !== id) return;
  player = new YT.Player('yp', { videoId: id, width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, start: at }, events: {
    onStateChange: e => { if (open !== id) return; if (e.data === 0) return finish(id); if (e.data > 0 && e.data < 4) touched = true; if (e.data === 2) remember(); }, onError: () => toast('This video cannot play here.') } });
}
/* Watching to the end counts as done. Nothing starts by itself. */
function finish(id) { closeWatch(); done(id); }
function closeWatch(fromPop) { if ($('watch').hidden) return; remember(); const was = open; player?.destroy?.(); player = null; open = null; $('pw').innerHTML = ''; large(false); $('watch').hidden = true; document.body.style.overflow = ''; where(); refresh(was); if (!fromPop) history.back(); }
/* Updates the progress line on one card without moving the feed. */
function refresh(id) { const p = document.querySelector(`[data-card="${CSS.escape(id)}"] .pic`); if (p) { p.querySelector('.pb')?.remove(); p.insertAdjacentHTML('beforeend', bar(byId.get(id))); } }
/* Also saved every 5 seconds, and when the phone locks or Chrome is closed. */
setInterval(() => { if (player?.getPlayerState?.() === 1) remember(); }, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) remember(); }); addEventListener('pagehide', remember);
addEventListener('popstate', () => closeWatch(true));
$('back').onclick = () => closeWatch();
/* Large view fills the window without covering the player. It also works where full screen is blocked. */
function large(on) { $('watch').classList.toggle('max', on); $('large').textContent = on ? 'Normal view' : 'Large view'; $('large').setAttribute('aria-pressed', on); }
$('large').onclick = () => large(!$('watch').classList.contains('max'));
addEventListener('keydown', e => { if (e.key === 'Escape' && $('watch').classList.contains('max')) large(false); });
const act = {
  steps: d => steps(d.s), close: d => { $('dlg').close(); if (d.goto) { tab = d.goto; draw(); } },
  skip: d => { keep(); const was = st[d.s].step, n = PATH[d.s][was].name; st[d.s].step++; st[d.s].easy = 0; save(); draw(); toast(`Moved on from ${n}.`, true); },
  jump: d => { keep(); st[d.s].step = +d.k; st[d.s].easy = 0; save(); $('dlg').close(); draw(); toast(`You are now on ${PATH[d.s][+d.k].name}.`, true); },
  normal: d => { keep(); st[d.s].easy = 0; save(); draw(); toast('Showing all videos.', true); },
  hard: () => { const id = open, s = byId.get(id).s; keep(); st.no.push(id); st[s].easy = 1; save(); closeWatch(); draw(); toast('Removed. Showing easier videos.', true); },
  no: () => { const id = open; keep(); st.no.push(id); save(); closeWatch(); drop(id); toast('Removed from your feed.', true); },
  undo: () => { if (!undo) return; st = JSON.parse(undo); undo = null; save(); $('dlg').close(); $('toast').hidden = true; draw(false); },
  reset: () => { keep(); st = blank(); save(); pos = {}; savePos(); tab = 'All'; draw(); toast('Started again from step 1.', true); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tab) { tab = d.tab; draw(); } else if (d.done) { closeWatch(); done(d.done); } else if (d.open) watch(d.open); else if (d.act) act[d.act](d);
});
document.addEventListener('error', e => { const i = e.target; if (i.dataset?.fb && i.src !== i.dataset.fb) i.src = i.dataset.fb; }, true);
new IntersectionObserver(e => { if (e[0].isIntersecting && shown && shown < feed.length) more(); }, { rootMargin: '900px' }).observe($('end'));
Promise.all(['pool-extra.json', 'pool.json'].map(f => fetch(f).then(r => r.json()))).then(a => { pool = prepare([...new Map(a.flat().map(v => [v.id, v])).values()]); byId = new Map(pool.map(v => [v.id, v])); draw(); }).catch(() => { $('end').innerHTML = '<p>The video list could not load.</p>'; });
