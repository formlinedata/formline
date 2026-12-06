// The weekly Wikipedia sweep (Seb, 5 Dec 2026). The nightly reader (wikiresults.mjs) looks back 60 days only, so a match
// the archive and API-Football both lack and that is older than that was never looked for: the one-off sweep of 5 Dec
// found San Marino 3–0 Gibraltar (women, March 2026) and a dozen more that way. Here, once a week, every active team's
// main article and results article is read again and each finished match of the last year compared with the data. What
// the data lacks goes on the cross-check list; nothing is added on its own (two Wikipedia pages are one record, and a
// single page is often wrong: Croatia v Kosovo and Gibraltar v Croatia, March and April 2026, had their dates swapped).
//
// The pages are read a share at a time on full runs (`limit` a run), so a cycle takes a few nights; a new cycle starts
// once the last one is done and a week has passed since it began. What each page said is kept in the state between runs
// (build/store/wiki-sweep.json), with the list of matches still missing. Never throws.
import {codeOf} from './fifacodes.mjs';
import {pageResults, tournamentFor} from './wikiresults.mjs';
import {api} from './wikivenues.mjs';

const DAY = 864e5;
const dayNum = d => Math.round(Date.parse(d + 'T00:00:00Z') / DAY);
const iso = n => new Date(n * DAY).toISOString().slice(0, 10);
const pairKey = (a, b) => [a, b].sort().join('|');

/* g: 'women' or 'men'. known: every row the data holds or holds back ({date, home_team, away_team}). teams: the archive's
   team names. cache: the shared Wikipedia cache (its `titles`, resolved by the nightly reader). state: this gender's part
   of wiki-sweep.json, changed in place. Returns {stats, fresh}: fresh is the matches newly found missing this run. */
export async function wikiSweep({g = 'women', known, teams, cache, state, today, fetchImpl = globalThis.fetch, days = 366,
  everyDays = 7, limit = 150, pauseMs = 0, mapTournament, tournaments, log = () => {}}){
  const stats = {asked:0, pages:0, errors:0};
  const t0 = dayNum(today), from = iso(t0 - days), to = iso(t0 - 1);
  state.pages = state.pages || {};
  state.missing = state.missing || [];
  /* A new cycle once the last is done and a week has passed since it began. */
  if (!state.started || (state.done && t0 - dayNum(state.started) >= everyDays)){
    state.started = today; state.done = null; state.read = []; state.pages = {};
  }
  state.read = state.read || [];
  /* The teams that played in the last three years, and their pages as the nightly reader found them. */
  const recent = new Set(); for (const r of known) if (dayNum(r.date) >= t0 - 3*365){ recent.add(r.home_team); recent.add(r.away_team); }
  const pages = new Map();   // title → owner (a team's two pages are one voice)
  for (const t of [...recent].filter(t => teams.has(t)).sort()){
    const T = (cache.titles || {})[g + '|' + t]; if (!T) continue;
    for (const p of [T.title, T.main]) if (p && !pages.has(p)) pages.set(p, t);
  }
  /* This cycle's share: pages not yet read since it began. */
  const readNow = new Set(state.read);
  const due = [...pages.keys()].filter(p => !readNow.has(p));
  if (!state.done && fetchImpl){
    for (const title of due){
      if (stats.asked >= limit) break;
      try {
        if (pauseMs && stats.asked) await new Promise(r => setTimeout(r, pauseMs));
        stats.asked++;
        const j = await api(fetchImpl, {action:'parse', page:title, prop:'wikitext', redirects:'1'});
        const text = j.parse && (typeof j.parse.wikitext === 'string' ? j.parse.wikitext : j.parse.wikitext && j.parse.wikitext['*']);
        state.pages[title] = {read:today, results:text ? pageResults(text, from, to).map(m => ({date:m.date, t1:m.t1, t2:m.t2, hs:m.hs, as:m.as, comp:m.comp, ...(m.link ? {link:m.link} : {})})) : []};
        state.read.push(title); readNow.add(title);
        stats.pages++;
      } catch(e){ stats.errors++; log('Wikipedia sweep: ' + title + ': ' + e.message); if (stats.errors >= 5) break; }
    }
  }
  /* Pages no team owns any more are dropped. */
  for (const title of Object.keys(state.pages)) if (!pages.has(title)) delete state.pages[title];
  const left = [...pages.keys()].filter(p => !readNow.has(p)).length;
  stats.left = left;
  /* Held: the same two teams within two days, whatever the score (a date a day out, or a score the pages disagree on, is
     the cross-check's business, not a missing match). */
  const held = new Map(); for (const r of known){ const k = pairKey(r.home_team, r.away_team); if (!held.has(k)) held.set(k, []); held.get(k).push(dayNum(r.date)); }
  const isHeld = (a, b, d) => (held.get(pairKey(a, b)) || []).some(x => Math.abs(x - d) <= 2);
  /* A match listed earlier that the data has since gained comes off the list on every run. */
  state.missing = state.missing.filter(x => !isHeld(x.home, x.away, dayNum(x.date)));
  let fresh = [];
  if (!state.done && left === 0 && pages.size){
    const byCode = new Map(); for (const t of teams){ const c = codeOf(t); if (c && !byCode.has(c)) byCode.set(c, t); }
    const groups = new Map();
    for (const [title, P] of Object.entries(state.pages)){
      for (const m of P.results || []){
        if (m.date < from || m.date > to) continue;
        const home = byCode.get(m.t1), away = byCode.get(m.t2);
        if (!home || !away || home === away) continue;
        const id = m.date + '|' + pairKey(home, away);
        if (!groups.has(id)) groups.set(id, {m, home, away, scores:new Set(), owners:new Set(), titles:new Set()});
        const G = groups.get(id);
        G.scores.add(home < away ? m.hs + '-' + m.as : m.as + '-' + m.hs);
        G.owners.add(pages.get(title)); G.titles.add(title);
      }
    }
    const before = new Set(state.missing.map(x => x.date + '|' + pairKey(x.home, x.away)));
    const list = [];
    for (const [id, G] of groups){
      if (isHeld(G.home, G.away, dayNum(G.m.date))) continue;
      /* Youth and other uncounted competitions are not looked for. */
      if (!tournamentFor(G.m.comp, g, mapTournament, tournaments, G.m.link)) continue;
      const x = {g, date:G.m.date, home:G.home, away:G.away, score:G.m.hs + '-' + G.m.as, comp:G.m.comp || '',
        pages:G.owners.size, ...(G.scores.size > 1 ? {scoresDiffer:1} : {}),
        source:'https://en.wikipedia.org/wiki/' + encodeURIComponent([...G.titles][0].replace(/ /g, '_')).replace(/%2F/g, '/'),
        found:(state.missing.find(o => o.date + '|' + pairKey(o.home, o.away) === id) || {}).found || today};
      list.push(x);
      if (!before.has(id)) fresh.push(x);
    }
    state.missing = list.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.home < b.home ? -1 : 1));
    state.done = today;
    state.pages = {};   // what the pages said is needed only until the cycle's list is made
    log('Wikipedia sweep (' + g + '): ' + pages.size + ' pages, ' + list.length + ' matches missing, ' + fresh.length + ' new');
  }
  stats.started = state.started; stats.done = state.done; stats.missing = state.missing.length; stats.fresh = fresh.length;
  return {stats, fresh};
}
