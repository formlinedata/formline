// The opening of each day's post (Seb, 30 Dec 2026, from "How to go viral on X in 2027", claude/x-lessons-2026-12-30.md):
// the most surprising fact first, in plain words, then the proof, then what's in the post. Each kind of post offers
// several openings, best first; the first leads the X post and the Instagram caption (and Bluesky's, once it is back),
// and the rest are listed in the review issue for Seb to swap in. No ratings points in an opening: ranks, chances, wins.
// Every number comes from the post's own data (build/social/collect.js), so it matches the slides and the site.

const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const aPct = n => (/^(8|11|18|8\d)$/.test(String(n)) ? 'an ' : 'a ') + n + '%';
const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const GAMEW = {men:"men's", women:"women's"};
/* The weekday of a fixture's day text ("Saturday 5 December" → "Saturday"), or '' */
const wday = s => { const w = String(s || '').split(' ')[0]; return /day$/.test(w) ? w : ''; };
const W = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || String(n);
const streak = (form, r) => { let n = 0; for (const m of form || []) { if (m.r === r) n++; else break; } return n; };   // form is newest first

/* X counts an emoji as two characters (a flag's pair of letters too, one each) and a link as 23 (twitter-text). */
export function xLength(t){
  let n = 0; const s = String(t).replace(/https?:\/\/\S+/g, 'x'.repeat(23));
  for (const ch of s) n += /\p{Regional_Indicator}/u.test(ch) ? 1 : /\p{Extended_Pictographic}/u.test(ch) ? 2 : (ch === '\u200d' || ch === '\ufe0f' || /[\u{e0020}-\u{e007f}]/u.test(ch)) ? 0 : 1;
  return n;
}

const OPEN = {
  rivalry(d){
    const A = d.a.team, B = d.b.team, lead = d.w >= d.l ? A : B, trail = lead === A ? B : A, lw = Math.max(d.w, d.l), tw = Math.min(d.w, d.l);
    const L = d.last, lastWin = L.hs === L.as ? null : (L.hs > L.as ? L.home : L.away), big = lead === A ? d.bigA : d.bigB, small = lead === A ? d.bigB : d.bigA;
    const o = [];
    if (lastWin === trail && lw > tw) o.push([`${lead} have beaten ${trail} ${lw} times. ${trail} have won ${tw}.`, `But ${trail} won the last one: ${Math.max(L.hs, L.as)}–${Math.min(L.hs, L.as)}, in ${L.year}.`]);
    if (d.w === d.l) o.push([`${A} v ${B}: ${d.n} meetings, and it's dead level.`, `${d.w} wins each, ${pl(d.d, 'draw')}.`]);
    if (lw >= 2 * Math.max(tw, 1) && d.n >= 10) o.push([`${lead} have won ${lw} of their ${d.n} meetings with ${trail}.`, `${trail} have won ${tw}.`]);
    if (big && big.hs !== big.as) o.push([`${big.home} ${big.hs}–${big.as} ${big.away}.`, `${lead}'s biggest win over ${trail}, in ${big.year}. ${d.n} meetings since ${d.first.year}.`]);
    if (d.next && d.next.pr) { const p = d.next.pr.p, [h, a] = [d.next.home, d.next.away];
      o.push([`${h} v ${a} again${wday(d.next.day) ? ' on ' + wday(d.next.day) : ''}.`, `${d.n} meetings so far: ${A} ${d.w}, ${B} ${d.l}, ${pl(d.d, 'draw')}. Formline gives ${h} ${p[0]}%, ${a} ${p[2]}%.`]); }
    o.push([`${A} v ${B}: ${d.n} meetings since ${d.first.year}.`, `${A} ${d.w} wins, ${B} ${d.l}, ${pl(d.d, 'draw')}.`]);
    return {open:o, body:[`First meeting: ${d.first.home} ${d.first.hs}–${d.first.as} ${d.first.away}, ${d.first.year}`, small && small.hs !== small.as ? `${trail}'s best: ${small.home} ${small.hs}–${small.as} ${small.away}, ${small.year}` : ''],
      ask:d.next && d.next.pr ? `Who wins the next one?` : `Who wins the next one?`};
  },
  match(d){
    const A = d.home.team, B = d.away.team, [a, dr, b] = d.pr.p, fav = a >= b ? A : B, dog = fav === A ? B : A, pf = Math.max(a, b), pd = Math.min(a, b);
    const h = d.h2h || {n:0}, rA = d.home.rank, rB = d.away.rank, wd = wday(d.day), on = wd ? ` on ${wd}` : '';
    const chances = `Formline: ${A} ${a}%, draw ${dr}%, ${B} ${b}%. Predicted score ${d.pr.likely}.`;
    const o = [];
    const wins = T => streak(T.form, 'W'), unbeaten = T => (T.form || []).filter(m => m.r !== 'L').length;
    for (const T of [d.home, d.away]) if (wins(T) >= 5) o.push([`${T.team} have won their last ${W(wins(T))}.`, `Next: ${A} v ${B}${on}. ${chances}`]);
    if (h.n >= 3 && (h.w === 0 || h.l === 0)) { const never = h.w === 0 ? A : B, over = never === A ? B : A;
      o.push([h.d ? `${never} have never beaten ${over}: ${h.n} meetings, ${pl(h.d, 'draw')}.` : `${never} have lost all ${h.n} meetings with ${over}.`, `They meet again${on}. ${chances}`]); }
    if (dr > pf) o.push([`${A} v ${B}${on}: the most likely result is a draw.`, chances]);
    else if (pf - pd <= 12) o.push([`${A} v ${B}${on} is as close as it gets.`, chances]);
    if (pf >= 65) o.push([`${fav} are ${pf}% to beat ${dog}${on}.`, `${dog} get ${pd}%. Predicted score ${d.pr.likely}.`]);
    if (rA && rB && Math.abs(rA - rB) >= 15) { const hi = rA < rB ? d.home : d.away, lo = hi === d.home ? d.away : d.home;
      o.push([`${ord(hi.rank)} in the world v ${ord(lo.rank)}.`, `${hi.team} v ${lo.team}${on}. ${chances}`]); }
    if (h.n >= 5 && !(h.w === 0 || h.l === 0)) { const lw = Math.max(h.w, h.l), lead = h.w >= h.l ? A : B;
      o.push([`${lead} have won ${lw} of ${h.n} meetings with ${lead === A ? B : A}.`, `Next one${on}. ${chances}`]); }
    if (!h.n) o.push([`${A} and ${B} have never played each other. Until${on || ' now'}.`, chances]);
    o.push([`${A} v ${B}${on}: ${fav} ${pf}%, ${dog} ${pd}%.`, `Draw ${dr}%. Predicted score ${d.pr.likely}.`]);
    return {open:o, body:[h.n ? `Head to head: ${A} ${h.w}, ${B} ${h.l}, ${pl(h.d, 'draw')}` : ''], ask:'Your score?'};
  },
  spotlight(d){
    const T = d.team, t = T.team, G = GAMEW[d.g], C = d.chart, r = d.rival, nx = d.next;
    const o = [];
    if (T.rank === 1) o.push([`${t} are the best ${G} team in the world right now.`, d.change > 0 ? 'And stronger than a year ago.' : 'Rated on results alone, every night.']);
    if (streak(d.last5, 'W') >= 5) o.push([`${t} have won their last five.`, `${T.rank ? `${ord(T.rank)} in the world.` : ''}`]);
    if (streak(d.last5, 'L') >= 4) o.push([`${t} have lost their last ${W(streak(d.last5, 'L'))}.`, `${T.rank ? `Now ${ord(T.rank)} in the world.` : ''}`]);
    if (C && T.rating >= C.peak.r - 5 && T.rank !== 1) o.push([`${t} are as strong as they've been since ${new Date(C.from).getUTCFullYear()}.`, `${T.rank ? `${ord(T.rank)} in the world.` : ''}`]);
    if (r && r.n >= 10) o.push([`${t} have played ${r.opp} ${r.n} times and won ${r.w}.`, `${pl(r.d, 'draw')}, ${pl(r.l, 'defeat')}. Their most-played opponent.`]);
    if (nx && nx.pr) { const p = nx.pr.p, me = nx.home === t ? 0 : 2, opp = nx.home === t ? nx.away : nx.home;
      o.push([`${t} v ${opp}${wday(nx.day) ? ' on ' + wday(nx.day) : ''}: ${t} ${p[me]}% to win.`, `${T.rank ? `${ord(T.rank)} in the world` : ''}${d.last5.length ? `, last five ${d.last5.map(m => m.r).join('')}` : ''}.`]); }
    if (T.rank) o.push([`${t} are ${ord(T.rank)} among the world's ${G} teams.`, d.change > 0 ? 'Stronger than a year ago.' : d.change < 0 ? 'Weaker than a year ago.' : '']);
    return {open:o, body:[d.last5.length ? `Last five: ${d.last5.map(m => m.r).join('')}` : ''], ask:`How far can ${t} go this year?`};
  },
  onthisday(d){
    const H = d.home.name, A = d.away.name, win = d.hs > d.as ? H : d.hs < d.as ? A : null, lose = win ? (win === H ? A : H) : null;
    const wp = d.p ? (d.hs > d.as ? d.p[0] : d.hs < d.as ? d.p[2] : null) : null, ago = `${d.yearsAgo} years ago${d.mode === 'tiein' ? '' : ' today'}`;
    const what = `${d.comp} ${d.edition}`, score = `${H} ${d.hs}–${d.as} ${A}`, E = (d.ctx || {}).ended, N = d.next;
    const o = [];
    if (wp != null && wp < 35) o.push([`${ago}, ${win} had ${aPct(wp)} chance against ${lose}.`, `They won. ${score}, ${what}.`]);
    if (E && E.champ && win && E.champ === (win === H ? d.home.modern : d.away.modern)) o.push([`${ago}: ${score}.`, `${win} went on to win the ${d.comp}.`]);
    if (N && N.pr) o.push([`${N.home} v ${N.away}${wday(N.day) ? ' on ' + wday(N.day) : ''}. Remember ${d.year}?`, `${score}, ${what}.`]);
    o.push([`${ago}: ${score}.`, `${what}.`]);
    return {open:o, body:[], ask:N && N.pr ? 'Who takes this one?' : 'Were you watching?'};
  },
  tournament(d){
    const R = d.rows, [x, y, z] = R, w = v => Math.round(v);
    const o = [];
    if (x && w(x.win) < 35) o.push([`Nobody is the favourite for ${d.short}.`, `${x.team} top 10,000 simulations with just ${w(x.win)}%.`]);
    if (x && y && w(x.win) + w(y.win) >= 55 && (!z || w(z.win) < 15)) o.push([`${d.short} is a two-horse race.`, `${x.team} win it in ${w(x.win)}% of 10,000 simulations, ${y.team} in ${w(y.win)}%.`]);
    if (x && w(x.win) >= 50) o.push([`${x.team} win ${d.short} in ${w(x.win)}% of 10,000 simulations.`, `Next best: ${y ? `${y.team} ${w(y.win)}%` : 'nobody close'}.`]);
    if (x) o.push([`Who wins ${d.short}? We played it 10,000 times.`, `${x.team} ${w(x.win)}%${y ? `, ${y.team} ${w(y.win)}%` : ''}${z ? `, ${z.team} ${w(z.win)}%` : ''}.`]);
    return {open:o, body:[], ask:`Who's your pick?`};
  },
  past(d){
    const f = d.final, title = `${d.tournament} ${d.label}`, C = d.champ.name, U = d.upset, rec = d.record;
    const o = [];
    if (rec && rec.l === 0 && rec.w + rec.d >= 3) o.push([`${C} won the ${title} without losing a match.`, `Won ${rec.w}, drew ${rec.d}. The final: ${f.home} ${f.hs}–${f.as} ${f.away}${f.pen ? ` (${f.pen} on pens)` : ''}.`]);
    if (U && U.wp < 20) o.push([U.pen ? `${U.winner} had ${aPct(U.wp)} chance of getting past ${U.winner === U.home ? U.away : U.home} at the ${title}.` : `${U.winner} had ${aPct(U.wp)} chance against ${U.winner === U.home ? U.away : U.home} at the ${title}.`,
      `${U.pen ? `It ended ${U.hs}–${U.as}, and they went through on penalties.` : `They won ${Math.max(U.hs, U.as)}–${Math.min(U.hs, U.as)}.`} ${C} won the title.`]);
    o.push([`${title}: ${C} were champions.`, `The final: ${f.home} ${f.hs}–${f.as} ${f.away}${f.pen ? ` (${f.pen} on pens)` : ''}.`]);
    return {open:o, body:[], ask:'Do you remember this one?'};
  },
  rankings(d){
    const G = GAMEW[d.g], [a, b] = d.top, up = d.up && d.up[0], down = d.down && d.down[0];
    const o = [];
    if (a && b) o.push([`${a.team} are the best ${G} team in the world right now.`, `The top ten:`]);
    if (up && up.d >= 40) o.push([`No team in the top 60 has climbed more in the last 30 days than ${up.team}.`, `The ${G} top ten:`]);
    if (down && -down.d >= 40) o.push([`No team in the top 60 has dropped more in the last 30 days than ${down.team}.`, `The ${G} top ten:`]);
    o.push([`The ten best ${G} teams in the world right now:`]);
    return {open:o, list:true, ask:`Who's too high? Who's too low?`};
  },
  /* The results roundup (Seb, 31 Dec 2026: the window posts lead with a fact too). */
  roundup(d){
    const wd = wday(d.dayTxt), on = wd ? ` on ${wd}` : '', o = [], U = (d.ups || [])[0], B = d.big, C = d.cmp, T = d.tally || {won:d.hits, dec:d.n};
    const sc = r => `${Math.max(r.hs, r.as)}–${Math.min(r.hs, r.as)}`, win = r => r.o === 0 ? r.home : r.away, lose = r => r.o === 0 ? r.away : r.home;
    const uw = r => (r.w === undefined ? r.o : r.w) === 0 ? r.home : r.away, ul = r => (r.w === undefined ? r.o : r.w) === 0 ? r.away : r.home, uc = r => r.up === undefined ? r.p[r.o] : r.up;
    if (U) o.push([U.pen ? `${uw(U)} had ${aPct(uc(U))} chance of getting past ${ul(U)}${on}. They went through on penalties.` : `${uw(U)} had ${aPct(uc(U))} chance against ${ul(U)}${on}. They won ${sc(U)}.`,
      `We picked the winner in ${T.won} of the day's ${T.dec} matches that had one.`]);
    if (T.dec >= 5 && T.won / T.dec >= 0.7) o.push([`We picked the winner in ${T.won} of ${T.dec} matches${on}.`,
      C && C.n >= 5 && C.us > C.elo && C.us > C.fifa ? `On the ${C.n} with a winner: Formline ${C.us}, World Elo ${C.elo}, FIFA's method ${C.fifa}.` : 'Every forecast was published before kick-off.']);
    if (B && B.hs !== B.as){ const fw = B.p[B.o];
      o.push([`${B.home} ${B.hs}–${B.as} ${B.away}${on}.`, fw >= 50 ? `${win(B)} were ${fw}% favourites, and they delivered.` : `${win(B)} had ${aPct(fw)} chance before kick-off.`]); }
    o.push([`${d.n} internationals${on}. Here's how our calls did.`]);
    const body = (d.list || []).slice(0, 4).map(r => `${r.hf && r.hf.emo ? r.hf.emo + ' ' : ''}${r.home} ${r.hs}–${r.as} ${r.away}${r.af && r.af.emo ? ' ' + r.af.emo : ''}`);
    return {open:o, body, ask:'Which result surprised you most?'};
  },
  today(d){
    const o = [], L = d.list || [], A = L[0];
    const fav = r => r.p[0] >= r.p[2] ? [r.home, r.away, r.p[0], r.p[2]] : [r.away, r.home, r.p[2], r.p[0]];
    if (A){ const [f, g, pf] = fav(A); if (pf >= 50) o.push([`${f} are ${pf}% to beat ${g} today.`, `The biggest of today's ${d.n} internationals. Our call for each:`]); }
    const close = L.slice(0, 12).filter(r => Math.max(r.p[0], r.p[2]) < 45).sort((a, b) => Math.abs(a.p[0] - a.p[2]) - Math.abs(b.p[0] - b.p[2]))[0];
    if (close) o.push([`${close.home} v ${close.away} is today's closest call.`, `${close.home} ${close.p[0]}%, draw ${close.p[1]}%, ${close.away} ${close.p[2]}%.`]);
    const shaky = L.slice(0, 12).filter(r => r !== A && Math.max(r.p[0], r.p[2]) >= 50 && Math.max(r.p[0], r.p[2]) < 60)[0];
    if (shaky){ const [f, g, pf] = fav(shaky); o.push([`${f} are favourites against ${g} today, but only just: ${pf}%.`, `${d.n} internationals today, and our call for each:`]); }
    o.push([`${d.n} internationals today, and Formline's call for each.`]);
    const body = L.slice(0, 4).map(r => { const [f, , pf] = fav(r); return `${r.hf && r.hf.emo ? r.hf.emo + ' ' : ''}${r.home} v ${r.away}${r.af && r.af.emo ? ' ' + r.af.emo : ''}: ${f} ${pf}%`; });
    return {open:o, body, ask:'Which favourite slips up today?'};
  },
  record(d){
    const G = GAMEW[d.g], o = [], hit = Math.round(d.hit[0] * 10) / 10, yE = d.ahead[1], yF = d.ahead[2], Y = d.years;
    o.push([`Since ${d.since}, we've called the winner in ${hit}% of ${G} internationals that had one.`, yE === Y ? `Better than World Elo in every one of those ${Y} years.` : `Better than World Elo in ${yE} of ${Y} years.`]);
    if (d.live && d.live.n >= 20) o.push([`Of our last ${d.live.n} published forecasts, we called ${d.live.hit} right.`, 'Every one saved before kick-off, and checked after.']);
    if (yF === Y) o.push([`FIFA's own ranking method hasn't beaten ours in a single year since ${d.since}.`, `${yF} years out of ${Y}.`]);
    return {open:o, body:[], ask:'Which result did nobody see coming this year?'};
  },
  windowRecord(d){
    const o = [], so = d.mode === 'mid' ? ' so far' : '', C = d.cmp, U = (d.ups || [])[0], S = d.strong, T = d.tally || {won:d.hits, dec:d.n};
    o.push([`We picked the winner in ${T.won} of ${T.dec} matches this window${so}.`,
      C && C.n >= 10 && C.us > C.elo && C.us > C.fifa ? `On the ${C.n} with a winner: Formline ${C.us}, World Elo ${C.elo}, FIFA's method ${C.fifa}.` : 'Every forecast was published before kick-off.']);
    if (S && S.n >= 10) o.push([`When we made a side a 70% favourite or more this window, they won ${S.hits} of ${S.n}.`, `The winner picked in ${T.won} of ${T.dec} overall.`]);
    if (U){ const s = U.w === undefined ? U.o : U.w, w = s === 0 ? U.home : U.away, l = s === 0 ? U.away : U.home, c = U.up === undefined ? U.got : U.up;
      o.push([U.pen ? `${w} had ${aPct(c)} chance of getting past ${l}. They went through on penalties.` : `${w} had ${aPct(c)} chance against ${l}. They won ${Math.max(U.hs, U.as)}–${Math.min(U.hs, U.as)}.`, `The biggest shock of the window${so}.`]); }
    return {open:o, body:[], ask:'Which result surprised you most this window?'};
  }
};

/* {list:[opening text, …], x:the X post} or null for kinds of post that keep their own text. url: the post's link (kept on
   its own line at the end, so Bluesky gets it and the review issue moves it into a reply on X). flagged(name) gives a
   team's flag emoji with a space, or ''. */
export function openingsFor(type, d, {url = '', listLines = []} = {}){
  const f = OPEN[{onThisDay:'onthisday'}[type] || type];
  if (!f) return null;
  const O = f(d), list = O.open.map(l => l.filter(Boolean).join('\n')).filter((t, i, s) => t && s.indexOf(t) === i).slice(0, 5);
  if (!list.length) return null;
  const body = O.list ? listLines : (O.body || []).filter(Boolean);
  const make = (lines, ask) => [list[0], lines.join('\n'), ask, url].filter(Boolean).join('\n\n');
  let lines = body.slice(), x = make(lines, O.ask);
  while (xLength(x) > 280 && lines.length) { lines.pop(); x = make(lines, O.ask); }
  if (xLength(x) > 280) x = make([], '');
  return {list, x, ask:O.ask};
}
