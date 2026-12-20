// Nightly data build for Formline.
//
//   node build/update.mjs
//
// 1. Downloads the open archives (martj42 men's and women's results, shootouts, former names).
// 2. If APIFOOTBALL_KEY is set, fills the gap between the archive's last match and today, and collects the next
//    fortnight's fixtures, from API-Football. Results it has already collected are kept in build/store.
// 3. Writes data/men.json and data/women.json (archive plus gap-filler, compact), data/fixtures.json and
//    data/status.json. The site reads these when it is served from the same place; opened any other way it falls
//    back to the archive on GitHub.
//
// The plan is read from API-Football's /status first (it costs nothing). On the free plan a run makes at most
// API_BUDGET requests (default 80), 6.5 s apart. On a paid plan the run may use up to half of what is left of the
// day's quota (at most 1500, or 60 for a light run), paced at half the per-minute limit. The plan, its end date and
// the requests used go into status.json, with a notice when the paid plan is about to end or has ended.
//
// RUN_MODE=light (the runs through the day): does nothing, and spends nothing, unless a national-team match is on
// yesterday, today or tomorrow; then it asks only about those three days. The nightly run is RUN_MODE=full.
//
// Environment: APIFOOTBALL_KEY (optional), API_BUDGET (free-plan requests per run, default 80), RUN_MODE,
// ARCHIVE_DIR (read the archives from a local folder with men/ and women/ subfolders instead of downloading; used by
// the tests), TODAY (YYYY-MM-DD, for tests), API_GAP_MS (pause between requests; overrides the plan's pacing).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCSV, toCSV} from './lib/csv.mjs';
import {makeTeamMatcher, makeTournamentMapper, archiveCountry} from './lib/names.mjs';
import {wikiVenues, isTBD, feedHas} from './lib/wikivenues.mjs';
import {wikiResults, tournamentFor, teamPageVenue} from './lib/wikiresults.mjs';
import {wikiSweep} from './lib/wikisweep.mjs';
import {makeClient, mapFixture, planStatus, isFreePlan} from './lib/apifootball.mjs';
import {loadModel} from './lib/model.mjs';
import {survey as clubSurvey} from './lib/clubsurvey.mjs';
import {updateRecord} from './lib/forecasts.mjs';
import {sweep as apiAudit, heldIndex} from './lib/apiaudit.mjs';
import {wikiCheck} from './lib/wikicheck.mjs';

/* Tournaments postponed by their organiser whose old dates API-Football still lists (checked by hand). The AFC moved the
   2027 Asian Cup from January 2027 to 23 December 2027 to 21 January 2028 (AFC announcement). */
export const POSTPONED = [{tournament:/^AFC Asian Cup$/, before:'2027-12-01'}];
const ROOT = process.env.FORMLINE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORE = path.join(ROOT, 'build', 'store'), DATA = path.join(ROOT, 'data');
const RAW = {
  men: 'https://raw.githubusercontent.com/martj42/international_results/master/',
  women: 'https://raw.githubusercontent.com/martj42/womens-international-results/master/'
};
const DAY = 864e5;
const GAP_COLS = ['date','home_team','away_team','home_score','away_score','tournament','city','country','neutral',
  'kickoff','venue_id','api_id','league','shootout_winner','unmapped_tournament','updated','wiki_country'];

const iso = ts => new Date(ts).toISOString().slice(0, 10);
const dayNum = d => Math.round(Date.parse(d + 'T00:00:00Z') / DAY);
const readJSON = (f, dflt) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return dflt; } };
/* Fixtures known to be called off that a Wikipedia page or the feed still lists (build/store/fixture-drops.json, each
   {g, date, home, away, why, source}): never shown or forecast. Matched either way round and a day either side. Added by
   hand, as with the warm-ups and old group matches that the Asian Cup's move to December 2027 cancelled (17 Dec 2026);
   an entry can go once its day has passed. */
const droppedFixture = (g, date, h, a) => readJSON(path.join(STORE, 'fixture-drops.json'), []).some(d => d.g === g &&
  Math.abs(dayNum(d.date) - dayNum(date)) <= 1 && ((d.home === h && d.away === a) || (d.home === a && d.away === h)));
const writeJSON = (f, v, pretty) => { fs.mkdirSync(path.dirname(f), {recursive:true}); fs.writeFileSync(f, JSON.stringify(v, null, pretty ? 1 : 0) + '\n'); };

async function readArchive(g, file){
  if (process.env.ARCHIVE_DIR){
    const f = path.join(process.env.ARCHIVE_DIR, g, file);
    return fs.existsSync(f) ? parseCSV(fs.readFileSync(f, 'utf8')) : null;
  }
  const res = await fetch(RAW[g] + file);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('archive download failed: ' + file + ' (' + g + ') HTTP ' + res.status);
  return parseCSV(await res.text());
}

/* Archive pair key: the same two teams, either way round. */
const pairKey = (a, b) => [a, b].sort().join('|');

/* Results added by hand (build/store/manual-<g>.csv), for matches neither the archive nor API-Football has, such as the
   2024 CONCACAF W Gold Cup, missing from the women's archive. Columns as the archive's, plus shootout_winner and source
   (where the result was checked). A row the archive or the gap-filler already holds (the same two teams within two
   days) is skipped, so a match the archive adds later never counts twice. */
export function manualRows(manual, rows){
  /* Scores are kept the same way round for both spellings of a pair (first name in sorted order first). */
  const sc = r => { const first = [r.home_team, r.away_team].sort()[0] === r.home_team; return first ? r.home_score + '-' + r.away_score : r.away_score + '-' + r.home_score; };
  const seen = new Map();
  for (const r of rows){ const k = pairKey(r.home_team, r.away_team); if (!seen.has(k)) seen.set(k, []); seen.get(k).push([dayNum(r.date), sc(r)]); }
  /* A row marked separate (column `separate`, TRUE) is known to be a different match from one the same two teams played
     within two days (a two-match series), so it only drops out when the archive holds that very score. */
  return manual.filter(r => { const ds = seen.get(pairKey(r.home_team, r.away_team)), d = dayNum(r.date), sep = String(r.separate || '').toUpperCase() === 'TRUE';
    return !(ds && ds.some(([x, s]) => Math.abs(x - d) <= 2 && (!sep || s === sc(r)))); });
}
/* A feed row that came with no town (the feed often has none for small nations' friendlies) takes the place from a
   hand-added row for the same match: the same home and away sides within two days, with the same score. The hand-added
   row itself drops out as a copy (manualRows), so without this its town and country would be lost. Returns new rows;
   the feed's own rows, written to the store, are not changed. */
export function placeFromManual(gap, manual){
  const by = new Map();
  for (const m of manual){ if (!m.city) continue; const k = m.home_team + '|' + m.away_team; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
  return gap.map(r => {
    if (r.city) return r;
    const m = (by.get(r.home_team + '|' + r.away_team) || []).find(x => Math.abs(dayNum(x.date) - dayNum(r.date)) <= 2
      && String(x.home_score) === String(r.home_score) && String(x.away_score) === String(r.away_score));
    return m ? {...r, city:m.city, country:m.country || r.country, neutral:m.neutral || r.neutral} : r;
  });
}
/* Women's results found on Wikipedia by the nightly run (see lib/wikiresults.mjs): kept in build/store/wikifill-women.csv,
   with the page each came from and the day it was found. Like hand-added rows, a row the archive, the gap-filler or the
   hand-added file holds (the same two teams within two days) drops out. */
export const WIKI_COLS = ['date','home_team','away_team','home_score','away_score','tournament','city','country','neutral','shootout_winner','source','found'];
const readStoreCSV = f => fs.existsSync(f) ? parseCSV(fs.readFileSync(f, 'utf8')) : [];

/* Gap-filler rows that the archive now covers are dropped: the same two teams within two days, or anything a
   week or more before the archive's last match (by then the archive is the record). */
export function prune(gap, archive){
  if (!archive.length) return gap;
  const end = dayNum(archive[archive.length - 1].date);
  const seen = new Map();
  for (const r of archive){ const d = dayNum(r.date); if (d < end - 60) continue;
    const k = pairKey(r.home_team, r.away_team); if (!seen.has(k)) seen.set(k, []); seen.get(k).push(d); }
  return gap.filter(r => {
    const d = dayNum(r.date);
    if (d <= end - 7) return false;
    const ds = seen.get(pairKey(r.home_team, r.away_team));
    return !(ds && ds.some(x => Math.abs(x - d) <= 2));
  });
}

/* Dates to ask the API about this run: the recent and coming days every time, then older days not yet settled,
   newest first. A day is settled once it has been fetched three or more days after it. Yesterday, today and
   tomorrow come first: they are all the free plan covers, so they must not wait behind days it will refuse. */
export function planDates(today, earliest, fetched, mode, ahead = 14){
  const t = dayNum(today), out = [t - 1, t, t + 1];
  if (mode === 'light') return out.map(d => iso(d * DAY));
  out.push(t - 2, t - 3);
  for (let d = t + 2; d <= t + ahead; d++) out.push(d);
  for (let d = t - 4; d >= dayNum(earliest); d--){
    const when = fetched[iso(d * DAY)];
    if (!when || dayNum(when) < d + 3) out.push(d);
  }
  return out.map(d => iso(d * DAY));
}

/* Where a match is played, worked out from what is known, best first:
   1. the venue's country from API-Football (venue_src 'api');
   2. the city, looked up in the archive's own record of where each city is (venue_src 'city');
   2b. the match box on Wikipedia (venue_src 'wiki'): the competition's articles, the teams' results articles and their main
       articles, for fixtures the API has no venue for yet and for held results it never had one for (wiki_country);
   3. finals tournaments and other events played in one place are neutral, except for the hosts (venue_src 'event');
   4. otherwise the first-named team is taken to be at home (venue_src 'assumed').
   Home advantage only goes to a team playing in its own country, as everywhere else on the site. Recomputed every run,
   so a venue announced late replaces the guess. */
export const NEUTRAL_EVENTS = new Set(['FIFA World Cup', 'UEFA Euro', 'Copa América', 'African Cup of Nations', 'AFC Asian Cup', 'Gold Cup',
  'CONCACAF Gold Cup', 'Oceania Nations Cup', 'OFC Nations Cup', 'Olympic Games', 'Confederations Cup', 'Arab Cup', 'Gulf Cup', 'COSAFA Cup',
  'CECAFA Cup', 'African Nations Championship', 'AFF Championship', 'ASEAN Championship', 'SAFF Cup', 'EAFF Championship', 'WAFF Championship', 'CAFA Nations Cup',
  'FIFA Series', 'King\'s Cup', 'Intercontinental Cup', 'Kirin Cup', 'Kirin Challenge Cup', 'Pacific Games', 'Island Games',
  'CONMEBOL–UEFA Cup of Champions', 'Euro', 'AFC Championship', 'African Championship', 'CONCACAF Championship', 'OFC Championship',
  'Algarve Cup', 'SheBelieves Cup', 'Pinatar Cup', 'Cyprus Cup', 'Turkish Women\'s Cup']);
/* Hosts of the finals coming up (tournament|year). Add each edition when its hosts are decided. */
export const EVENT_HOSTS = {'FIFA World Cup|2026':['United States', 'Canada', 'Mexico'], 'AFC Asian Cup|2027':['Saudi Arabia'],
  'African Cup of Nations|2027':['Kenya', 'Uganda', 'Tanzania'], 'FIFA World Cup|2027':['Brazil'], 'Arab Cup|2025':['Qatar'],
  'Gold Cup|2027':['United States'], 'UEFA Euro|2028':['England', 'Republic of Ireland', 'Scotland', 'Wales'], 'SheBelieves Cup|2027':['United States'],
  'Algarve Cup|2027':['Portugal'], 'Kirin Cup|2026':['Japan'], 'Kirin Challenge Cup|2026':['Japan'], 'King\'s Cup|2026':['Thailand']};
export const PART_OF = {Zanzibar:'Tanzania'};
export const cityKey = c => String(c || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
/* city -> country from the archive: the country each city appears with most often. */
export function cityCountries(rows){
  const n = new Map();
  for (const r of rows){ if (!r.city || !r.country) continue; const k = cityKey(r.city); const m = n.get(k) || new Map(); m.set(r.country, (m.get(r.country) || 0) + 1); n.set(k, m); }
  const out = new Map(); for (const [k, m] of n) out.set(k, [...m.entries()].sort((a, b) => b[1] - a[1])[0][0]);
  return out;
}
export function placeRow(r, venues, cities){
  const v = r.venue_id && venues[r.venue_id];
  /* A territory with a team of its own counts as its country when that country's team plays there and the territory's
     own team does not: Tanzania v Nigeria in Zanzibar City (November 2026) is a home match for Tanzania, as the archive
     has Tanzania's earlier matches there. */
  const set = (country, src) => {
    const parent = PART_OF[country];
    if (parent && (r.home_team === parent || r.away_team === parent) && r.home_team !== country && r.away_team !== country) country = parent;
    r.country = country; r.neutral = country === r.home_team || country === r.away_team ? 'FALSE' : 'TRUE'; r.venue_src = src; };
  /* A city saved from a placeholder box ("TBD") before November 2026's fix: dropped. */
  if (isTBD(r.city)) r.city = '';
  if (r.wiki && isTBD(r.wiki.city)) r.wiki.city = '';
  if (v && v.country){ if (!r.city && v.city) r.city = v.city; set(archiveCountry(v.country), 'api'); return r; }
  const fromCity = r.city && cities ? cities.get(cityKey(r.city)) : null;
  if (fromCity){ set(fromCity, 'city'); return r; }
  if (r.wiki && r.wiki.country){ if (!r.city) r.city = r.wiki.city; set(r.wiki.country, 'wiki'); return r; }
  if (r.wiki_country){ set(r.wiki_country, 'wiki'); return r; }
  if (NEUTRAL_EVENTS.has(r.tournament)){
    const hosts = EVENT_HOSTS[r.tournament+'|'+String(r.date || '').slice(0, 4)] || [];
    const host = hosts.includes(r.home_team) ? r.home_team : hosts.includes(r.away_team) ? r.away_team : null;
    if (host) set(host, 'event'); else { r.country = ''; r.neutral = 'TRUE'; r.venue_src = 'event'; }
    return r;
  }
  set(r.home_team, 'assumed');
  return r;
}

/* Compact form the site loads: shared string tables and one short array per match. */
export function compact(g, rows, shootouts, former, meta){
  const strings = new Map(), S = [];
  const sid = s => { s = s || ''; let i = strings.get(s); if (i === undefined){ i = S.length; strings.set(s, i); S.push(s); } return i; };
  // Rows in date order; the first field is the gap in days from the previous match, which keeps the file small.
  rows = rows.slice().sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
  let prev = 0;
  const m = rows.map(r => { const d = dayNum(r.date), gap = d - prev; prev = d; return [gap, sid(r.home_team), sid(r.away_team), +r.home_score, +r.away_score, sid(r.tournament),
    String(r.neutral).toUpperCase() === 'TRUE' ? 1 : 0, sid(r.city), sid(r.country), r.src === 'gapfill' ? 1 : r.src === 'manual' ? 2 : r.src === 'wiki' ? 3 : 0]; });
  const so = shootouts.map(r => [dayNum(r.date), sid(r.home_team), sid(r.away_team), sid(r.winner)]);
  const fm = (former || []).map(r => [r.current, r.former, r.start_date, r.end_date]);
  return {v:1, gender:g, built:meta.built, archive:meta.archive, gapfill:meta.gapfill, ...(meta.manual ? {manual:meta.manual} : {}), ...(meta.wiki ? {wiki:meta.wiki} : {}), s:S, m, so, former:fm};
}

/* Requests allowed this run and the pause between them, from the plan. */
export function pacing(plan, mode, env = process.env){
  const paid = !plan.error && !isFreePlan(plan);
  let budget, gapMs;
  if (paid){
    const left = plan.limitDay ? Math.floor(plan.limitDay / 2) - (plan.usedToday || 0) : 500;   // never more than half the day's quota
    budget = Math.max(0, Math.min(mode === 'light' ? 60 : 1500, left));
    gapMs = plan.perMinute ? Math.max(250, Math.ceil(120000 / plan.perMinute)) : 2500;          // half the per-minute limit
  } else {
    budget = +(env.API_BUDGET || 80);
    gapMs = 6500;
  }
  if (env.API_GAP_MS != null && env.API_GAP_MS !== '') gapMs = +env.API_GAP_MS;
  return {paid, budget, gapMs};
}

/* A line for status.json when the paid plan is ending or has ended. */
export function planNotice(plan, paid, before, today){
  if (paid && plan.end){
    const days = dayNum(String(plan.end).slice(0, 10)) - dayNum(today);
    if (days <= 7) return 'The paid API plan (' + plan.name + ') ends on ' + String(plan.end).slice(0, 10) + (days >= 0 ? ', in ' + days + ' day' + (days === 1 ? '' : 's') : '') + '.';
  }
  if (!paid && before && before.paid) return 'Back on the free API plan: the paid plan (' + before.name + ') ended' + (before.end ? ' on ' + String(before.end).slice(0, 10) : '') +
    '. Only yesterday to tomorrow can be fetched now.';
  return null;
}

/* Write a data file only when something other than its build time changed, so the runs through the day do not
   add a new copy of a 1.5 MB file to the history every hour. */
function writeIfChanged(f, v){
  const old = readJSON(f, null), strip = o => o && JSON.stringify({...o, built:null});
  if (old && strip(old) === strip(v)) return false;
  writeJSON(f, v); return true;
}

export async function run(){
  const today = process.env.TODAY || iso(Date.now());
  const built = new Date().toISOString();
  const mode = process.env.RUN_MODE === 'light' ? 'light' : 'full';
  const state = readJSON(path.join(STORE, 'state.json'), {fetched:{}});
  state.watch = state.watch || {};
  // v2: team names added on 25 Oct 2026 (Bosnia-Herzegovina, Central Africa, French Guyana). Ask again about the last
  // 30 days once, so matches dropped as unknown before are picked up.
  if ((state.v || 1) < 2){ const cut = dayNum(today) - 30; for (const d of Object.keys(state.fetched)) if (dayNum(d) >= cut) delete state.fetched[d]; state.v = 2; }
  const venues = readJSON(path.join(STORE, 'venues.json'), {});
  const fixturesStore = readJSON(path.join(STORE, 'fixtures.json'), {});

  // A light run only works when a national-team match is on yesterday, today or tomorrow (from the fixture list,
  // or a match that was still being played at the last look).
  if (mode === 'light'){
    const t = dayNum(today), near = d => d && dayNum(d) >= t - 1 && dayNum(d) <= t + 1;
    const on = Object.values(fixturesStore).some(r => near(r.date)) || Object.keys(state.watch).some(near);
    if (!on || !process.env.APIFOOTBALL_KEY){ console.log('Light run: no national-team match within a day, nothing to do.'); return {idle:true}; }
  }
  const status = {built, today, mode, api:{keyPresent:!!process.env.APIFOOTBALL_KEY}, unmatched:{}, unmappedTournaments:{}, skipped:{}};

  // 1. Archives
  const A = {}, SO = {}, gap = {};
  for (const g of ['men', 'women']){
    A[g] = (await readArchive(g, 'results.csv')) || [];
    if (!A[g].length) throw new Error('empty archive: ' + g);
    A[g].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    SO[g] = (await readArchive(g, 'shootouts.csv')) || [];
    const f = path.join(STORE, 'gapfill-' + g + '.csv');
    gap[g] = fs.existsSync(f) ? parseCSV(fs.readFileSync(f, 'utf8')) : [];
  }
  const former = await readArchive('men', 'former_names.csv');
  const ends = {men: A.men[A.men.length - 1].date, women: A.women[A.women.length - 1].date};
  const cities = cityCountries(A.men.concat(A.women));
  status.seen = {men:{results:0, latest:null}, women:{results:0, latest:null}};

  // 2. Gap-filler
  if (process.env.APIFOOTBALL_KEY){
    const teams = {men:new Set(), women:new Set()}, tours = {men:new Set(), women:new Set()};
    for (const g of ['men', 'women']) for (const r of A[g]){ teams[g].add(r.home_team); teams[g].add(r.away_team); tours[g].add(r.tournament); }
    const matchTeam = makeTeamMatcher(teams), mapTournament = makeTournamentMapper(tours);
    const plan = await planStatus({key:process.env.APIFOOTBALL_KEY});
    const pace = pacing(plan, mode);
    const notice = planNotice(plan, pace.paid, state.plan, today);
    if (!plan.error) state.plan = {name:plan.name, end:plan.end, paid:pace.paid, seen:today};
    const client = makeClient({key:process.env.APIFOOTBALL_KEY, budget:pace.budget, gapMs:pace.gapMs, log: m => console.log(m)});
    const earliest = iso(dayNum(ends.men < ends.women ? ends.men : ends.women) * DAY + DAY);
    const byId = {men:new Map(gap.men.map(r => [String(r.api_id), r])), women:new Map(gap.women.map(r => [String(r.api_id), r]))};
    // How far ahead to look for fixtures: 60 days on a paid plan (about 60 requests a night), two weeks on the free one.
    const ahead = pace.paid ? +(process.env.FIXTURE_DAYS || 60) : 14;
    for (const date of planDates(today, earliest, state.fetched, mode, ahead)){
      if (!client.covers(date)) continue;          // outside what the plan allows: no request spent
      const list = await client.fixturesOn(date);
      if (list === null) break;
      if (list.outside || list.failed) continue;
      const wikiKept = {};   // what Wikipedia found (venue, or the real date) survives the day being asked about again
      /* A match only Wikipedia lists stays: the feed's answer for the day says nothing about it. (Until 16 Nov 2026 it
         went here, on the first match-day run after each full run, and its forecast with it: Tahiti v Cook Islands.)
         Step 3 drops it once the feed has the match. */
      for (const k of Object.keys(fixturesStore)) if (fixturesStore[k].date === date && !fixturesStore[k].wikiOnly){ if (fixturesStore[k].wiki) wikiKept[k] = fixturesStore[k].wiki; delete fixturesStore[k]; }
      delete state.watch[date];
      let unknownHere = false;
      for (const f of list){
        const x = mapFixture(f, matchTeam, mapTournament);
        if (x.skip && /^status (1H|HT|2H|ET|BT|P|SUSP|INT|LIVE)$/.test(x.skip)) state.watch[date] = true;   // being played now: look again on the next run
        if (x.skip){
          if (x.skip === 'unmatched'){ unknownHere = true; x.names.forEach(n => status.unmatched[n] = (status.unmatched[n] || 0) + 1); }
          else status.skipped[x.skip] = (status.skipped[x.skip] || 0) + 1;
          continue;
        }
        if (x.row.unmapped_tournament) status.unmappedTournaments[x.row.league] = (status.unmappedTournaments[x.row.league] || 0) + 1;
        if (x.kind === 'result'){ x.row.updated = built;
          /* The venue Wikipedia gave while this was still a fixture stays with the result. */
          const was = byId[x.gender].get(String(x.row.api_id)), wv = wikiKept[x.row.api_id];
          if (was && was.wiki_country){ x.row.wiki_country = was.wiki_country; if (!x.row.city && was.city) x.row.city = was.city; }
          else if (wv && wv.country){ x.row.wiki_country = wv.country; if (!x.row.city && wv.city && !isTBD(wv.city)) x.row.city = wv.city; }
          byId[x.gender].set(String(x.row.api_id), x.row);
          const S = status.seen[x.gender]; S.results++; if (!S.latest || x.row.date > S.latest) S.latest = x.row.date; }
        else fixturesStore[x.row.api_id] = {...x.row, gender:x.gender, ...(wikiKept[x.row.api_id] ? {wiki:wikiKept[x.row.api_id]} : {})};
      }
      if (unknownHere) delete state.fetched[date];   // a team we could not name: ask about this day again next run
      else state.fetched[date] = today;
      console.log(date + ': ' + list.length + ' fixtures from the API');
    }
    // venues for rows and fixtures still missing a country
    const need = new Set();
    for (const g of ['men', 'women']) for (const r of byId[g].values()) if (r.venue_id && !venues[r.venue_id]) need.add(r.venue_id);
    for (const r of Object.values(fixturesStore)) if (r.venue_id && !venues[r.venue_id]) need.add(r.venue_id);
    for (const id of need){
      const v = await client.venue(id);
      if (v === null) break;
      if (v.failed) continue;
      venues[id] = v[0] ? {name:v[0].name || '', city:v[0].city || '', country:v[0].country || ''} : {name:'', city:'', country:''};
    }
    for (const g of ['men', 'women']) gap[g] = [...byId[g].values()];
    // cross-check: older days asked about again and set beside what the site holds (full runs on the paid plan; a
    // report in build/store/api-audit.json, nothing added; see lib/apiaudit.mjs)
    if (mode === 'full' && pace.paid && process.env.API_AUDIT !== '0'){
      try {
        const rd = f => readStoreCSV(path.join(STORE, f));
        /* The site's own corrections, read from the page, so a score it has already put right is not listed again. */
        let fixes = null; try { fixes = JSON.parse(loadModel(process.env.SITE_HTML || path.join(ROOT, 'index.html')).run('JSON.stringify(CORRECTIONS)')); } catch(e){ console.log('API cross-check: the site\'s corrections could not be read (' + e.message + ')'); }
        const held = heldIndex({men:A.men.concat(gap.men, rd('manual-men.csv'), rd('wikifill-men.csv')), women:A.women.concat(gap.women, rd('manual-women.csv'), rd('wikifill-women.csv'))}, fixes);
        const report = readJSON(path.join(STORE, 'api-audit.json'), {});
        state.audit = state.audit || {};
        status.apiAudit = await apiAudit({client, state:state.audit, report, held, today, end:ends.men < ends.women ? ends.men : ends.women,
          from:process.env.API_AUDIT_FROM || '2014-11-01', perRun:+(process.env.API_AUDIT_DAYS || 200), mapFixture, matchTeam, mapTournament, settled:readJSON(path.join(STORE, 'api-audit-settled.json'), []), log: m => console.log(m)});
        writeJSON(path.join(STORE, 'api-audit.json'), report, true);
        console.log('API cross-check: ' + JSON.stringify(status.apiAudit));
      } catch(e){ status.apiAudit = {error:e.message}; }
    }
    // club football groundwork: what the API covers, once a week on full runs (one request; nothing shown on the site)
    if (mode === 'full' && process.env.CLUB_SURVEY !== '0'){
      const dir = path.join(STORE, 'clubs');
      const r = await clubSurvey({get: () => client.leagues(), state, today, log: m => console.log(m),
        write: sum => { fs.mkdirSync(dir, {recursive:true}); writeIfChanged(path.join(dir, 'coverage.json'), sum); }});
      status.clubs = r || (state.clubSurvey ? {checked:state.clubSurvey} : null);
    }
    status.api = {keyPresent:true, ...client.stats,
      plan: plan.error ? {error:plan.error} : {name:plan.name, end:plan.end, active:plan.active, limitDay:plan.limitDay,
        usedTodayBeforeRun:plan.usedToday, perMinute:plan.perMinute || client.stats.perMinute || null},
      paid: pace.paid, budget: pace.budget, notice};
  }

  // 2b. Wikipedia, for fixtures in the next 30 days that still have no venue (full runs only; never fatal)
  const wcache = readJSON(path.join(STORE, 'wiki-venues.json'), {});
  if (mode === 'full' && process.env.WIKI_VENUES !== '0'){
    const horizon = iso(dayNum(today) * DAY + 30 * DAY);
    const apiFx = Object.values(fixturesStore).filter(r => !r.wikiOnly);
    const open = apiFx.filter(r => r.date >= today && r.date <= horizon && !r.tbd &&
      ['assumed', 'event', 'wiki'].includes(placeRow({...r, wiki:null}, venues, cities).venue_src));
    const archTeams = {men:new Set(), women:new Set()};
    for (const g of ['men', 'women']) for (const r of A[g]) if (r.date >= '2018-01-01'){ archTeams[g].add(r.home_team); archTeams[g].add(r.away_team); }
    try {
      const W = await wikiVenues(open, wcache, {today, cities, cityKey, toArchive:archiveCountry, log: m => console.log(m), all:apiFx, teams:archTeams,
        fetchImpl: process.env.WIKI_FETCH === 'off' ? null : globalThis.fetch, limit:+(process.env.WIKI_LIMIT || 500)});
      for (const r of apiFx) r.wiki = W.found.get(String(r.api_id)) || null;
      /* Matches only Wikipedia lists (the API has no fixture for them): rebuilt on every full run, kept between runs. */
      for (const k of Object.keys(fixturesStore)) if (fixturesStore[k].wikiOnly) delete fixturesStore[k];
      for (const x of W.extra){
        if (droppedFixture(x.gender, x.date, x.home_team, x.away_team)) continue;
        const key = 'wiki:' + x.id;
        fixturesStore[key] = {date:x.date, kickoff:x.kickoff || '', home_team:x.home_team, away_team:x.away_team, tournament:x.tournament,
          city:'', country:'', neutral:'', venue_id:'', api_id:key, league:x.tournament, unmapped_tournament:'', tbd:'', tbc:x.kickoff ? '' : 1,
          gender:x.gender, wikiOnly:1, wikiSource:x.source, pairDates:x.pairDates || [], wiki:{city:x.city, country:x.country, stadium:x.stadium}};
      }
      status.wiki = {open:open.length, ...W.stats};
    } catch(e){ status.wiki = {error:e.message}; }
  }

  // 2c. Wikipedia, for women's results that neither the archive nor API-Football has (full runs only; never fatal).
  // Small teams' friendlies (Libreville, November 2026) are on their Wikipedia pages within a day.
  const wikiFill = {women:readStoreCSV(path.join(STORE, 'wikifill-women.csv')), men:readStoreCSV(path.join(STORE, 'wikifill-men.csv'))};
  const manualOf = g => readStoreCSV(path.join(STORE, 'manual-' + g + '.csv'));
  /* What API-Football turned out to lack, kept in build/store/feed-gaps.json so each gap can be reported to them: a result
     or a fixture found on Wikipedia instead, and a fixture whose day passed with no result (a wrong date, as with
     Chinese Taipei v Kyrgyzstan in November 2026, or a match that was never played). */
  const feedGaps = [];
  const sweepState = readJSON(path.join(STORE, 'wiki-sweep.json'), {});
  const wikiURL = t => 'https://en.wikipedia.org/wiki/' + encodeURIComponent(String(t).replace(/ /g, '_')).replace(/%2F/g, '/');
  if (mode === 'full' && process.env.WIKI_RESULTS !== '0'){
    /* With matches in the next ten days every page is read daily, so a friendly the feed lacks shows before kick-off. */
    const soonFx = Object.values(fixturesStore).some(r => !r.wikiOnly && r.date >= today && dayNum(r.date) - dayNum(today) <= 10);
    for (const g of ['women', 'men']){
      const key = g === 'women' ? 'wikiResults' : 'wikiResultsMen';
      try {
        const tours = new Set(A[g].map(r => r.tournament)), mapT = makeTournamentMapper(g === 'men' ? {men:tours, women:new Set()} : {men:new Set(), women:tours});
        const known = A[g].concat(gap[g], manualOf(g), wikiFill[g]);
        const R = await wikiResults({g, known, teams:new Set(A[g].flatMap(r => [r.home_team, r.away_team])), cache:wcache, today, everyDays:soonFx ? 1 : 3,
          cities, cityKey, toArchive:archiveCountry, mapTournament:mapT, tournaments:tours, pauseMs:+(process.env.WIKI_PAUSE_MS || 400), log: m => console.log(m),
          fetchImpl: process.env.WIKI_FETCH === 'off' ? null : globalThis.fetch, limit:+(process.env.WIKI_RESULTS_LIMIT || (g === 'men' ? 520 : 240))});
        /* Men: a competition the archive has no name for is a small friendly tournament, filed as the archive would. */
        const named = R.rows.map(r => ({...r, comp:r.tournament, tournament:g === 'men' && !tours.has(r.tournament) ? 'Friendly' : r.tournament}));
        wikiFill[g] = wikiFill[g].concat(named.map(({comp, ...r}) => ({...r, found:today})));
        status[key] = R.stats;
        if (R.rows.length) console.log('Wikipedia results (' + g + '): added ' + R.rows.map(r => r.date + ' ' + r.home_team + ' ' + r.home_score + '-' + r.away_score + ' ' + r.away_team).join('; '));
        for (const r of named) feedGaps.push({kind:'result', g, date:r.date, home:r.home_team, away:r.away_team, score:r.home_score + '-' + r.away_score, comp:r.comp, source:r.source});
        /* Fixtures on a team's own page that the feed has no entry for (neither side within a week): shown and forecast
           like the ones found on competition pages (2b), and flagged. Rebuilt on every full run. */
        const recent = known.filter(r => dayNum(r.date) >= dayNum(today) - 2);
        const same = (f, x) => (f.home_team === x.home_team && f.away_team === x.away_team) || (f.home_team === x.away_team && f.away_team === x.home_team);
        let shown = 0;
        for (const x of R.upcoming || []){
          /* Not a match the feed has, on this day or (with no box of its own) within a week; nor one a competition's
             article already gave (2b). A second match between the two in the same week is kept (see feedHas). */
          const pairFx = Object.values(fixturesStore).filter(f => f.gender === g && same(f, x));
          const pairDates = x.pairDates || [];
          if (pairFx.some(f => f.wikiOnly && Math.abs(dayNum(f.date) - dayNum(x.date)) <= 1)) continue;
          if (feedHas(x.date, pairFx.filter(f => !f.wikiOnly).map(f => f.date), pairDates)) continue;
          if (recent.some(r => same(r, x) && Math.abs(dayNum(r.date) - dayNum(x.date)) <= 1)) continue;   // a box dated today, already played and held
          /* Not when either team already has a feed fixture within a day: a page with the wrong opponent in a box. */
          if (Object.values(fixturesStore).some(f => !f.wikiOnly && f.gender === g && [f.home_team, f.away_team].some(t => t === x.home_team || t === x.away_team) && Math.abs(dayNum(f.date) - dayNum(x.date)) <= 1)) continue;
          if (droppedFixture(g, x.date, x.home_team, x.away_team)) continue;
          let tour = tournamentFor(x.comp, g, mapT, tours, x.link); if (!tour) continue;
          if (g === 'men' && !tours.has(tour)) tour = 'Friendly';
          const k = 'wiki:' + x.id;
          fixturesStore[k] = {date:x.date, kickoff:x.kickoff || '', home_team:x.home_team, away_team:x.away_team, tournament:tour,
            city:'', country:'', neutral:'', venue_id:'', api_id:k, league:tour, unmapped_tournament:'', tbd:'', tbc:x.kickoff ? '' : 1,
            gender:g, wikiOnly:1, wikiSource:x.source, pairDates, wiki:{city:x.city, country:x.country, stadium:x.stadium}};
          feedGaps.push({kind:'fixture', g, date:x.date, home:x.home_team, away:x.away_team, comp:x.comp || '', source:wikiURL(x.source)}); shown++;
        }
        status[key].shown = shown;
      } catch(e){ status[key] = {error:e.message}; }
      /* The weekly sweep: every active team's pages read again for the whole of the last year, a share each full run, and
         what the data lacks put on the cross-check list (lib/wikisweep.mjs). Nothing is added to the site from it. */
      if (process.env.WIKI_SWEEP !== '0' && process.env.WIKI_FETCH !== 'off'){
        try {
          const tours = new Set(A[g].map(r => r.tournament)), mapT = makeTournamentMapper(g === 'men' ? {men:tours, women:new Set()} : {men:new Set(), women:tours});
          sweepState[g] = sweepState[g] || {};
          const S = await wikiSweep({g, known:A[g].concat(gap[g], manualOf(g), wikiFill[g]), teams:new Set(A[g].flatMap(r => [r.home_team, r.away_team])),
            cache:wcache, state:sweepState[g], today, mapTournament:mapT, tournaments:tours, pauseMs:+(process.env.WIKI_PAUSE_MS || 400),
            days:+(process.env.WIKI_SWEEP_DAYS || 366), limit:+(process.env.WIKI_SWEEP_LIMIT || 150), log: m => console.log(m)});
          for (const x of S.fresh) feedGaps.push({kind:'sweep', g, date:x.date, home:x.home, away:x.away, score:x.score, comp:x.comp, pages:x.pages, source:x.source});
          status[g === 'women' ? 'wikiSweep' : 'wikiSweepMen'] = S.stats;
        } catch(e){ status[g === 'women' ? 'wikiSweep' : 'wikiSweepMen'] = {error:e.message}; }
      }
    }
    writeJSON(path.join(STORE, 'wiki-sweep.json'), sweepState);
  }
  // the cross-check's list, looked up on Wikipedia: each entry is marked with what the two teams' pages said at the
  // time (see lib/wikicheck.mjs). Still a report only; a fault here leaves the list as the cross-check wrote it.
  if (mode === 'full' && status.apiAudit && !status.apiAudit.error && process.env.API_AUDIT_WIKI !== '0' && process.env.WIKI_FETCH !== 'off'){
    try {
      const report = readJSON(path.join(STORE, 'api-audit.json'), null);
      if (report){
        status.apiAudit.wiki = await wikiCheck({report, cache:wcache, today, limit:+(process.env.API_AUDIT_WIKI_LIMIT || 200), pauseMs:+(process.env.WIKI_PAUSE_MS || 400), log: m => console.log(m)});
        writeJSON(path.join(STORE, 'api-audit.json'), report, true);
        console.log('API cross-check, on Wikipedia: ' + JSON.stringify(status.apiAudit.wiki));
      }
    } catch(e){ status.apiAudit.wiki = {error:e.message}; }
  }
  writeJSON(path.join(STORE, 'wiki-venues.json'), wcache, true);

  // 2d. Venues from the two teams' own Wikipedia pages (read in 2c; no requests here, so every run), for fixtures and
  // held results that would otherwise be taken as a home match for the first-named team.
  {
    const known = new Set([...cities.values()]); for (const g of ['men', 'women']) for (const r of A[g]) if (r.date >= '2018-01-01'){ known.add(r.home_team); known.add(r.away_team); }
    const opt = {cities, cityKey, toArchive:archiveCountry, known};
    const guessed = r => ['assumed', 'event'].includes(placeRow({...r}, venues, cities).venue_src);
    let fx = 0, res = 0;
    for (const r of Object.values(fixturesStore)){
      if (r.tbd || !guessed(r)) continue;
      const v = teamPageVenue(wcache, r.gender, r, opt);
      if (v){ r.wiki = {...(r.wiki || {}), ...v}; fx++; }
    }
    for (const g of ['men', 'women']) for (const r of gap[g]){
      if (r.wiki_country || !guessed(r)) continue;
      const v = teamPageVenue(wcache, g, r, opt);
      if (v){ r.wiki_country = v.country; if (!r.city && v.city) r.city = v.city; res++; }
    }
    status.wikiTeamVenues = {fixtures:fx, results:res};
  }

  // 3. Merge, write
  const fixtures = {built, men:[], women:[]}, expired = [], merged = {};
  /* Results held for the last few days, to tell a fixture with no kick-off time that has been played from one still to come. */
  const lately = {}; for (const g of ['men', 'women']) lately[g] = A[g].concat(gap[g], manualOf(g), wikiFill[g] || []).filter(x => dayNum(x.date) >= dayNum(today) - 3);
  const playedNear = (r, day) => (lately[r.gender] || []).some(x => ((x.home_team === r.home_team && x.away_team === r.away_team) || (x.home_team === r.away_team && x.away_team === r.home_team)) && Math.abs(dayNum(x.date) - dayNum(day)) <= 1);
  for (const r of Object.values(fixturesStore)){
    /* Tournaments moved by their organiser while the API still lists the old dates: left out until the API catches up. */
    if (POSTPONED.some(x => x.tournament.test(r.tournament || '') && r.date < x.before)) continue;
    /* A date Wikipedia gives for a match the API still lists on another day (see findMatch): the Wikipedia date wins,
       with the kick-off time shown as not announced, until the API's own date agrees again. */
    /* Wikipedia's date and kick-off win over the API's when they differ: a date the API still lists on another day (see
       findMatch), or a kick-off given with its UTC offset that differs from the API's by an hour or more (the API's is
       often a placeholder such as 21:00 UTC). With a corrected kick-off the date follows the box. Until the API agrees. */
    const w = r.wiki || {};
    const wk = w.kickoff && (!r.kickoff || Math.abs(Date.parse(w.kickoff) - Date.parse(r.kickoff)) >= 36e5) ? w.kickoff : null;
    const moved = w.date && w.date !== r.date ? w.date : (wk && w.boxDate && w.boxDate !== r.date ? w.boxDate : null);
    /* Over when its day has passed. The day is the kick-off's own (UTC) where the time is known: a box dated 16 Nov,
       19:30 in Tahiti, kicks off on 17 Nov by UTC. With no time known the box's day is local and may run into the next
       UTC day, so the fixture stays one day more, unless the result is already held. */
    const ko = wk || (moved ? '' : r.kickoff) || '', koDay = ko && !isNaN(Date.parse(ko)) ? new Date(Date.parse(ko)).toISOString().slice(0, 10) : '';
    const boxDay = moved || r.date, lastDay = koDay && koDay > boxDay ? koDay : boxDay;
    const over = lastDay < today && (koDay || dayNum(lastDay) < dayNum(today) - 1 || playedNear(r, boxDay));
    if (over){ expired.push({...r, date:boxDay}); delete fixturesStore[r.api_id]; continue; }
    /* A Wikipedia-only match the API has since added (a light run can add it before the next full run): the API's wins. */
    if (r.wikiOnly && feedHas(r.date, Object.values(fixturesStore).filter(f => !f.wikiOnly && f.gender === r.gender &&
      ((f.home_team === r.home_team && f.away_team === r.away_team) || (f.home_team === r.away_team && f.away_team === r.home_team))).map(f => f.date), r.pairDates || [])){ delete fixturesStore[r.api_id]; continue; }
    if (droppedFixture(r.gender, moved || r.date, r.home_team, r.away_team)) continue;
    placeRow(r, venues, cities);
    fixtures[r.gender].push({date:moved || r.date, kickoff:wk || (moved ? moved + 'T12:00:00+00:00' : (r.kickoff || r.date + 'T12:00:00+00:00')), home:r.home_team, away:r.away_team, tournament:r.tournament,
      city:r.city, country:r.country, neutral:r.neutral === 'TRUE', venue:r.venue_src, ...(r.tbd ? {tbd:true} : {}), ...(!wk && (r.tbc || moved) ? {tbc:true} : {}),
      ...(moved ? {dateSrc:'wiki', apiDate:r.date} : {}), ...(wk && !r.wikiOnly ? {kickoffSrc:'wiki'} : {}), ...(r.wikiOnly ? {src:'wiki'} : {})});
  }
  for (const g of ['men', 'women']){
    fixtures[g].sort((a, b) => a.kickoff < b.kickoff ? -1 : 1);
    gap[g] = prune(gap[g].map(r => placeRow(r, venues, cities)), A[g]).sort((a, b) => a.date < b.date ? -1 : 1);
    fs.mkdirSync(STORE, {recursive:true});
    fs.writeFileSync(path.join(STORE, 'gapfill-' + g + '.csv'), toCSV(gap[g], GAP_COLS));
    const manual = manualRows(manualOf(g), A[g].concat(gap[g]));
    const wiki = wikiFill[g] ? manualRows(wikiFill[g], A[g].concat(gap[g], manual)) : [];
    if (wikiFill[g]) fs.writeFileSync(path.join(STORE, 'wikifill-' + g + '.csv'), toCSV(wiki, WIKI_COLS));
    /* Wikipedia is one record however many of its pages list a match (Seb, 5 Dec 2026: every added match needs a record
       from outside Wikipedia). So a result found only there is held in the store and listed for checking (feed-gaps.json,
       the cross-check list), not put on the site; it drops out once the feed or a hand-added row has the match.
       WIKI_ADDS=1 puts them on the site as before. */
    const wikiOn = process.env.WIKI_ADDS === '1' ? wiki : [];
    const rows = A[g].map(r => ({...r, src:'archive'})).concat(placeFromManual(gap[g], manualOf(g)).map(r => ({...r, src:'gapfill'})), manual.map(r => ({...r, src:'manual'})),
      wikiOn.map(r => ({...r, src:'wiki'})));
    const so = SO[g].concat(gap[g].concat(manual, wikiOn).filter(r => r.shootout_winner).map(r => ({date:r.date, home_team:r.home_team, away_team:r.away_team, winner:r.shootout_winner})));
    const meta = {built, archive:{end:ends[g], rows:A[g].length},
      gapfill:{rows:gap[g].length, from:gap[g].length ? gap[g][0].date : null, to:gap[g].length ? gap[g][gap[g].length - 1].date : null},
      manual:{rows:manual.length}, ...(wikiFill[g] ? {wiki:{rows:wikiOn.length, held:wiki.length - wikiOn.length, latest:wikiOn.length ? wikiOn[wikiOn.length - 1].date : null}} : {})};
    writeIfChanged(path.join(DATA, g + '.json'), compact(g, rows, so, former, meta));
    merged[g] = rows;
    status[g] = {...meta, fixtures:fixtures[g].length};
  }
  writeIfChanged(path.join(DATA, 'fixtures.json'), fixtures);
  /* A fixture whose day has passed with no result within a day either side: the feed had the wrong date, or the match
     was not played. Either way it is worth a look and a word to API-Football. */
  for (const r of expired){
    if (r.tbd || r.wikiOnly) continue;   // a match only Wikipedia lists is flagged as a fixture gap already
    const lo = iso((dayNum(r.date) - 1) * DAY), hi = iso((dayNum(r.date) + 1) * DAY);
    const got = (merged[r.gender] || []).some(x => x.date >= lo && x.date <= hi && ((x.home_team === r.home_team && x.away_team === r.away_team) || (x.home_team === r.away_team && x.away_team === r.home_team)));
    if (!got) feedGaps.push({kind:'no result', g:r.gender, date:r.date, home:r.home_team, away:r.away_team, source:r.wikiOnly ? wikiURL(r.wikiSource || '') : 'API-Football fixture ' + r.api_id});
  }
  {
    const file = path.join(STORE, 'feed-gaps.json'), old = readJSON(file, []), id = x => [x.kind, x.g, x.date, x.home, x.away].join('|');
    const have = new Set(old.map(id)), fresh = feedGaps.filter(x => !have.has(id(x))).map(x => ({...x, seen:today}));
    const keep = old.concat(fresh).filter(x => dayNum(today) - dayNum(x.seen) <= 45);
    if (fresh.length || keep.length !== old.length) writeJSON(file, keep, true);
    status.feedGaps = {new:fresh.length, held:keep.length};
    if (fresh.length) console.log('Feed gaps: ' + fresh.map(x => x.kind + ' ' + x.date + ' ' + x.home + ' v ' + x.away).join('; '));
  }
  /* How each fixture's venue was worked out, so missing venues show up. */
  status.venues = {};
  for (const g of ['men', 'women']) for (const f of fixtures[g]) status.venues[f.venue] = (status.venues[f.venue] || 0) + 1;

  // 4. Forecast record: forecasts from the site's own model, frozen at kick-off, scored once played
  const recFile = path.join(DATA, 'forecasts.json');
  const record = readJSON(recFile, {entries:[]});
  if (fixtures.men.length || fixtures.women.length || record.entries.some(e => !e.result && !e.void)){
    const model = loadModel(process.env.SITE_HTML || path.join(ROOT, 'index.html'));
    const now = process.env.NOW ? Date.parse(process.env.NOW) : Date.now(), played = {};
    for (const g of ['men', 'women']){
      model.load(g, readJSON(path.join(DATA, g + '.json'), null));
      /* Every result the site holds, hand-added and Wikipedia ones too: until 17 Nov 2026 only the archive's and the
         feed's were looked at, so a forecast for a match only Wikipedia had could never be scored. */
      played[g] = (merged[g] || A[g].concat(gap[g])).filter(r => r.date >= iso(now - 60 * DAY));
    }
    /* Forecasts that were published before kick-off and then lost to a fault (build/store/forecast-restore.json, each
       as last published, with a note): put back once their kick-off has passed, and scored like any other. */
    const have = new Set(record.entries.map(e => e.id));
    for (const e of readJSON(path.join(STORE, 'forecast-restore.json'), []))
      if (!have.has(e.id) && Date.parse(e.kickoff || (e.date + 'T23:59:00Z')) <= now) record.entries.push({...e});
    const known = {men:fixtures.men.filter(f => !f.tbd), women:fixtures.women.filter(f => !f.tbd)};   // no forecast until both sides are known
    const u = updateRecord(record.entries, known, (g, list) => model.forecast(g, list), played, now, built);
    writeJSON(recFile, {built, entries:u.list});
    status.forecasts = {total:u.list.length, scored:u.list.filter(e => e.result).length, newThisRun:u.made, updatedThisRun:u.updated, scoredThisRun:u.scored, droppedThisRun:u.dropped || 0};
  }
  writeJSON(path.join(DATA, 'status.json'), status, true);
  for (const d of Object.keys(state.watch)) if (dayNum(d) < dayNum(today) - 2) delete state.watch[d];
  writeJSON(path.join(STORE, 'state.json'), state, true);
  writeJSON(path.join(STORE, 'venues.json'), venues, true);
  writeJSON(path.join(STORE, 'fixtures.json'), fixturesStore, true);
  console.log(JSON.stringify({men:status.men, women:status.women, api:status.api}, null, 1));
  return status;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run().catch(e => { console.error(e); process.exit(1); });
