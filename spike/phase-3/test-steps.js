const S = require('./steps.js'), RAW = [...new Map([...require('./pool-extra.json'), ...require('./pool.json')].map(v => [v.id, v])).values()], P = S.prepare(RAW);
let n = 0, bad = 0; const ok = (name, c) => { n++; if (!c) { bad++; console.log('FAIL', name); } };
const ids = new Set(P.map(v => v.id)), subs = ['AI', 'Content'];
for (const s of subs) S.PATH[s].forEach((st, i) => { st.main.forEach(id => ok(`${s} ${st.name}: ${id} exists`, ids.has(id))); (st.more || []).forEach(id => ok(`${s} ${st.name}: extra ${id} exists`, ids.has(id))); st.main.forEach(id => ok(`${id} right subject`, P.find(v => v.id === id)?.s === s)); });
const all = subs.flatMap(s => S.PATH[s].flatMap(x => [...x.main, ...(x.more || [])])); ok('no chosen video is used twice', new Set(all).size === all.length);
let st = S.blank(), f = S.build(P, st, subs, 'd');
ok('starts with main videos', f[0].why === 'main' && f[1].why === 'main' && f[0].v.s !== f[1].v.s);
ok('no repeats', new Set(f.map(o => o.v.id)).size === f.length);
ok('same input, same order', JSON.stringify(f) === JSON.stringify(S.build(P, S.blank(), subs, 'd')));
ok('only step 1, or next', f.every(o => o.v.k === 0 || (o.why === 'next' && o.v.k === 1)));
ok('no video you said No to', f.every(o => o.v.y !== 0 || o.why === 'main' || o.why === 'next'));
const t = f.slice(0, 10).map(o => o.why); ok('first 10: 8 current, 1 next, 1 new: ' + t, t.filter(x => x === 'next').length === 1 && t.filter(x => x === 'new').length === 1);
for (const c of ['IBM Technology', 'StudioBinder', 'Lessons from the Screenplay']) ok(`${c} is not blocked`, P.filter(v => v.c === c).length >= 5);
ok('no other editing app or phone editing', P.filter(v => v.s === 'Content' && S.OTHER_APP.test(v.t)).length === 0);
ok('Premiere Pro step has at least 15 videos', P.filter(v => v.s === 'Content' && v.k === 1).length >= 15);
{ const x = S.blank(); x.Content.step = 1; const g = S.build(P, x, ['Content'], 'd'); ok(`Premiere step: few beginner courses (${g.filter(o => /beginner|in \d+ min/i.test(o.v.t)).length} of ${g.length})`, g.filter(o => /beginner|in \d+ min/i.test(o.v.t)).length <= g.length / 3); }
/* Many No answers move a channel later but never remove it. */
{ const s2 = S.blank(); s2.Content.step = 5; const c = 'StudioBinder', at = x => S.build(P, x, ['Content'], 'd').map((o, i) => o.v.c === c && o.why === 'step' ? i : -1).filter(i => i >= 0), a = at(s2);
  s2.no.push(...RAW.filter(v => v.c === c && !P.some(p => p.id === v.id)).slice(0, 1).map(v => v.id), ...P.filter(v => v.c === c && v.k !== 5).map(v => v.id)); const b = at(s2);
  ok(`after many No answers the channel still appears (${a.length} before, ${b.length} after)`, a.length > 0 && a.length === b.length); }
/* Finish the whole path, checking every step on the way. */
for (const s of subs) for (let k = 0; k < S.PATH[s].length; k++) {
  const g = S.build(P, st, [s], 'd'); ok(`${s} step ${k + 1} shows only its own videos`, g.every(o => o.v.k === k || (o.why === 'next' && o.v.k === k + 1)));
  const m = S.left(st, s); m.forEach((id, i) => { st[s].done.push(id); const moved = S.advance(st, s); ok(`${s} ${k + 1}: opens only after the last main video`, moved === (i === m.length - 1)); });
  ok('finished videos are gone', S.build(P, st, [s], 'd').every(o => !m.includes(o.v.id)));
}
ok('path can end', st.AI.step === 6 && S.build(P, st, subs, 'd').length === 0);
st = S.blank(); st.AI.easy = 1; ok('easier: no hard extra videos', S.build(P, st, ['AI'], 'd').every(o => o.why === 'main' || o.why === 'next' || S.level(o.v) < 2));
st = S.blank(); st.no.push(S.PATH.AI[0].main[0]); ok('a removed main video does not block the step', S.left(st, 'AI').length === S.PATH.AI[0].main.length - 1);
console.log(`${n - bad} of ${n} checks passed`);
if (process.argv[2]) for (const s of subs) S.PATH[s].forEach((x, k) => { const l = P.filter(v => v.s === s && v.k === k && !x.main.includes(v.id) && v.y !== 0); console.log(`\n## ${s} ${k + 1} ${x.name}: ${l.length} extra, ${l.filter(v => v.f).length} finds`); l.slice(0, +process.argv[2]).forEach(v => console.log(' ', v.f ? 'F' : ' ', S.level(v), Math.round(v.n / 60) + 'm', v.d || '', v.t.slice(0, 88), '|', v.c)); });
