// Offline tests for the nightly build: a small archive, and a fake API-Football that answers with responses in the
// documented v3 format. Run: node build/test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {parseCSV} from './lib/csv.mjs';
import {makeTeamMatcher, makeTournamentMapper, normKey} from './lib/names.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/* The workflow sets RUN_MODE for the whole job; the tests set it themselves where they need it. Without this, every
   hourly (light) run failed here before building anything. */
delete process.env.RUN_MODE; delete process.env.TODAY;
let passed = 0;
const ok = (cond, label) => { assert.ok(cond, label); passed++; console.log('  ok  ' + label); };

// --- unit: Wikipedia venues
{
  const W = await import('./lib/wikivenues.mjs');
  const text = "==2026==\n{{Football box collapsible\n|date={{Start date|2026|11|14}}\n|time=19:30 SGT\n|team1={{fb-rt|JPN}}\n|score=\n|team2={{fb|BRA}}\n" +
    "|stadium=[[National Stadium, Singapore|National Stadium]]\n|location=[[Kallang]], [[Singapore]]<ref>{{cite web|url=x}}</ref>\n|result=}}\n" +
    "{{footballbox collapsible|date=17 November 2026|team1=[[Japan national football team|Japan]] {{flagicon|JPN}}|team2={{fb|PAR}}|stadium=[[Toyota Stadium]]|location=[[Toyota, Aichi|Toyota]]}}";
  const M = W.pageMatches(text);
  ok(M.length === 2, 'Wikipedia: two match boxes read');
  ok(M[0].date === '2026-11-14' && M[0].t1 === 'JPN' && M[0].t2 === 'BRA', 'Wikipedia: date and codes from templates');
  ok(M[0].city === 'Kallang' && M[0].country === 'Singapore' && M[0].stadium === 'National Stadium', 'Wikipedia: stadium, city and country, references dropped');
  ok(M[1].date === '2026-11-17' && M[1].t1 === 'JPN' && M[1].country === '', 'Wikipedia: plain date, team from a link, no country');
  ok(W.findMatch(M, {date:'2026-11-13', home_team:'Brazil', away_team:'Japan'}) === M[0], 'Wikipedia: a fixture matched within a day, either way round');
  const mv = W.findMatch(M, {date:'2026-11-09', home_team:'Japan', away_team:'Brazil'});
  ok(mv && mv.moved && mv.date === '2026-11-14', 'Wikipedia: a placeholder date in the API found within a week, same home side');
  ok(W.findMatch(M, {date:'2026-11-09', home_team:'Brazil', away_team:'Japan'}) === null, 'Wikipedia: a moved date needs the same home side (never the other leg)');
  ok(W.findMatch(M, {date:'2026-11-22', home_team:'Japan', away_team:'Brazil'}) === null, 'Wikipedia: not more than a week out');
  const cities = new Map([['toyota', 'Japan'], ['kallang', 'Singapore']]), ck = c => String(c).toLowerCase();
  ok(W.boxCountry(M[1], cities, ck, x => x) === 'Japan', 'Wikipedia: a city alone is looked up in the archive');
  ok(W.titleRe('United States', false).test("United States men's national soccer team results (2020–present)"), 'Wikipedia: US article title');
  ok(W.titleRe('Japan', true).test("Japan women's national football team results") && !W.titleRe('Japan', false).test("Japan women's national football team results"), 'Wikipedia: men and women kept apart');
  // the lookup end to end, with a fake Wikipedia
  const calls = [];
  const fake = async url => { calls.push(url); const q = new URL(url).searchParams;
    const EXIST = new Set(['Japan national football team', 'Chinese Taipei national football team', 'Kyrgyzstan national football team', 'Brazil national football team',
      'Japan national football team results (2020–present)', 'Japan national football team results (2010–2019)', 'Chinese Taipei national football team results']);
    const asked = (q.get('titles') || '').split('|').filter(Boolean);
    const redirects = asked.filter(t => /^Taiwan/.test(t)).map(t => ({from:t, to:t.replace(/^Taiwan/, 'Chinese Taipei')}));
    const body = q.get('titles') ? {query:{redirects, pages:asked.map(t => t.replace(/^Taiwan/, 'Chinese Taipei')).map(t => EXIST.has(t) ? {title:t} : {title:t, missing:true})}}
      : q.get('list') === 'search' ? {query:{search:(q.get('srsearch').startsWith('Chinese Taipei') ? [{title:'Chinese Taipei national football team results'}] : [])
          .concat([{title:'Japan national football team results (2010–2019)'}, {title:'Japan national football team results (2020–present)'}])}}
      : {parse:{wikitext:text.replace('{{fb|BRA}}', '{{fb|BRA}}') + (q.get('page').startsWith('Chinese Taipei') ? "{{Football box collapsible|date={{Start date|2026|11|13}}|team1={{fb-rt|TPE}}|team2={{fb|KGZ}}|stadium=Taipei Stadium|location=[[Taipei]], [[Taiwan]]}}" : '')}};
    return {ok:true, json: async () => body}; };
  const fx = [{api_id:1, gender:'men', date:'2026-11-14', home_team:'Japan', away_team:'Brazil'}];
  const cache = {};
  const R = await W.wikiVenues(fx, cache, {fetchImpl:fake, today:'2026-11-01', cities, cityKey:ck, toArchive:x => x});
  ok(R.found.get('1') && R.found.get('1').country === 'Singapore', 'Wikipedia: Japan v Brazil found in Singapore');
  ok(cache.titles['men|Japan'].title === 'Japan national football team results (2020–present)', 'Wikipedia: the article running to the present is chosen');
  const n = calls.length; await W.wikiVenues(fx, cache, {fetchImpl:fake, today:'2026-11-01', cities, cityKey:ck, toArchive:x => x});
  ok(calls.length === n + 2 || calls.length === n, 'Wikipedia: cached titles not searched again');
  { /* A box with no kick-off time never moves a fixture's date, stadium or not (the Africa Cup qualifiers of 17 Nov 2026
       stood as 15 Nov on Wikipedia with the stadium filled in); one with a time does. Its venue counts either way. */
    const box = (st, time) => "{{Football box collapsible|date={{Start date|2026|11|11}}" + (time ? '|time={{UTZ|19:00|+9}}' : '') + "|team1={{fb-rt|JPN}}|score=|team2={{fb|BRA}}|stadium=" + st + "|location=TBD, [[Japan]]}}";
    const fxT = {date:'2026-11-13', home_team:'Japan', away_team:'Brazil'};
    const mT = W.findMatch(W.pageMatches(box('TBD')), fxT);
    ok(mT && mT.moved && mT.stadium === '' && mT.city === '' && mT.country === 'Japan' && !mT.kickoff, 'Wikipedia: a TBD box is still matched to the fixture, TBD read as nothing');
    const cacheOf = st => ({titlesV:2, titles:{'men|Japan':{title:'J', checked:'2026-11-01'}, 'men|Brazil':{title:'', checked:'2026-11-01'}},
      pages:{J:{fetched:'2026-11-01', matches:W.pageMatches(box(...st))}}, comps:{}});
    const run = async (...st) => (await W.wikiVenues([{api_id:3, gender:'men', ...fxT}], cacheOf(st), {fetchImpl:null, today:'2026-11-01', cities, cityKey:ck, toArchive:x => x})).found.get('3');
    const t3 = await run('TBD'), t4 = await run('[[Saitama Stadium 2002]]'), t5 = await run('[[Saitama Stadium 2002]]', true);
    ok(!t3 || !t3.date, 'Wikipedia: a box with no stadium and no time does not move the date');
    ok(t4 && !t4.date && t4.country === 'Japan', 'Wikipedia: a box with a stadium but no time gives the venue and leaves the date alone');
    ok(t5 && t5.date === '2026-11-11', 'Wikipedia: a box with a kick-off time moves the date');
    /* Two friendlies in a week, only the first on the page: its box is not taken for the second. */
    const two = [{api_id:3, gender:'men', date:'2026-11-11', home_team:'Japan', away_team:'Brazil'}, {api_id:4, gender:'men', date:'2026-11-14', home_team:'Japan', away_team:'Brazil'}];
    const F2 = (await W.wikiVenues(two, cacheOf(['[[Saitama Stadium 2002]]', true]), {fetchImpl:null, today:'2026-11-01', cities, cityKey:ck, toArchive:x => x})).found;
    ok(F2.get('3') && !F2.get('4'), 'Wikipedia: the first match\'s box is not used for the second match between the same teams');
  }
  { /* Two articles disagree about the day: the one on the API's day wins (Iceland v Luxembourg, November 2026). */
    const bx = (d, time) => ({date:d, t1:'JPN', t2:'BRA', stadium:'Saitama Stadium 2002', city:'Saitama', country:'Japan', kickoff:time ? d + 'T10:00:00+00:00' : null});
    const cacheOf = (j, b) => ({titlesV:2, titles:{'men|Japan':{title:'J', checked:'2026-11-01'}, 'men|Brazil':{title:b ? 'B' : '', checked:'2026-11-01'}},
      pages:{J:{fetched:'2026-11-01', matches:[j]}, ...(b ? {B:{fetched:'2026-11-01', matches:[b]}} : {})}, comps:{}});
    const run = async (j, b) => (await W.wikiVenues([{api_id:4, gender:'men', date:'2026-11-16', home_team:'Japan', away_team:'Brazil'}], cacheOf(j, b), {fetchImpl:null, today:'2026-11-01', cities, cityKey:ck, toArchive:x => x})).found.get('4');
    const two = await run(bx('2026-11-15', true), bx('2026-11-16', true)), one = await run(bx('2026-11-15', true), null), far = await run(bx('2026-11-12', true), bx('2026-11-16', false));
    ok(two && two.boxDate === '2026-11-16' && two.kickoff === '2026-11-16T10:00:00+00:00', 'Wikipedia: two articles a day apart, the one on the API\'s day is used');
    ok(one && one.boxDate === '2026-11-15', 'Wikipedia: a lone article a day off still corrects the kick-off');
    ok(far && !far.date && far.boxDate === '2026-11-16', 'Wikipedia: a moved date in one article gives way to a filled-in box on the API\'s day in another');
  }
  const fxm = [{api_id:2, gender:'men', date:'2026-11-09', home_team:'Japan', away_team:'Brazil'}];
  const Rm = await W.wikiVenues(fxm, cache, {fetchImpl:fake, today:'2026-11-01', cities, cityKey:ck, toArchive:x => x});
  ok(Rm.found.get('2') && Rm.found.get('2').date === '2026-11-14' && Rm.found.get('2').country === 'Singapore' && Rm.stats.moved === 1, 'Wikipedia: the real date passed on for a fixture the API lists on the wrong day');
  const R2 = await W.wikiVenues(fx, {}, {fetchImpl: async () => { throw new Error('offline'); }, today:'2026-11-01', cities, cityKey:ck, toArchive:x => x});
  ok(R2.found.size === 0 && R2.stats.errors > 0, 'Wikipedia: offline means no venues, not a failure');
  const fx3 = [{api_id:3, gender:'men', date:'2026-11-13', home_team:'Taiwan', away_team:'Kyrgyzstan'}], c3 = {};
  const R3 = await W.wikiVenues(fx3, c3, {fetchImpl:fake, today:'2026-11-01', cities, cityKey:ck, toArchive:x => x});
  ok(c3.titles['men|Taiwan'].title === 'Chinese Taipei national football team results' && R3.found.get('3') && R3.found.get('3').country === 'Taiwan',
    'Wikipedia: Taiwan found under its Wikipedia name, Chinese Taipei');
  // the competition's own season article: Curaçao v Panama, listed in the API on a placeholder date
  ok(W.boxKickoff('2026-11-14', '{{UTZ|20:00|-5}}') === '2026-11-15T01:00:00+00:00' && W.boxKickoff('2026-11-15', '18:00') === null, 'Wikipedia: kick-off from a time with its UTC offset only');
  ok(W.boxKickoff('2026-11-16', '19:30 [[UTC−10:00|UTC−10]]') === '2026-11-17T05:30:00+00:00' && W.boxKickoff('2026-11-15', '20:00 [[Central European Time|CET]] ([[UTC+01:00|UTC+1]])') === '2026-11-15T19:00:00+00:00' &&
    W.boxKickoff('2026-11-15', '17:30 [[UTC+05:30|UTC+5:30]]') === '2026-11-15T12:00:00+00:00' && W.boxKickoff('2026-11-15', '16:00 [[Greenwich Mean Time|GMT]]') === '2026-11-15T16:00:00+00:00' &&
    W.boxKickoff('2026-11-15', '7:30 pm UTC-4') === '2026-11-15T23:30:00+00:00', 'Wikipedia: kick-off from a time written with its zone as text (19:30 UTC−10 on 16 Nov is 05:30 UTC on the 17th)');
  ok(W.boxKickoff('2026-11-15', '19:30 local (05:30 UTC)') === null && W.boxKickoff('2026-11-15', '20:00 [[UTC+2]] / 19:00 [[UTC+1]]') === null && W.boxKickoff('2026-11-15', '19:30 [[Tahiti Time|TAHT]]') === null,
    'Wikipedia: two times, two offsets or a zone by name only: no kick-off taken');
  { const tb = W.pageMatches("{{Football box collapsible |date={{Start date|2026|11|16}} |time=19:30 [[Tahiti Time|TAHT]] |team1={{fb-rt|TAH}} |team2={{fb|COK}} |stadium=[[Stade Louis Ganivet]] |location=[[Faʼaʼā]], Tahiti }}", '2026-11-01')[0];
    ok(tb && tb.timed === 1 && !tb.kickoff && tb.tm === '19:30 TAHT', 'Wikipedia: a time the reader cannot use is kept as the page words it'); }
  const odd = W.pageMatches("{{Football box |date={{Start date|2026|11|13}} |team1={{fb-rt|MSR}} |team2={{fb|NCA}} |stadium=[[Estadio Cibao FC]], [[Santiago de los Caballeros|Santiago]], Dominican Republic }}" +
    "{{Football box |date={{Start date|2026|11|17}} |team1={{fb-rt|BLZ}} |team2={{fb|SMA}} |stadium=[[Arnos Vale Stadium]], [[Kingstown]] (Saint Vincent and the Grenadines) }}" +
    "{{Football box |date={{Start date|2026|11|14}} |team1={{fb-rt|HAI}} |team2={{fb|USA}} |stadium=[[Nu Stadium]], [[Miami]], (United States){{refn|group=note|Haiti played at home in Miami}} }}");
  ok(odd[0].city === 'Santiago' && odd[0].country === 'Dominican Republic' && odd[1].city === 'Kingstown' && odd[1].country === 'Saint Vincent and the Grenadines'
    && odd[2].city === 'Miami' && odd[2].country === 'United States' && odd[2].stadium === 'Nu Stadium', 'Wikipedia: a country after the city, or in brackets, read from the stadium field');
  ok(W.boxTeam('Mexico {{#invoke:flag|deco|MEX}}') === 'MEX' && W.boxTeam('{{#invoke:flag|deco|JAM}}') === 'JAM', 'Wikipedia: teams written with flag modules');
  ok(W.boxTeam('{{fb|ESW}}') === 'SWZ' && W.boxTeam('{{fb-rt|SER}}') === 'SRB' && W.boxTeam('{{fb|FAR}}') === 'FRO' && W.boxTeam('{{fb|SXM}}') === 'SMA' && W.boxTeam('{{fb|BON}}') === 'BOE' && W.boxTeam('{{fb|SWZ}}') === 'SWZ',
    'Wikipedia: other codes its pages use for Eswatini, Serbia, the Faroe Islands, Sint Maarten and Bonaire');
  { const kept = {pages:{A:{matches:[{t1:'FAR', t2:'MDA'}]}}, resultPages:{B:{results:[{t1:'SER', t2:'GRE'}], upcoming:[{t1:'SUR', t2:'ESW'}]}}}; W.recode(kept);
    ok(kept.pages.A.matches[0].t1 === 'FRO' && kept.resultPages.B.results[0].t1 === 'SRB' && kept.resultPages.B.upcoming[0].t2 === 'SWZ' && kept.resultPages.B.upcoming[0].t1 === 'SUR',
      'Wikipedia: pages kept from an earlier read take a code learnt since'); }
  ok(W.compTitles(['2026–27 CONCACAF Nations League A', '2026–27 CONCACAF Nations League B', "2026–27 CONCACAF W Championship", '2024–25 CONCACAF Nations League A', 'CONCACAF Nations League'],
    'CONCACAF Nations League', 2026, false).join() === '2026–27 CONCACAF Nations League A,2026–27 CONCACAF Nations League B', 'Wikipedia: season articles of the competition picked from a search');
  ok(W.compTitles(['2027 Africa Cup of Nations qualification', '2027 Africa Cup of Nations', '2026 Futsal Africa Cup of Nations qualification', '2026 U-17 Africa Cup of Nations qualification', '2025 Africa Cup of Nations qualification'], 'African Cup of Nations qualification', 2026, false).join() === '2027 Africa Cup of Nations qualification'
    && W.compTitles(['2026–27 CONCACAF Nations League', '2026–27 CONCACAF Nations League A', '2026–27 CONCACAF Nations League B', '2026–27 CONCACAF Nations League C', 'CONCACAF Nations League', '2026–27 CONCACAF Nations League Play-in'], 'CONCACAF Nations League', 2026, false).length === 5
    && W.compTitles(["2027 FIFA Women's World Cup qualification (UEFA)", '2026 FIFA World Cup qualification (UEFA)'], 'FIFA World Cup qualification', 2026, true).join() === "2027 FIFA Women's World Cup qualification (UEFA)"
    && W.compTitles(['2026 Friendly'], 'Friendly', 2026, false).length === 0, "Wikipedia: next year's qualifying, loose spellings (African/Africa), the play-in article, women's articles; no youth or futsal; none for friendlies");
  const compText = "===Quarter-finals===\n{{Football box collapsible |id=Curaçao v Panama |date={{Start date|2026|11|12|df=y}} |time=19:00 ({{UTZ|20:00|-4}}) |team1={{fb-rt|CUW}} |score=Match 69 |team2={{fb|PAN}} |stadium=[[Ergilio Hato Stadium]], [[Willemstad]] }}\n" +
    "{{Football box collapsible |id=Panama v Curaçao |date={{Start date|2026|11|15|df=y}} |time=18:00 |team1={{fb-rt|PAN}} |score=Match 86 |team2={{fb|CUW}} |stadium=[[Estadio Rommel Fernández]], [[Panama City]] }}\n" +
    "{{Football box collapsible |date={{Start date|2026|11|12|df=y}} |time=14:00 ({{UTZ|15:00|-4}}) |team1={{fb-rt|ARU}} |score=Match 99 |team2={{fb|MTQ}} |stadium=[[Trinidad Stadium]], [[Oranjestad]] }}\n" +
    "{{Football box collapsible |date={{Start date|2026|11|16|df=y}} |time=19:00 |team1={{fb-rt|MTQ}} |score=Match 100 |team2={{fb|ARU}} |stadium=[[Stade Pierre-Aliker]], [[Fort-de-France]] }}\n" +
    "{{Football box collapsible |date={{Start date|2026|11|13|df=y}} |time=19:00 |team1=Winner Match 70 |score= |team2={{fb|PAN}} |stadium=[[Somewhere]] }}";
  const fakeC = async url => { const q = new URL(url).searchParams;
    const body = q.get('titles') ? {query:{pages:[{missing:true}]}}
      : q.get('list') === 'search' ? {query:{search: /Nations League/.test(q.get('srsearch')) ? [{title:'2026–27 CONCACAF Nations League A'}, {title:'2024–25 CONCACAF Nations League A'}] : []}}
      : {parse:{wikitext: q.get('page') === '2026–27 CONCACAF Nations League A' ? compText : ''}};
    return {ok:true, json: async () => body}; };
  const fxc = [{api_id:7, gender:'men', date:'2026-11-09', home_team:'Curaçao', away_team:'Panama', tournament:'CONCACAF Nations League'},
               {api_id:8, gender:'men', date:'2026-11-17', home_team:'Panama', away_team:'Curaçao', tournament:'CONCACAF Nations League'}];
  const Rc = await W.wikiVenues(fxc, {}, {fetchImpl:fakeC, today:'2026-11-01', cities:new Map([['willemstad', 'Curaçao'], ['panama city', 'Panama'], ['oranjestad', 'Aruba'], ['fort-de-france', 'Martinique']]),
    cityKey:ck, toArchive:x => x, teams:{men:new Set(['Curaçao', 'Panama', 'Aruba', 'Martinique']), women:new Set()}});
  const c7 = Rc.found.get('7'), c8 = Rc.found.get('8');
  ok(c7 && c7.date === '2026-11-12' && c7.kickoff === '2026-11-13T00:00:00+00:00' && c7.country === 'Curaçao' && c7.stadium === 'Ergilio Hato Stadium', 'Wikipedia: first leg moved to its real date and kick-off from the competition article');
  ok(c8 && c8.date === '2026-11-15' && !c8.kickoff && c8.country === 'Panama', 'Wikipedia: second leg moved too, its time left unconfirmed');
  ok(c7.boxDate === '2026-11-12', 'Wikipedia: the box date passed on with every match found');
  const Rk = await W.wikiVenues([], {}, {fetchImpl:fakeC, today:'2026-11-01', cities:new Map([['willemstad', 'Curaçao']]), cityKey:ck, toArchive:x => x, all:[fxc[0]]});
  ok(Rk.found.get('7') && Rk.found.get('7').kickoff === '2026-11-13T00:00:00+00:00', 'Wikipedia: fixtures that already have a venue are still checked for date and kick-off');
  const ex = Rc.extra;
  ok(ex.length === 2 && ex[0].home_team === 'Aruba' && ex[0].away_team === 'Martinique' && ex[0].date === '2026-11-12' && ex[0].kickoff === '2026-11-12T19:00:00+00:00' && ex[0].country === 'Aruba'
    && ex[0].tournament === 'CONCACAF Nations League' && ex[1].home_team === 'Martinique' && ex[1].country === 'Martinique',
    'Wikipedia: matches the API lacks (both legs of Aruba v Martinique) added; ones the API has, and unknown teams, left out');
  ok(W.boxCountry({city:'Harrison', country:'New Jersey'}, new Map([['harrison', 'United States']]), ck, x => x, new Set(['United States'])) === 'United States', 'Wikipedia: a US state is not taken for a country');
  ok(W.boxCountry({city:'Kinshasa', country:'Democratic Republic of the Congo'}, new Map(), ck, x => x, new Set(['DR Congo'])) === 'DR Congo', 'Wikipedia: country spellings mapped to the archive');
  ok(W.baseName("United States men's national soccer team") === 'United States' && W.baseName("Japan women's national football team") === 'Japan', 'Wikipedia: team name from an article title');
}

// --- unit: women's results from Wikipedia (lib/wikiresults.mjs)
{
  const R = await import('./lib/wikiresults.mjs');
  const box = (d, t1, sc, t2, g1 = '', g2 = '', loc = '[[Libreville]], Gabon', round = 'Friendly') =>
    '{{Football box collapsible|round=' + round + '|date={{Start date|' + d.replace(/-/g, '|') + '}}|team1={{fbw-rt|' + t1 + '}}|score=' + sc + '|team2={{fbw|' + t2 + '}}|goals1=' + g1 + '|goals2=' + g2 + '|location=' + loc + '}}';
  const gab = box('2026-11-07', 'GAB', '3–6', 'CGO', '{{goal|10|20|30}}', '{{goal|5|15|25|35|45|55}}') + box('2026-11-10', 'GAB', 'v', 'CHA');
  const cgo = box('2026-11-07', 'GAB', '3–6', 'CGO') + box('2026-11-04', 'CGO', '4–1', 'STP') + box('2026-10-26', 'CGO', '0–0', 'TUN', '', '{{goal|14}} [[A]]');
  const cta = box('2026-11-07', 'CTA', '9–0', 'STP');
  ok(R.pageResults(gab, '2026-09-01', '2026-11-08').length === 1 && R.pageResults(gab, '2026-09-01', '2026-11-08')[0].hs === 3, 'Wikipedia results: a played match read, a fixture ("v") left out');
  ok(R.pageResults(cgo, '2026-09-01', '2026-11-08').length === 2, 'Wikipedia results: a score its own scorer list contradicts (0–0 with a goal listed) left out');
  ok(R.boxScore('{{score link|Gabon v Congo|3–6}}').join() === '3,6' && R.boxScore('0–0 (awd.)') === null && R.boxScore('w/o') === null
    && R.boxScore('5&ndash;0').join() === '5,0' && R.boxScore('3&nbsp;&minus;&nbsp;1').join() === '3,1', 'Wikipedia results: scores in templates and with HTML-entity dashes read; awarded matches and walkovers not');
  ok(R.goalsAgree('{{goal|14}} [[A]]<br>{{goal|16}} [[B]]', '', 2, 0) && !R.goalsAgree('', '{{goal|14}} [[A]]', 0, 0) && R.goalsAgree('', '', 3, 1)
    && R.goalsAgree('{{goal|16}}{{goal|42}}', '', 0, 2), 'Wikipedia results: scorer lists checked against the score (both sides together)');
  ok(R.tournamentFor('Football at the 2026 Asian Games Group F', 'women', null, new Set(['Asian Games'])) === 'Asian Games'
    && R.tournamentFor('2026 Friendly', 'women') === 'Friendly' && R.tournamentFor('2026 AFC U-20 Women\'s Asian Cup', 'women') === null,
    'Wikipedia results: competitions filed under the archive\'s names; youth ones skipped');
  const pages = {"Gabon women's national football team":gab, "Congo women's national football team":cgo, "Central African Republic women's national football team":cta};
  let asked = 0;
  const fake = async url => { asked++; const q = new URL(url).searchParams;
    return {ok:true, json:async () => ({parse:{wikitext:pages[q.get('page')] || ''}})}; };
  const teamsW = new Set(['Gabon', 'Congo', 'Central African Republic', 'São Tomé and Príncipe', 'Chad', 'Tunisia']);
  const cache = {titles:{}};
  for (const t of ['Gabon', 'Congo', 'Central African Republic']) cache.titles['women|' + t] = {title:'', name:t, main:t + " women's national football team", checked:'2026-11-08'};
  const known = [{date:'2025-06-01', home_team:'Gabon', away_team:'Congo'}, {date:'2025-06-01', home_team:'Central African Republic', away_team:'Chad'},
    {date:'2026-11-04', home_team:'Congo', away_team:'São Tomé and Príncipe'}];
  const r1 = await R.wikiResults({g:'women', known, teams:teamsW, cache, fetchImpl:fake, today:'2026-11-08', toArchive:x => x});
  ok(r1.rows.length === 1 && r1.rows[0].home_team === 'Gabon' && r1.rows[0].away_score === 6 && r1.rows[0].tournament === 'Friendly' && r1.rows[0].country === 'Gabon' && r1.rows[0].neutral === 'FALSE',
    'Wikipedia results: a match on two teams\' pages added (Gabon 3–6 Congo); one already held left out');
  ok(r1.stats.unconfirmed === 1, 'Wikipedia results: a match on one page only waits');
  const r2 = await R.wikiResults({g:'women', known:known.concat(r1.rows), teams:teamsW, cache, fetchImpl:fake, today:'2026-11-10', toArchive:x => x});
  ok(r2.rows.length === 1 && r2.rows[0].home_team === 'Central African Republic' && r2.rows[0].neutral === 'TRUE', 'Wikipedia results: a one-page match added once it has stayed up two days');
  const r3 = await R.wikiResults({g:'women', known, teams:teamsW, cache:{}, fetchImpl: async () => { throw new Error('offline'); }, today:'2026-11-08', toArchive:x => x});
  ok(r3.rows.length === 0 && r3.stats.errors > 0, 'Wikipedia results: offline means nothing added, not a failure');
  // the men's pages share the cache with the women's: each gender reads only its own, and fixtures still to come are handed back
  const pagesM = {'Lebanon national football team':box('2026-11-06', 'IRQ', '0–0', 'LBN', '', '', '[[Basra]], Iraq', '2026 Basra International Tournament') + box('2026-11-17', 'LBN', 'v', 'PLE', '', '', '[[Basra]], Iraq')};
  const fakeM = async url => { const q = new URL(url).searchParams; return {ok:true, json:async () => ({parse:{wikitext:pagesM[q.get('page')] || ''}})}; };
  const teamsM = new Set(['Lebanon', 'Iraq', 'Palestine', 'Gabon', 'Congo', 'Central African Republic']);
  for (const t of ['Lebanon', 'Iraq']) cache.titles['men|' + t] = {title:'', name:t, main:t + ' national football team', checked:'2026-11-08'};
  const knownM = [{date:'2026-10-01', home_team:'Lebanon', away_team:'Iraq'}];
  const m1 = await R.wikiResults({g:'men', known:knownM, teams:teamsM, cache, fetchImpl:fakeM, today:'2026-11-08', toArchive:x => x});
  const m2 = await R.wikiResults({g:'men', known:knownM, teams:teamsM, cache, fetchImpl:fakeM, today:'2026-11-10', toArchive:x => x});
  ok(m1.rows.length === 0 && m2.rows.length === 1 && m2.rows[0].home_team === 'Iraq' && m2.rows[0].away_team === 'Lebanon' && m2.rows[0].home_score === 0,
    'Wikipedia results, men: the women\'s pages in the same cache add nothing; a one-page result is added after two days (Iraq 0–0 Lebanon)');
  // a team's own two pages are one voice; and no second match for a team on a day it already has one
  const cache2 = {titles:{'men|Lebanon':{title:'Lebanon national football team results (2020–present)', name:'Lebanon', main:'Lebanon national football team', checked:'2026-11-08'}}};
  const both2 = pagesM['Lebanon national football team'];
  const fake2 = async url => ({ok:true, json:async () => ({parse:{wikitext:both2}})});
  const o1 = await R.wikiResults({g:'men', known:knownM, teams:teamsM, cache:cache2, fetchImpl:fake2, today:'2026-11-08', toArchive:x => x});
  const o2 = await R.wikiResults({g:'men', known:knownM.concat([{date:'2026-11-06', home_team:'Iraq', away_team:'Palestine'}]), teams:teamsM, cache:cache2, fetchImpl:fake2, today:'2026-11-10', toArchive:x => x});
  ok(o1.rows.length === 0 && o1.stats.unconfirmed === 1 && o2.rows.length === 0 && o2.stats.clash === 1,
    'Wikipedia results: a team\'s main and results pages do not confirm each other; a result is not added for a team that already has a match that day');
  // a team with no match for three years is read once a read page has it in a box: Tuvalu v Kiribati, Four Nations Cup 2027
  { const Wv = await import('./lib/wikivenues.mjs');
    const fn = (d, t1, t2) => box(d, t1, 'v', t2, '', '', '[[Auckland]], New Zealand', '2027 Four Nations Cup');
    const pg = {'Tuvalu national football team':fn('2027-01-23', 'COK', 'TUV') + fn('2027-01-28', 'TUV', 'KIR'), 'Kiribati national football team':fn('2027-01-28', 'TUV', 'KIR')};
    const seen = [], fk = async url => { const p = new URL(url).searchParams.get('page'); seen.push(p); return {ok:true, json:async () => ({parse:{wikitext:pg[p] || ''}})}; };
    const tm = new Set(['Cook Islands', 'Tuvalu', 'Kiribati', 'Tonga']);
    const kn = [{date:'2026-06-01', home_team:'Cook Islands', away_team:'Tonga'}, {date:'2023-11-30', home_team:'Northern Mariana Islands', away_team:'Tuvalu'}, {date:'2011-08-27', home_team:'Kiribati', away_team:'Tuvalu'}];
    const mk = withBox => {
      const c = {titles:{}, resultPages:{'Cook Islands national football team':{fetched:'2027-01-10', results:[], upcoming:withBox ? Wv.pageMatches(fn('2027-01-23', 'COK', 'TUV') + fn('2027-01-26', 'COK', 'KIR'), '2027-01-10') : []}}};
      for (const t of tm) c.titles['men|' + t] = {title:'', name:t, main:t + ' national football team', checked:'2027-01-10'};
      return c; };
    seen.length = 0; const k0 = await R.wikiResults({g:'men', known:kn, teams:tm, cache:mk(false), fetchImpl:fk, today:'2027-01-10', toArchive:x => x});
    const s0 = seen.slice();
    seen.length = 0; const k1 = await R.wikiResults({g:'men', known:kn, teams:tm, cache:mk(true), fetchImpl:fk, today:'2027-01-10', toArchive:x => x});
    const tk = k1.upcoming.find(x => x.date === '2027-01-28');
    ok(!s0.some(p => /Tuvalu|Kiribati/.test(p)) && k0.upcoming.length === 0 && seen.includes('Tuvalu national football team') && seen.includes('Kiribati national football team')
      && tk && tk.home_team === 'Tuvalu' && tk.away_team === 'Kiribati' && tk.pages === 2,
      'Wikipedia results: teams with no match for three years are read once a read page lists them in a box (Tuvalu v Kiribati, Auckland, January 2027)'); }
  ok(m1.upcoming.length === 1 && m1.upcoming[0].home_team === 'Lebanon' && m1.upcoming[0].away_team === 'Palestine' && m1.upcoming[0].date === '2026-11-17' && r1.upcoming.some(x => x.home_team === 'Gabon' && x.away_team === 'Chad'),
    'Wikipedia results: fixtures still to come on a team\'s page are handed back (Lebanon v Palestine)');
}

// --- unit: the weekly Wikipedia sweep (lib/wikisweep.mjs)
{
  const {wikiSweep} = await import('./lib/wikisweep.mjs');
  const box = (d, t1, sc, t2, round = 'Friendly') =>
    '{{Football box collapsible|round=' + round + '|date={{Start date|' + d.replace(/-/g, '|') + '}}|team1={{fbw-rt|' + t1 + '}}|score=' + sc + '|team2={{fbw|' + t2 + '}}|location=[[Acquaviva]], San Marino}}';
  const pg = {
    "San Marino women's national football team":box('2026-03-07', 'GIB', '0–1', 'CRO') + box('2026-05-01', 'SMR', '3–0', 'GIB') + box('2026-05-03', 'SMR', '1–1', 'GIB', '2026 UEFA Women\'s Under-19 Championship qualification') + box('2025-01-10', 'SMR', '0–2', 'GIB'),
    "Gibraltar women's national football team":box('2026-05-01', 'SMR', '3–0', 'GIB') + box('2026-03-07', 'GIB', '0–1', 'CRO')};
  const seen = [], fk = async url => { const p = new URL(url).searchParams.get('page'); seen.push(p); return {ok:true, json:async () => ({parse:{wikitext:pg[p] || ''}})}; };
  const teams = new Set(['San Marino', 'Gibraltar', 'Croatia']);
  const cache = {titles:{}};
  for (const t of ['San Marino', 'Gibraltar']) cache.titles['women|' + t] = {title:'', name:t, main:t + " women's national football team", checked:'2026-12-01'};
  const known = [{date:'2026-03-08', home_team:'Gibraltar', away_team:'Croatia'}, {date:'2025-11-01', home_team:'San Marino', away_team:'Gibraltar'}];
  const state = {};
  const a = await wikiSweep({g:'women', known, teams, cache, state, today:'2026-12-05', fetchImpl:fk, days:300, limit:1});
  ok(seen.length === 1 && a.stats.left === 1 && !state.done && a.fresh.length === 0, 'Wikipedia sweep: pages read a share at a time; no list until every page is read');
  const b = await wikiSweep({g:'women', known, teams, cache, state, today:'2026-12-06', fetchImpl:fk, days:300, limit:1});
  ok(seen.length === 2 && state.done === '2026-12-06' && b.fresh.length === 1 && b.fresh[0].home === 'San Marino' && b.fresh[0].score === '3-0' && b.fresh[0].pages === 2
    && state.missing.length === 1 && Object.keys(state.pages).length === 0,
    'Wikipedia sweep: a match the data lacks listed once all pages are read (San Marino 3–0 Gibraltar); one held a day out, a youth match and one older than the window not');
  const c = await wikiSweep({g:'women', known:known.concat([{date:'2026-05-01', home_team:'San Marino', away_team:'Gibraltar'}]), teams, cache, state, today:'2026-12-08', fetchImpl:fk, days:300, limit:5});
  ok(seen.length === 2 && state.missing.length === 0 && c.fresh.length === 0, 'Wikipedia sweep: nothing read again within the week; a listed match the data has since gained comes off the list');
  await wikiSweep({g:'women', known, teams, cache, state, today:'2026-12-13', fetchImpl:fk, days:300, limit:5});
  ok(seen.length === 4 && state.started === '2026-12-13' && state.done === '2026-12-13', 'Wikipedia sweep: a new cycle a week after the last began');
  const off = await wikiSweep({g:'women', known, teams, cache, state:{}, today:'2026-12-05', fetchImpl: async () => { throw new Error('offline'); }, days:300});
  ok(off.stats.errors > 0 && off.fresh.length === 0, 'Wikipedia sweep: offline lists nothing and does not fail');
}

// --- unit: names
const teams = {men:new Set(['United States', 'South Korea', 'DR Congo', 'Ivory Coast', 'Curaçao', 'Republic of Ireland', 'Saint Kitts and Nevis', 'Spain']),
               women:new Set(['Spain', 'United States', 'Turks and Caicos Islands'])};
const mt = makeTeamMatcher(teams);
ok(mt('USA', 'Friendlies').name === 'United States', 'USA -> United States');
ok(mt('Korea Republic', 'Friendlies').name === 'South Korea', 'Korea Republic -> South Korea');
ok(mt('Congo DR', 'Friendlies').name === 'DR Congo', 'Congo DR -> DR Congo');
ok(mt('Curacao', 'Friendlies').name === 'Curaçao', 'accents ignored');
ok(mt('Ireland', 'Friendlies').name === 'Republic of Ireland', 'Ireland -> Republic of Ireland');
ok(mt('St. Kitts and Nevis', 'Friendlies').name === 'Saint Kitts and Nevis', 'St. -> Saint');
ok(mt('Spain W', 'Friendlies Women').gender === 'women', 'W suffix -> women');
ok(mt('Turks and Caicos W', 'Friendlies Women').name === 'Turks and Caicos Islands', 'women alias');
ok(mt('Spain U21', 'Euro U21 - Qualification').skip === 'youth', 'U21 skipped');
ok(mt('Atlantis', 'Friendlies').unmatched === 'Atlantis', 'unknown team reported, not guessed');
ok(mt('Rep. Of Ireland', 'Friendlies').name === 'Republic of Ireland', 'aliases ignore letter case');
ok(mt('Spain W', 'Friendlies Women').name === 'Spain' && makeTeamMatcher({men:new Set(['San Marino']), women:new Set(['Spain'])})('San Marino W', 'Friendlies Women').name === 'San Marino',
   'a national team new to one archive is taken from the other');
const tours = {men:new Set(['Friendly', 'FIFA World Cup qualification', 'Gold Cup qualification', 'ASEAN Championship', 'SAFF Cup']),
               women:new Set(['Friendly', 'CONCACAF Gold Cup qualification', 'SAFF Championship', 'Olympic Games'])};
const tm = makeTournamentMapper(tours);
ok(tm('Friendlies', 'men').name === 'Friendly', 'Friendlies -> Friendly');
ok(tm('World Cup - Qualification Europe', 'men').name === 'FIFA World Cup qualification', 'WC qualifying');
ok(tm('CONCACAF Gold Cup - Qualification', 'men').name === 'Gold Cup qualification', 'men Gold Cup qualifying name');
ok(tm('CONCACAF Gold Cup - Qualification', 'women').name === 'CONCACAF Gold Cup qualification', 'women Gold Cup qualifying name');
ok(tm('AFF Championship', 'men').name === 'ASEAN Championship', 'uses the name the archive uses now');
ok(tm('SAFF Championship', 'men').name === 'SAFF Cup' && tm('SAFF Championship', 'women').name === 'SAFF Championship', 'per-gender names');
ok(tm('Olympics Men', 'men').skip && tm('Olympics Women', 'women').name === 'Olympic Games', 'Olympics: men skipped, women kept');
ok(tm('African Nations Championship', 'men').name === 'African Nations Championship' && tm('African Nations Championship - Qualification', 'men').name === 'African Nations Championship qualification', 'CHAN counted (Seb, 20 Dec 2026)');
ok(tm('Some New Cup', 'men').unmapped, 'unknown competitions flagged');
ok(normKey('São Tomé & Príncipe') === normKey('Sao Tome and Principe'), 'normKey');

// --- end to end with a fake API
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'formline-'));
fs.mkdirSync(path.join(root, 'build', 'store'), {recursive:true});
const fx = (id, date, league, home, away, status, gh, ga, venue, pen) => ({
  fixture:{id, date, status:{short:status}, venue:{id:venue, name:'Stadium ' + venue, city:'City ' + venue}},
  league:{id:1, name:league, country:'World', season:2026},
  teams:{home:{id:1, name:home}, away:{id:2, name:away}},
  goals:{home:gh, away:ga}, score:{penalty:pen || {home:null, away:null}}});
const DAYS = {
  '2026-09-25': [
    fx(1, '2026-09-25T16:00:00+00:00', 'Africa Cup of Nations - Qualification', 'Gambia', 'Somalia', 'FT', 2, 1, 101),
    fx(2, '2026-09-25T18:00:00+00:00', 'Friendlies Women', 'Spain W', 'England W', 'FT', 3, 0, 102),
    fx(3, '2026-09-25T15:00:00+00:00', 'Euro U21 - Qualification', 'Spain U21', 'France U21', 'FT', 1, 0, 103),
    fx(4, '2026-09-25T19:00:00+00:00', 'Club Friendlies', 'Real Madrid', 'Liverpool', 'FT', 1, 1, 104),
    fx(5, '2026-09-25T14:00:00+00:00', 'COSAFA Cup', 'Zambia', 'Angola', 'PEN', 1, 1, 105, {home:4, away:3}),
    fx(6, '2026-09-25T20:00:00+00:00', 'Friendlies', 'Atlantis', 'Spain', 'FT', 0, 5, 106),
    {...fx(7, '2026-09-25T12:00:00+00:00', 'Premier League', 'Arsenal', 'Chelsea', 'FT', 1, 0, 107), league:{name:'Premier League', country:'England'}}
  ],
  '2026-09-19': [fx(8, '2026-09-19T19:45:00+00:00', 'UEFA Nations League - A', 'Germany', 'France', 'FT', 2, 2, 108)],
  '2026-10-09': [fx(9, '2026-10-09T23:30:00+00:00', 'World Cup - Qualification South America', 'Argentina', 'Brazil', 'NS', null, null, 109)]
};
const VENUES = {101:{country:'Gambia', city:'Banjul'}, 102:{country:'Spain', city:'Madrid'}, 105:{country:'South-Africa', city:'Durban'},
  108:{country:'France', city:'Paris'}, 109:{country:'Argentina', city:'Buenos Aires'}};
const cov = (ev, st) => ({fixtures:{events:ev, lineups:ev, statistics_fixtures:false}, standings:st, odds:false});
const LEAGUES = [
  {league:{id:39, name:'Premier League', type:'League'}, country:{name:'England', code:'GB'},
    seasons:[{year:2011, current:false, coverage:cov(false, true)}, {year:2010, current:false, coverage:cov(true, true)}, {year:2026, current:true, coverage:cov(true, true)}]},
  {league:{id:44, name:"FA WSL", type:'League'}, country:{name:'England', code:'GB'}, seasons:[{year:2026, current:true, coverage:cov(true, true)}]},
  {league:{id:254, name:"NWSL Women", type:'League'}, country:{name:'USA', code:'US'}, seasons:[{year:2026, current:true, coverage:cov(false, true)}]},
  {league:{id:2, name:'UEFA Champions League', type:'Cup'}, country:{name:'World', code:null}, seasons:[{year:2026, current:true, coverage:cov(true, false)}]},
  {league:{id:15, name:'FIFA Club World Cup', type:'Cup'}, country:{name:'World', code:null}, seasons:[{year:2025, current:false, coverage:cov(true, false)}]},
  {league:{id:5, name:'UEFA Nations League', type:'Cup'}, country:{name:'World', code:null}, seasons:[{year:2026, current:true, coverage:cov(true, true)}]},
  {league:{id:10, name:'Friendlies', type:'Cup'}, country:{name:'World', code:null}, seasons:[{year:2026, current:true, coverage:cov(false, false)}]},
  {league:{id:667, name:'Friendlies Clubs', type:'Cup'}, country:{name:'World', code:null}, seasons:[{year:2026, current:true, coverage:cov(false, false)}]}
];
const calls = [];
globalThis.fetch = async url => {
  const u = new URL(url); calls.push(u.pathname + u.search);
  const body = u.pathname === '/fixtures' ? {errors:[], response: DAYS[u.searchParams.get('date')] || []}
    : u.pathname === '/venues' ? {errors:[], response: VENUES[u.searchParams.get('id')] ? [{id:+u.searchParams.get('id'), name:'V', ...VENUES[u.searchParams.get('id')]}] : []}
    : u.pathname === '/leagues' ? {errors:[], response: LEAGUES}
    : {errors:{endpoint:'unknown'}};
  return {ok:true, status:200, headers:{get: h => h === 'x-ratelimit-requests-remaining' ? '90' : null}, json: async () => body};
};
Object.assign(process.env, {SITE_HTML:path.join(HERE, '..', 'index.html'), FORMLINE_ROOT:root, ARCHIVE_DIR:path.join(HERE, 'test-data', 'archive'), TODAY:'2026-09-26',
  APIFOOTBALL_KEY:'test', API_GAP_MS:'0', API_BUDGET:'200'});
fs.writeFileSync(path.join(root, 'build', 'store', 'manual-women.csv'), 'date,home_team,away_team,home_score,away_score,tournament,city,country,neutral,shootout_winner,source\n'+
  '2024-03-06,Canada,United States,2,2,CONCACAF Gold Cup,San Diego,United States,FALSE,United States,wiki\n'+
  '2026-08-31,England,Spain,1,2,Friendly,Madrid,Spain,FALSE,,wiki\n');
fs.writeFileSync(path.join(root, 'build', 'store', 'wikifill-women.csv'), 'date,home_team,away_team,home_score,away_score,tournament,city,country,neutral,shootout_winner,source,found\n'+
  '2026-08-20,Spain,Portugal,4,0,Friendly,Madrid,Spain,FALSE,,https://en.wikipedia.org/wiki/x,2026-08-22\n'+
  '2026-08-29,England,Spain,2,1,Friendly,London,England,FALSE,,https://en.wikipedia.org/wiki/x,2026-08-31\n');
const {run, prune, planDates} = await import('./update.mjs');
const st = await run();
{
  const W = JSON.parse(fs.readFileSync(path.join(root, 'data/women.json'), 'utf8'));
  const man = W.m.filter(x => x[9] === 2);
  ok(man.length === 1 && W.s[man[0][1]] === 'Canada' && W.manual && W.manual.rows === 1, 'hand-added result in the compact file, flagged; one already in the archive skipped');
  ok(W.so.some(x => W.s[x[3]] === 'United States' && W.s[x[1]] === 'Canada'), 'hand-added shoot-out carried into the compact file');
  { const {manualRows} = await import('./update.mjs');
    const have = [{date:'2020-01-03', home_team:'A', away_team:'B', home_score:'1', away_score:'1'}];
    const kept = manualRows([{date:'2020-01-01', home_team:'A', away_team:'B', home_score:'2', away_score:'0'},
      {date:'2020-01-01', home_team:'B', away_team:'A', home_score:'0', away_score:'2', separate:'TRUE'},
      {date:'2020-01-02', home_team:'B', away_team:'A', home_score:'1', away_score:'1', separate:'TRUE'}], have);
    ok(kept.length === 1 && kept[0].separate === 'TRUE' && kept[0].home_score === '0', 'a hand-added match marked separate stays beside another between the same teams two days on, unless the score is the same'); }
  /* A feed row with no town takes it from a hand-added row for the same match (1 Dec 2026): Bolivia v Uruguay and
     Mauritania v Gambia came through the feed with no venue. Only the same sides the same way round, within two days,
     with the same score; a row with a town keeps its own. */
  { const {placeFromManual} = await import('./update.mjs');
    const gap = [{date:'2026-11-27', home_team:'Bolivia', away_team:'Uruguay', home_score:'0', away_score:'8', city:'', country:'Bolivia', neutral:'FALSE'},
      {date:'2026-11-30', home_team:'Bolivia', away_team:'Uruguay', home_score:'0', away_score:'5', city:'', country:'Bolivia', neutral:'FALSE'},
      {date:'2026-11-27', home_team:'Cyprus', away_team:'Luxembourg', home_score:'2', away_score:'2', city:'Dasaki Achnas', country:'Cyprus', neutral:'FALSE'}];
    const man = [{date:'2026-11-27', home_team:'Bolivia', away_team:'Uruguay', home_score:'0', away_score:'8', city:'Santa Cruz de la Sierra', country:'Bolivia', neutral:'FALSE'},
      {date:'2026-11-30', home_team:'Uruguay', away_team:'Bolivia', home_score:'5', away_score:'0', city:'Montevideo', country:'Uruguay', neutral:'FALSE'},
      {date:'2026-11-27', home_team:'Cyprus', away_team:'Luxembourg', home_score:'2', away_score:'2', city:'Larnaca', country:'Cyprus', neutral:'FALSE'}];
    const out = placeFromManual(gap, man);
    const mw = parseCSV(fs.readFileSync(path.join(HERE, 'store', 'manual-women.csv'), 'utf8'));
    const has = (d, h, a, c) => mw.some(r => r.date === d && r.home_team === h && r.away_team === a && r.city === c);
    ok(out[0].city === 'Santa Cruz de la Sierra' && out[1].city === '' && out[2].city === 'Dasaki Achnas' && gap[0].city === ''
      && has('2026-11-30', 'Bolivia', 'Uruguay', 'Santa Cruz de la Sierra') && has('2026-11-27', 'Mauritania', 'Gambia', 'Nouakchott') && has('2026-11-30', 'Mauritania', 'Gambia', 'Nouakchott'),
      'a feed result with no town takes it from the hand-added row for the same match; Bolivia v Uruguay and Mauritania v Gambia have theirs'); }
  const wk = W.m.filter(x => x[9] === 3);
  ok(wk.length === 0 && !W.m.some(x => W.s[x[2]] === 'Portugal' && W.s[x[1]] === 'Spain') && W.wiki && W.wiki.rows === 0 && W.wiki.held === 1,
    'a result found only on Wikipedia is held for checking, not put on the site (Seb, 5 Dec 2026: Wikipedia is one record); one the archive now has dropped');
  const wf = parseCSV(fs.readFileSync(path.join(root, 'build/store/wikifill-women.csv'), 'utf8'));
  ok(wf.length === 1 && wf[0].away_team === 'Portugal' && wf[0].source, 'Wikipedia-found results kept in the store with their source');
}
const gapM = parseCSV(fs.readFileSync(path.join(root, 'build/store/gapfill-men.csv'), 'utf8'));
const gapW = parseCSV(fs.readFileSync(path.join(root, 'build/store/gapfill-women.csv'), 'utf8'));
const gs = gapM.find(r => r.home_team === 'Gambia');
ok(gs && gs.home_score === '2' && gs.tournament === 'African Cup of Nations qualification', 'result mapped to archive names');
ok(gs.country === 'Gambia' && gs.neutral === 'FALSE', 'venue country from /venues: Gambia at home');
const za = gapM.find(r => r.home_team === 'Zambia');
ok(za && za.shootout_winner === 'Zambia' && za.country === 'South Africa' && za.neutral === 'TRUE', 'shootout winner and neutral venue');
ok(gapW.length === 1 && gapW[0].home_team === 'Spain' && gapW[0].neutral === 'FALSE', "women's result filed separately");
ok(!gapM.some(r => /U21|Real Madrid|Arsenal/.test(r.home_team)), 'youth, club and domestic matches left out');
ok(!gapM.some(r => r.home_team === 'Germany'), 'match already in the archive pruned');
ok(st.unmatched.Atlantis === 1 && !st.unmatched['Real Madrid'], 'unknown national team reported; clubs not');
const fixtures = JSON.parse(fs.readFileSync(path.join(root, 'data/fixtures.json'), 'utf8'));
ok(fixtures.men.length === 1 && fixtures.men[0].home === 'Argentina' && fixtures.men[0].country === 'Argentina' && !fixtures.men[0].neutral, 'fixture listed with venue');
const men = JSON.parse(fs.readFileSync(path.join(root, 'data/men.json'), 'utf8'));
ok(men.v === 1 && men.m.length === 6 + gapM.length && men.gapfill.rows === gapM.length, 'compact file holds archive plus gap-filler');
let day = 0; const dates = men.m.map(x => (day += x[0]));
ok(dates.every((d, i) => !i || d >= dates[i - 1]), 'compact rows in date order');
ok(men.m.filter(x => x[9] === 1).length === gapM.length, 'gap-filler rows flagged');
ok(men.so.some(x => men.s[x[3]] === 'Zambia'), 'shootout carried into the compact file');
ok(st.api.used === calls.filter(c => !c.startsWith('/status') && !c.startsWith('/w/api.php')).length && st.api.stopped == null, 'request count tracked (the free /status check not counted)');

// club football groundwork: what API-Football covers, summarised once a week
{
  const C = JSON.parse(fs.readFileSync(path.join(root, 'build/store/clubs/coverage.json'), 'utf8')).leagues;
  const names = C.map(l => l.name);
  ok(names.join() === 'FA WSL,Premier League,NWSL Women,FIFA Club World Cup,Friendlies Clubs,UEFA Champions League', 'club survey: club competitions kept, national-team ones left out (' + names.join(', ') + ')');
  const pl = C.find(l => l.id === 39);
  ok(pl.first === 2010 && pl.last === 2026 && pl.current === 2026 && pl.seasons[0][0] === 2010 && pl.seasons[0][1] === 7 && pl.seasons[1][1] === 4, 'club survey: seasons in order with what each covers');
  ok(C.filter(l => l.women).map(l => l.name).join() === 'FA WSL,NWSL Women', "club survey: women's competitions marked");
  ok(st.clubs && st.clubs.competitions === 6 && st.clubs.women === 2 && st.clubs.earliest === 2010 && st.clubs.checked === '2026-09-26', 'club survey: headline in status.json');
  ok(calls.filter(c => c.startsWith('/leagues')).length === 1, 'club survey: one request');
}

// second run: settled backfill dates are not asked for again
const before = calls.length;
await run();
ok(calls.slice(before).filter(c => c.startsWith('/leagues')).length === 0, 'club survey: not asked again within a week');
const fixtureCalls = calls.slice(before).filter(c => c.startsWith('/fixtures')).length;
const menMtime = fs.statSync(path.join(root, 'data/men.json')).mtimeMs;
ok(fixtureCalls === 18, 'second run asks only for the recent and coming days (' + fixtureCalls + ')');
ok(planDates('2026-09-26', '2026-09-20', {}).length === 18 + 3, 'plan: 18 window days plus unsettled older days');
ok(planDates('2026-09-26', '2026-09-20', {}, 'light').join() === '2026-09-25,2026-09-26,2026-09-27', 'light run: yesterday, today, tomorrow only');

// paid plan: read from /status, paced and budgeted from it, recorded in status.json
{
  const {pacing, planNotice} = await import('./update.mjs');
  const pro = {name:'Pro', end:'2027-01-24T00:00:00+00:00', active:true, limitDay:7500, usedToday:1000, perMinute:300};
  const p1 = pacing(pro, 'full', {}), p2 = pacing(pro, 'light', {}), p3 = pacing({name:'Free', limitDay:100}, 'full', {API_BUDGET:'80'});
  ok(p1.paid && p1.budget === 1500 && p1.gapMs === 400, 'paid plan: up to 1500 requests, at half the per-minute limit');
  ok(p2.budget === 60 && pacing({...pro, usedToday:3700}, 'full', {}).budget === 50, 'light runs capped at 60; never past half the daily quota');
  ok(!p3.paid && p3.budget === 80 && p3.gapMs === 6500, 'free plan keeps the old pacing');
  ok(/ends on 2027-01-24, in 3 days/.test(planNotice(pro, true, null, '2027-01-21')) && planNotice(pro, true, null, '2026-10-25') === null, 'notice a week before the paid plan ends');
  ok(/Back on the free API plan/.test(planNotice({name:'Free'}, false, {name:'Pro', paid:true, end:'2027-01-24'}, '2027-01-25')), 'notice when the plan has dropped back to free');
  const asked = [];
  globalThis.fetch = async url => { const u = new URL(url); asked.push(u.pathname);
    if (u.pathname === '/status') return {ok:true, status:200, headers:{get: h => h === 'x-ratelimit-limit' ? '300' : null},
      json: async () => ({errors:[], response:{subscription:{plan:'Pro', end:'2027-01-24T00:00:00+00:00', active:true}, requests:{current:10, limit_day:7500}}})};
    return {ok:true, status:200, headers:{get:() => null}, json: async () => ({errors:[], response: u.pathname === '/fixtures' ? (DAYS[u.searchParams.get('date')] || []) : []})}; };
  const sp = await run();
  ok(sp.api.paid && sp.api.plan.name === 'Pro' && sp.api.plan.limitDay === 7500 && sp.api.plan.perMinute === 300 && sp.api.budget === 1500, 'plan, limits and budget in status.json');
  ok(asked[0] === '/status', 'plan checked before any counted request');
  // light run with no match near: nothing asked, nothing written
  const sm = fs.statSync(path.join(root, 'data/status.json')).mtimeMs; asked.length = 0;
  process.env.RUN_MODE = 'light'; process.env.TODAY = '2026-11-20';
  const sl = await run();
  ok(sl.idle && asked.length === 0 && fs.statSync(path.join(root, 'data/status.json')).mtimeMs === sm, 'light run with no match near: no requests, no files');
  // light run with a fixture tomorrow: only three days asked
  process.env.TODAY = '2026-10-08';
  /* Three matches only Wikipedia lists sit in the store: one today with no time, one dated yesterday whose kick-off is
     today by UTC (an evening match in the Pacific), one dated yesterday with no time, and one two days old. */
  { const sf = path.join(root, 'build/store/fixtures.json'), S = JSON.parse(fs.readFileSync(sf, 'utf8'));
    const wk = (date, kickoff, h, a) => ({date, kickoff, home_team:h, away_team:a, tournament:'Friendly', city:'', country:'', neutral:'', venue_id:'', api_id:'wiki:men|' + date + '|' + h + '|' + a,
      league:'Friendly', unmapped_tournament:'', tbd:'', tbc:kickoff ? '' : 1, gender:'men', wikiOnly:1, wikiSource:'X', pairDates:[date], wiki:{city:'', country:'', stadium:''}});
    for (const r of [wk('2026-10-08', '', 'Gambia', 'Zambia'), wk('2026-10-07', '2026-10-08T05:30:00+00:00', 'Zambia', 'Argentina'), wk('2026-10-07', '', 'Gambia', 'Argentina'), wk('2026-10-06', '', 'Argentina', 'Zambia')]) S[r.api_id] = r;
    fs.writeFileSync(sf, JSON.stringify(S)); }
  const sl2 = await run();
  ok(!sl2.idle && sl2.mode === 'light' && asked.filter(a => a === '/fixtures').length === 3 && sl2.api.budget === 60, 'light run on a match day asks about three days');
  { const F = JSON.parse(fs.readFileSync(path.join(root, 'data/fixtures.json'), 'utf8')).men.filter(x => x.src === 'wiki').map(x => x.date + ' ' + x.home + ' v ' + x.away + (x.tbc ? ' tbc' : '')).sort().join('; ');
    ok(F === '2026-10-07 Gambia v Argentina tbc; 2026-10-07 Zambia v Argentina; 2026-10-08 Gambia v Zambia tbc',
      'a match only Wikipedia lists survives the match-day runs: kept on its day, on the day its kick-off falls by UTC, and one day more with no time known (' + F + ')');
    const sf = path.join(root, 'build/store/fixtures.json'), S = JSON.parse(fs.readFileSync(sf, 'utf8'));
    for (const k of Object.keys(S)) if (S[k].wikiOnly) delete S[k];
    fs.writeFileSync(sf, JSON.stringify(S)); }
  /* The Ripsaw Cup in Providenciales, December 2026: the feed's two results placed and dated (17 Dec 2026). */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/<a href="https:\/\/discord\.gg\/Jjz2QswmNc" target="_blank" rel="noopener">Discord<\/a><\/div>/.test(html) && /\{name:'Discord', url:'https:\/\/discord\.gg\/Jjz2QswmNc'\}\]/.test(html),
      'site: the Discord invite in the footer and in the Follow lists on Support and Contact');
    { const lk = fs.readFileSync(path.join(HERE, '..', 'links', 'index.html'), 'utf8');
      ok(['href="/rankings"', 'href="/matchday"', 'href="/record"', 'https://discord.gg/Jjz2QswmNc', 'https://ko-fi.com/formline', 'https://x.com/FormlineData', 'https://www.instagram.com/formline.data/', 'https://www.tiktok.com/@formline.data', 'https://bsky.app/profile/formlinedata.com'].every(s => lk.includes(s)) && /prefers-color-scheme: light/.test(lk),
        'site: /links, one page for the social profiles (rankings, Matchday, Discord, record, Ko-fi and the four socials), light and dark'); }
    ok(html.includes("home:'Bahamas', away:'British Virgin Islands', score:'2-1', set:{city:'Providenciales', country:'Turks and Caicos Islands', neutral:true, ts:Date.UTC(2026, 11, 14)}")
      && html.includes("home:'Turks and Caicos Islands', away:'Bahamas', score:'2-0', set:{ts:Date.UTC(2026, 11, 13)}")
      && html.includes("home:'Turks and Caicos Islands', away:'British Virgin Islands', score:'2-3', set:{ts:Date.UTC(2026, 11, 16), city:'Providenciales'}")
      && JSON.parse(fs.readFileSync(path.join(HERE, 'store', 'fixture-drops.json'), 'utf8')).some(d => d.g === 'women' && d.home === 'Turks and Caicos Islands' && d.away === 'Bahamas'),
      'Ripsaw Cup: Bahamas v BVI placed in Providenciales, Turks and Caicos v BVI on its local day, the feed\'s stray Turks and Caicos v Bahamas fixture dropped'); }
  /* FIFA's match record counts on its own (Seb, 17 Dec 2026): the first batch read from FIFA's team pages, by hand. */
  { const csv = fs.readFileSync(path.join(HERE, 'store', 'manual-women.csv'), 'utf8').split('\n');
    const fifa = csv.filter(l => l.includes('FIFA match data (Inside FIFA team match history'));
    ok(fifa.length >= 150 && csv.some(l => l.startsWith('2017-06-10,Thailand,Taiwan,4,1,')) && csv.filter(l => /^2011-09-\d\d,Bahrain,India,/.test(l)).length === 3
      && new Set(fifa.map(l => l.split(',').slice(0, 3).join())).size === fifa.length - fifa.filter(l => l.includes('repeated here marked separate')).length
      && fifa.length >= 1315 && csv.some(l => l.startsWith('2006-11-12,Guinea,Guinea-Bissau,3,1,')) && (() => { const men = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n').filter(l => l.includes('FIFA match data (Inside FIFA team match history')); return men.length >= 764 && men.some(l => l.startsWith('1936-08-15,Italy,Austria,2,1,Olympic Games,Berlin,')) && men.some(l => l.startsWith("2010-01-17,Poland,Denmark,1,3,King's Cup,")) && !men.some(l => l.startsWith('1960-05-22,Spain,Russia,') || l.startsWith('1967-12-19,')) && /\{date:'1922-11-06', home:'Brazil', away:'Paraguay', score:'3-0', set:\{ts:Date\.UTC\(1922, 9, 22\)\}\}/.test(fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8')) && men.some(l => l.startsWith('1952-12-07,Albania,Czechoslovakia,2,1,')) && men.some(l => l.startsWith("1997-02-09,Sweden,Romania,2,0,King's Cup,Bangkok,")) && !men.some(l => l.startsWith('1963-03-31,Albania,Greece,') || l.startsWith('1912-07-02,Great Britain,')) && men.some(l => l.startsWith('1936-08-08,Peru,Austria,4,2,Olympic Games,Berlin,')) && men.some(l => l.startsWith('2000-02-17,Uruguay,Hungary,2,0,')) && !men.some(l => l.startsWith('1989-07-01,') || l.startsWith('1921-09-25,Chile,Argentina,') || l.startsWith('1924-10-12,Chile,Uruguay,') || /^1913-0[479]-[0-9]+,(Argentina|Uruguay),(Argentina|Uruguay),/.test(l)) && /\{date:'1994-12-21', home:'Argentina', away:'Romania', score:'1-0', dateNote:/.test(fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8')) && men.some(l => l.startsWith('2017-04-29,Grenada,Trinidad and Tobago,2,2,Friendly,')) && men.some(l => l.startsWith('1982-08-16,Cuba,Bermuda,2,1,Central American and Caribbean Games,Havana,')) && men.some(l => l.startsWith('1979-02-03,United States,Russia,1,3,')) && men.some(l => l.startsWith('1941-07-29,El Salvador,Costa Rica,2,1,Friendly,')) && !men.some(l => /^1955-08-2[25],[^,]+,[^,]+,\d+,\d+,CCCF Championship,/.test(l) || l.startsWith('1960-10-02,Guatemala,Honduras,') || l.startsWith('1980-10-26,El Salvador,Costa Rica,') || l.startsWith('2004-11-04,Saint Lucia,Montserrat,') || /^1995-07-2[135],[^,]+,[^,]+,\d+,\d+,CFU Caribbean Cup,/.test(l) && /Guyana/.test(l)) && men.some(l => l.startsWith('2006-02-01,South Korea,Denmark,1,3,Lunar New Year Cup,')) && men.some(l => l.startsWith('1963-09-26,Egypt,Lebanon,2,0,Mediterranean Games,Naples,')) && men.filter(l => /^1988-07-\d\d,[^,]+,[^,]+,\d+,\d+,Arab Cup,/.test(l)).length === 1 && men.some(l => l.startsWith('1988-07-10,Jordan,Kuwait,0,1,Arab Cup,Amman,')) && men.some(l => l.startsWith('2010-10-09,Hong Kong,Philippines,4,2,Dragon Cup,')) && men.some(l => l.startsWith('1977-07-17,Iraq,Indonesia,2,0,Merdeka Tournament,')) && men.some(l => l.startsWith('1987-07-24,Brunei,Malaysia,0,1,')) && !men.some(l => /^1977-11-(0[149]|12),[^,]+,[^,]+,\d+,\d+,King's Cup,/.test(l) && /South Korea/.test(l)) && men.some(l => l.startsWith('1999-07-30,Zimbabwe,Senegal,2,1,')) && men.some(l => l.startsWith('1948-07-31,Denmark,Egypt,3,1,Olympic Games,London,England,TRUE,')) && men.some(l => l.startsWith('2022-08-23,Jamaica,Morocco,0,3,')) && !men.some(l => /^1975-08-(10|24),(Somalia,Burundi|Burundi,Somalia),/.test(l) || l.startsWith('1977-12-30,Cameroon,Congo,') || /^1992-12-0[46],/.test(l)) && men.filter(l => /,African Nations Championship( qualification)?,/.test(l)).length === 538 && men.some(l => l.startsWith('2014-02-01,Libya,Ghana,0,0,African Nations Championship,Cape Town,South Africa,TRUE,Libya,')) && men.some(l => l.startsWith('2025-08-30,Madagascar,Morocco,2,3,African Nations Championship,Nairobi,Kenya,TRUE,,')) && !men.some(l => /^20(09|10|11)-/.test(l) && /Nations Championship/.test(l)) && men.some(l => l.startsWith('2006-02-27,Moldova,Georgia,5,1,Malta International Tournament,')); })() && csv.some(l => l.startsWith('1998-05-16,Morocco,Algeria,6,1,Four Nations Tournament,Rennes,France,TRUE,')) && csv.some(l => l.startsWith('2002-04-19,Zimbabwe,Lesotho,15,0,COSAFA Women')) && csv.some(l => l.startsWith('2007-09-02,Burkina Faso,Niger,10,0,')) && csv.some(l => l.startsWith('2007-02-25,Uzbekistan,Myanmar,1,1,AFC Olympic Qualifying Tournament,Taipei,')) && csv.some(l => l.startsWith('2009-11-18,Bolivia,Peru,2,2,Bolivarian Games,')) && csv.some(l => l.startsWith('2005-05-25,Malaysia,Myanmar,0,16,')) && csv.some(l => l.startsWith('2003-09-13,South Korea,Argentina,2,1,Friendly,Long Beach,')) && csv.some(l => l.startsWith('2017-05-28,Chile,Peru,12,0,')) && csv.some(l => l.startsWith('2009-11-24,Bolivia,Colombia,2,4,Bolivarian Games,Sucre,')) && csv.some(l => l.startsWith('1987-12-03,New Zealand,Samoa,15,0,Friendly,Auckland,')) && csv.some(l => l.startsWith('2007-02-04,Australia,New Zealand,6,0,')) && csv.some(l => l.startsWith('2014-03-14,Brazil,Argentina,0,0,South American Games,')) && csv.some(l => l.startsWith('2019-09-10,Kyrgyzstan,Uzbekistan,0,9,')) && csv.some(l => l.startsWith('2019-09-01,Zimbabwe,Zambia,0,3,')) && csv.some(l => l.startsWith('2018-10-09,Chile,South Africa,2,2,')) && csv.some(l => l.startsWith('2026-12-17,Turks and Caicos Islands,British Virgin Islands,6,0,') && l.endsWith(',TRUE')) && csv.some(l => l.startsWith('2015-10-15,Estonia,Malta,0,3,') && l.endsWith(',TRUE')) && csv.some(l => l.startsWith('2009-06-05,Malta,Latvia,4,0,UEFA Development Tournament,')) && csv.some(l => l.startsWith('1991-04-02,Bulgaria,United States,0,3,Varna Tournament,')) && csv.some(l => l.startsWith('1991-04-03,United States,Hungary,6,0,Varna Tournament,')) && csv.some(l => l.startsWith('2004-10-20,United States,Republic of Ireland,5,1,')) && csv.some(l => l.startsWith('1981-10-21,Norway,Taiwan,0,3,Chunghua Cup,Taipei,Taiwan,TRUE,')) && csv.some(l => l.startsWith('2015-05-19,Australia,Vietnam,4,0,') && l.endsWith(',TRUE')),
      'FIFA batches: 1315+ women\'s rows and the first men\'s rows from FIFA\'s team pages, Thailand 4-1 Taiwan 2017, Bahrain v India 2011 and the Cup of Hope 2019 in, no row twice except one repeated as separate'); }
  /* A fixture known to be called off (build/store/fixture-drops.json) is never shown, whether only Wikipedia lists it or
     the feed does, and either way round: the Asian Cup warm-ups that its move to December 2027 cancelled (17 Dec 2026). */
  { const sf = path.join(root, 'build/store/fixtures.json'), S = JSON.parse(fs.readFileSync(sf, 'utf8'));
    const wk = (date, h, a) => ({date, kickoff:'', home_team:h, away_team:a, tournament:'Friendly', city:'', country:'', neutral:'', venue_id:'', api_id:'wiki:men|' + date + '|' + h + '|' + a,
      league:'Friendly', unmapped_tournament:'', tbd:'', tbc:1, gender:'men', wikiOnly:1, wikiSource:'X', pairDates:[date], wiki:{city:'', country:'', stadium:''}});
    for (const r of [wk('2026-10-08', 'Gambia', 'Zambia'), wk('2026-10-08', 'Zambia', 'Argentina')]) S[r.api_id] = r;
    fs.writeFileSync(sf, JSON.stringify(S));
    const df = path.join(root, 'build/store/fixture-drops.json');
    fs.writeFileSync(df, JSON.stringify([{g:'men', date:'2026-10-08', home:'Zambia', away:'Gambia', why:'test'}, {g:'men', date:'2026-10-09', home:'Brazil', away:'Argentina', why:'test'}]));
    await run();
    const F = JSON.parse(fs.readFileSync(path.join(root, 'data/fixtures.json'), 'utf8')).men.map(x => x.date + ' ' + x.home + ' v ' + x.away);
    ok(!F.some(x => / Gambia v Zambia/.test(x)) && F.includes('2026-10-08 Zambia v Argentina') && !F.some(x => /Argentina v Brazil/.test(x)),
      'a fixture known to be called off is not shown, whether Wikipedia or the feed lists it (' + F.join('; ') + ')');
    fs.unlinkSync(df);
    const S2 = JSON.parse(fs.readFileSync(sf, 'utf8')); for (const k of Object.keys(S2)) if (S2[k].wikiOnly) delete S2[k]; fs.writeFileSync(sf, JSON.stringify(S2)); }
  /* A forecast lost to that fault is put back from build/store/forecast-restore.json once its kick-off has passed, and
     scored against a result held by hand (or from Wikipedia), which the record used not to look at. */
  { const mf = path.join(root, 'build/store/manual-men.csv'), had = fs.existsSync(mf) ? fs.readFileSync(mf, 'utf8') : null;
    fs.writeFileSync(mf, 'date,home_team,away_team,home_score,away_score,tournament,city,country,neutral,shootout_winner,source,separate\n2026-10-06,Argentina,Zambia,2,1,Friendly,Buenos Aires,Argentina,FALSE,,test,\n');
    const rf = path.join(root, 'build/store/forecast-restore.json');
    fs.writeFileSync(rf, JSON.stringify([{id:'men|2026-10-06|Argentina|Zambia', g:'men', date:'2026-10-06', kickoff:'2026-10-06T18:00:00+00:00', home:'Argentina', away:'Zambia', tournament:'Friendly',
      made:'2026-10-05T06:00:00Z', updated:'2026-10-05T06:00:00Z', p:[0.7, 0.2, 0.1], xg:[2, 0.5], likely:'2-0', side:1, ratings:[1, 2], bands:[1, 1], asOf:'2026-10-05', result:null, restored:'test'},
      {id:'men|2026-12-01|Argentina|Gambia', g:'men', date:'2026-12-01', kickoff:'2026-12-01T18:00:00+00:00', home:'Argentina', away:'Gambia', p:[0.5, 0.3, 0.2], result:null, restored:'not yet'}]));
    process.env.NOW = '2026-10-08T12:00:00Z'; await run(); delete process.env.NOW;
    const R = JSON.parse(fs.readFileSync(path.join(root, 'data/forecasts.json'), 'utf8')).entries, e = R.find(x => x.id === 'men|2026-10-06|Argentina|Zambia');
    ok(e && e.restored === 'test' && e.result && e.result.join() === '2,1' && e.outcome === 0 && !R.some(x => x.id === 'men|2026-12-01|Argentina|Gambia'),
      'a forecast lost to a fault is put back after kick-off and scored against a hand-added result; one not yet kicked off is left alone');
    fs.unlinkSync(rf); if (had === null) fs.unlinkSync(mf); else fs.writeFileSync(mf, had);
    const ff = path.join(root, 'data/forecasts.json'); fs.writeFileSync(ff, JSON.stringify({built:'x', entries:R.filter(x => !x.restored)})); }
  delete process.env.RUN_MODE; process.env.TODAY = '2026-09-26';
}
ok(menMtime > 0, 'men.json written');
{
  const {placeRow, cityCountries} = await import('./update.mjs');
  const cc = cityCountries([{city:'Monterrey', country:'Mexico'}, {city:'Monterrey', country:'Mexico'}, {city:'Auckland', country:'New Zealand'}]);
  const r1 = placeRow({home_team:'Panama', away_team:'Jamaica', tournament:'Friendly', city:'Monterrey', date:'2026-11-12'}, {}, cc);
  ok(r1.country === 'Mexico' && r1.neutral === 'TRUE' && r1.venue_src === 'city', 'a known city gives the country: neutral when neither side is from there');
  const r2 = placeRow({home_team:'Mexico', away_team:'Spain', tournament:'FIFA World Cup', city:'', date:'2026-06-20'}, {}, cc);
  ok(r2.neutral === 'FALSE' && r2.country === 'Mexico' && r2.venue_src === 'event', 'a host at its own finals keeps home advantage');
  const r3 = placeRow({home_team:'Brazil', away_team:'Spain', tournament:'FIFA World Cup', city:'', date:'2026-06-20'}, {}, cc);
  ok(r3.neutral === 'TRUE' && r3.venue_src === 'event', 'other matches at a finals tournament are neutral');
  const r4 = placeRow({home_team:'Curaçao', away_team:'Panama', tournament:'CONCACAF Nations League', city:'', date:'2026-11-09'}, {}, cc);
  ok(r4.neutral === 'FALSE' && r4.country === 'Curaçao' && r4.venue_src === 'assumed', 'otherwise the first-named team is assumed at home, and marked so');
  const r5 = placeRow({home_team:'Curaçao', away_team:'Panama', tournament:'Friendly', city:'', venue_id:7, date:'2026-11-09'}, {7:{country:'Panama', city:'Panama City'}}, cc);
  ok(r5.neutral === 'FALSE' && r5.country === 'Panama' && r5.venue_src === 'api', 'the venue\'s own country wins when the API gives one');
  const r6 = placeRow({home_team:'Palestine', away_team:'Iran', tournament:'Friendly', city:'', home_score:'0', away_score:'2', wiki_country:'Iraq', date:'2026-11-14'}, {}, cc);
  ok(r6.neutral === 'TRUE' && r6.country === 'Iraq' && r6.venue_src === 'wiki', 'a held result keeps the country Wikipedia gave: Palestine v Iran in Iraq is neutral');
  const zc = cityCountries([{city:'Zanzibar City', country:'Zanzibar'}]);
  const r7 = placeRow({home_team:'Tanzania', away_team:'Nigeria', tournament:'African Cup of Nations qualification', city:'Zanzibar City', date:'2026-11-17'}, {}, zc);
  const r8 = placeRow({home_team:'Zanzibar', away_team:'Kenya', tournament:'Friendly', city:'Zanzibar City', date:'2026-11-17'}, {}, zc);
  const r9 = placeRow({home_team:'Sudan', away_team:'Uganda', tournament:'Friendly', city:'Zanzibar City', date:'2026-11-17'}, {}, zc);
  ok(r7.country === 'Tanzania' && r7.neutral === 'FALSE' && r8.country === 'Zanzibar' && r8.neutral === 'FALSE' && r9.country === 'Zanzibar' && r9.neutral === 'TRUE',
    'Tanzania playing in Zanzibar is at home; Zanzibar\'s own matches and other teams\' there are as before');
}
// --- unit: the cross-check against API-Football (lib/apiaudit.mjs)
{
  const AU = await import('./lib/apiaudit.mjs');
  const held = AU.heldIndex({men:[{date:'2024-07-07', home_team:'Angola', away_team:'Namibia', home_score:'5', away_score:'0'}, {date:'2024-07-05', home_team:'Namibia', away_team:'Mozambique', home_score:'1', away_score:'0'}], women:[]});
  const fakeMap = f => f.skip ? {skip:f.skip} : {kind:f.kind || 'result', gender:'men', row:{date:f.date, home_team:f.h, away_team:f.a, home_score:f.hs, away_score:f.as, tournament:'COSAFA Cup', league:'COSAFA Cup', api_id:f.id}};
  const day = [{id:1, date:'2024-07-07', h:'Angola', a:'Namibia', hs:5, as:0}, {id:2, date:'2024-07-06', h:'Mozambique', a:'Namibia', hs:0, as:0}, {id:3, date:'2024-07-07', h:'Lesotho', a:'Seychelles', hs:1, as:1}, {id:4, date:'2024-07-07', h:'X', a:'Y', hs:1, as:0, kind:'fixture'}, {skip:'youth'}];
  const C = AU.compareDay(day, held, {mapFixture:fakeMap});
  ok(C.results === 3 && C.missing.length === 1 && C.missing[0].home === 'Lesotho' && C.diffs.length === 1 && C.diffs[0].score === '0-0' && C.diffs[0].held === '0-1' && C.diffs[0].heldDate === '2024-07-05',
    'cross-check: a match the site lacks is listed as missing, one held with another score as a difference (the other way round and a day apart included), a held one is passed over');
  ok(AU.auditDays({}, {end:'2026-10-06', from:'2026-10-04', perRun:5}).join() === '2026-10-06,2026-10-05,2026-10-04' && AU.auditDays({cursor:'2026-09-30'}, {end:'2026-10-06', from:'2014-11-01', perRun:2}).join() === '2026-09-30,2026-09-29'
    && AU.auditDays({done:'2026-12-01', recent:'2026-06-10'}, {end:'2026-10-06', from:'2014-11-01', perRun:300, again:3}).join() === '2026-06-10,2026-06-09,2026-10-06',
    'cross-check: the sweep works back from the archive\'s last day, picks up where it stopped, and once done goes round the last 120 days');
  const asked = [], client = {covers:() => true, fixturesOn: async d => { asked.push(d); return d === '2024-07-07' ? day : asked.length > 3 ? null : []; }};
  const state = {}, report = {};
  const S1 = await AU.sweep({client, state, report, held, today:'2026-11-15', end:'2024-07-07', from:'2024-07-01', perRun:10, mapFixture:fakeMap});
  ok(S1.asked === 3 && S1.stopped === 'request budget used up' && state.cursor === '2024-07-04' && report.missing.length === 1 && report.diffs.length === 1 && report.days === 3, 'cross-check: a run stops at the request budget and remembers where');
  const held2 = AU.heldIndex({men:[{date:'2024-07-07', home_team:'Angola', away_team:'Namibia', home_score:'5', away_score:'0'}, {date:'2024-07-06', home_team:'Mozambique', away_team:'Namibia', home_score:'0', away_score:'0'}, {date:'2024-07-07', home_team:'Seychelles', away_team:'Lesotho', home_score:'2', away_score:'1'}], women:[]});
  const S2 = await AU.sweep({client:{covers:() => true, fixturesOn: async () => []}, state, report, held:held2, today:'2026-11-16', end:'2024-07-07', from:'2024-07-01', perRun:10, mapFixture:fakeMap});
  ok(report.missing.length === 0 && report.diffs.length === 1 && report.diffs[0].home === 'Lesotho' && report.diffs[0].held === '1-2' && state.done === '2026-11-16' && S2.open.diffs === 1,
    'cross-check: an entry the site now holds drops out, one it now holds with another score becomes a difference, and the sweep ends at its first day');
  // 15 Nov 2026: the held matches carry the site's corrections, and entries settled as the feed's mistake stay out
  const arch = [{date:'2026-06-04', home_team:'Guatemala', away_team:'Czech Republic', home_score:'1', away_score:'5'}, {date:'1960-11-03', home_team:'United States', away_team:'Mexico', home_score:'3', away_score:'3'},
    {date:'2026-03-31', home_team:'Czech Republic', away_team:'Denmark', home_score:'2', away_score:'2'}, {date:'2000-01-01', home_team:'A', away_team:'B', home_score:'1', away_score:'0'}];
  const fixes = {men:[{date:'2026-06-04', home:'Guatemala', away:'Czech Republic', score:'1-5', set:{hs:1, as:3}}, {date:'1960-11-03', home:'United States', away:'Mexico', score:'3-3', set:{ts:Date.parse('1960-11-06T00:00:00Z')}},
    {date:'2000-01-01', home:'A', away:'B', drop:1}, {date:'2026-03-31', home:'Czech Republic', away:'Denmark', score:'9-9', set:{hs:0, as:0}}]};
  const H = AU.heldIndex({men:arch, women:[]}, fixes), at = (a, b) => H.men.get([a, b].sort().join('|'));
  ok(at('Guatemala', 'Czech Republic')[0].as === 3 && Math.round(Date.parse('1960-11-06T00:00:00Z') / 864e5) === at('United States', 'Mexico')[0].d && !at('A', 'B') && at('Czech Republic', 'Denmark')[0].hs === 2,
    'cross-check: held matches take the site\'s corrected score or date, a dropped row is left out, and a correction for another score is not applied');
  const day2 = [{id:11, date:'2026-06-05', h:'Czech Republic', a:'Guatemala', hs:3, as:1}, {id:12, date:'2026-03-31', h:'Czech Republic', a:'Denmark', hs:1, as:1}, {id:13, date:'2026-06-05', h:'Barbados', a:'Elsewhere', hs:1, as:0}];
  const C2 = AU.compareDay(day2, H, {mapFixture:fakeMap}), C3 = AU.compareDay(day2, AU.heldIndex({men:arch, women:[]}), {mapFixture:fakeMap});
  ok(C3.diffs.length === 2 && C2.diffs.length === 1 && C2.diffs[0].api_id === 12 && C2.missing.length === 1, 'cross-check: a score the site has already corrected is no longer listed as a difference');
  const rep3 = {missing:C2.missing.slice(), diffs:C2.diffs.slice()}, S3 = await AU.sweep({client:{covers:() => true, fixturesOn: async () => []}, state:{done:'2026-11-15'}, report:rep3, held:H, today:'2026-11-16',
    end:'2026-10-06', from:'2014-11-01', perRun:1, mapFixture:fakeMap, settled:[{api_id:12, note:'the feed has the score after 90 minutes'}, {api_id:13, note:'the feed names the wrong team'}]});
  ok(rep3.missing.length === 0 && rep3.diffs.length === 0 && S3.settled === 2 && S3.open.missing === 0, 'cross-check: entries settled as the feed\'s mistake are left out and counted');
  // 15 Nov 2026: each entry is looked up on the two teams' Wikipedia pages as they stood some weeks after the match
  { const WC = await import('./lib/wikicheck.mjs');
    const box = (date, t1, sc, t2, extra = '') => `{{football box collapsible|date=${date}|team1={{fbw-rt|${t1}}}|score=${sc}|team2={{fbw|${t2}}}${extra}}}\n`;
    const pagesNow = {}, pagesThen = {
      "Czech Republic women's national football team": '==Results and fixtures==\n===2023===\n' + box('14 July', 'CZE', '3–0', 'SVK', '|location=[[Opava]], Czech Republic|round=Friendly') + box('18 July', 'CZE', '1–1', 'POL'),
      "Slovakia women's national football team": '===2023===\n' + box('14 July 2023', 'CZE', '3–0', 'SVK', '|stadium=Stadion|location=Opava, Czech Republic'),
      "Chile women's national football team": '===2023===\n' + box('5 February', 'CHI', '4–0', 'PAN', '|round=Unofficial Friendly|location=Santiago, Chile'),
      "Panama women's national football team": '===2023===\n' + box('5 February', 'CHI', '4–0', 'PAN', '|round=Unofficial Friendly') + box('16 February 2024', 'PAN', '2–0', 'PAR'),
      "Paraguay women's national football team": '',
      "Bangladesh women's national football team": '===2023===\n' + box('16 July', 'BAN', '0–0', 'NEP', '|penaltyscore=2–4|location=Dhaka, Bangladesh'),
      "Nepal women's national football team": '===2023===\n' + box('13 July', 'BAN', '1–1', 'NEP')};
    const asked = []; let fail = '';
    const fetchW = async url => { const u = new URL(url), t = u.searchParams.get('titles'), then = u.searchParams.get('rvstart'); asked.push(t + (then ? ' @' + then.slice(0, 10) : ' @now'));
      if (t === fail) return {ok:false, status:503, json: async () => ({})};
      const text = (then ? pagesThen : pagesNow)[t];
      return {ok:true, json: async () => ({query:{pages:[text === undefined ? {title:t, missing:true} : {title:t, revisions:[{slots:{main:{content:text}}}]}]}})}; };
    const E = (date, home, score, away, extra = {}) => ({g:'women', date, home, away, score, api_id:date + home, ...extra});
    const rep = {missing:[E('2023-07-14', 'Czech Republic', '3-0', 'Slovakia'), E('2023-02-05', 'Chile', '4-0', 'Panama'), E('2023-07-16', 'Bangladesh', '0-0', 'Nepal'), E('2023-07-05', 'Bangladesh', '2-0', 'Nepal'), E('2026-11-10', 'Chile', '1-0', 'Paraguay')],
      diffs:[E('2024-02-16', 'Paraguay', '0-2', 'Panama', {held:'2-0', heldDate:'2024-02-16'})]};
    const S = await WC.wikiCheck({report:rep, cache:{titles:{}}, fetchImpl:fetchW, today:'2026-11-15', pauseMs:0});
    const w = (i, list = rep.missing) => list[i].wiki || {};
    ok(S.checked === 6 && S.agree === 4 && S.none === 2 && w(0).found === 'agree' && w(0).pages === 'HA' && w(0).city === 'Opava' && w(0).country === 'Czech Republic' && w(0).date === '2023-07-14' && w(0).asOf === '2023-09-27',
      'Wikipedia check: a match on both teams\' pages of the time is marked as agreed, with its place');
    ok(w(1).found === 'agree' && /Unofficial/.test(w(1).lesser || '') && w(2).found === 'agree' && w(2).shootout === 'Nepal' && w(2).pages === 'H' && w(2).otherLists === 1 && w(0).otherLists === undefined && w(0, rep.diffs).otherLists === 0,
      'Wikipedia check: a label such as "unofficial" is carried, and the winner of a shoot-out');
    ok(w(3).found === 'none' && w(0, rep.diffs).found === 'agree' && w(0, rep.diffs).first === 'Panama' && w(0, rep.diffs).pages === 'A',
      'Wikipedia check: nothing within three days is "none"; a match the page lists the other way round still agrees');
    ok(asked.includes("Czech Republic women's national football team @2023-09-27") && asked.includes("Chile women's national football team @now") && asked.filter(t => t.startsWith('Bangladesh')).length === 1 && w(4).found === 'none' && !w(4).asOf,
      'Wikipedia check: an old match is read on the page as it stood then, a recent one on the page as it is, and a team and month only once');
    const rep2 = {missing:[E('2023-07-14', 'Czech Republic', '2-0', 'Slovakia'), E('2023-07-16', 'Bangladesh', '0-0', 'Nepal')], diffs:[]}; fail = "Nepal women's national football team";
    const S2 = await WC.wikiCheck({report:rep2, cache:{titles:{'women|Slovakia':{main:"Slovakia women's national football team"}}}, fetchImpl:fetchW, today:'2026-11-15', pauseMs:0});
    ok(rep2.missing[0].wiki.found === 'differ' && rep2.missing[0].wiki.others.join() === '2023-07-14 3-0' && !rep2.missing[1].wiki && S2.errors === 1 && S2.checked === 1,
      'Wikipedia check: another score on the pages is "differ", and an entry whose page could not be read is left for the next run');
    const rep3b = {missing:[E('2023-07-14', 'Czech Republic', '3-0', 'Slovakia'), E('2023-02-05', 'Chile', '4-0', 'Panama')], diffs:[]}; fail = '';
    const S3b = await WC.wikiCheck({report:rep3b, cache:{}, fetchImpl:fetchW, today:'2026-11-15', pauseMs:0, limit:2});
    ok(S3b.asked === 2 && S3b.checked === 1 && rep3b.missing[0].wiki && !rep3b.missing[1].wiki, 'Wikipedia check: it stops at its request limit and picks up next run'); }
}
// --- unit: Wikipedia's match boxes, November 2026: years from headings, sides not decided, group articles, venues from the teams' pages
{
  const W = await import('./lib/wikivenues.mjs'), R = await import('./lib/wikiresults.mjs');
  const page = "==Results==\n===2025===\n{{football box collapsible|date=14 November|team1={{fb-rt|IRQ}}|score=1–0|team2={{fb|IRN}}|location=[[Basra]], Iraq}}\n" +
    "=== [[2026 in Iraqi football|2026]] ===\n====November====\n{{football box\n|date= 17 November<ref>{{cite web|date=2026-11-01|title=x}}</ref>\n|time = 22:45\n|round=[[2026 Basra International Tournament|Basra Tournament]]\n|team1 = {{fb-rt|IRQ}}\n|score = –\n|team2 = {{fb|IRN}}\n|stadium    = [[]], [[Basra]]\n}}\n" +
    "{{#invoke:football box collapsible|main|date=November 20|team1={{fb-rt|IRQ}}|team2={{fb|BGD}}|location=[[Doha]], Qatar}}\n" +
    "{{football box|date=23 November|team1={{fb-rt|IRQ}}|team2={{fb|OMA}} or {{fb|TJK}}|location=[[Doha]], Qatar}}\n" +
    "==Head to head==\n{{football box|date=1 May|team1={{fb|IRQ}}|team2={{fb|SYR}}}}\n==Upcoming matches==\n{{football box|date=3 March|team1={{fb|IRQ}}|team2={{fb|SYR}}|location=[[Amman]], Jordan}}";
  const M = W.pageMatches(page, '2026-11-14');
  ok(M.length === 4 && M[0].date === '2025-11-14' && M[1].date === '2026-11-17' && M[2].date === '2026-11-20' && M[3].date === '2027-03-03',
    'Wikipedia: a date with no year takes the year of its section; outside a year section it is skipped, and under "Upcoming matches" it is the next such day');
  ok(M[1].city === 'Basra' && M[1].stadium === '' && M[1].timed === 1 && !M[1].kickoff && M[1].link === '2026 Basra International Tournament', 'Wikipedia: "[[]], [[Basra]]" still gives the city; a bare time counts as a time; the linked competition is kept');
  ok(M[2].t2 === 'BAN', 'Wikipedia: the #invoke form of a box is read, and ISO\'s code (BGD) is turned into FIFA\'s (BAN)');
  ok(!M.some(m => m.t2 === 'OMA') && W.boxTeam('{{fb|OMA}} or {{fb|TJK}}') === null && W.boxTeam('Winner SF1') === null && W.boxTeam('{{fb|CIV}}<ref>a or b</ref>') === 'CIV',
    'Wikipedia: a side still to be decided ("A or B", "Winner SF1") is no team');
  ok(W.boxDate('{{Start date|df=yes|2016|6|4}}') === '2016-06-04' && W.boxDate('{{Start date|2016|6|4|df=y}}') === '2016-06-04', 'Wikipedia: a start date is read with its setting before or after the numbers');
  ok(W.boxDate('15–17 November', 2026) === null && W.boxDate('31 February', 2026) === null && W.boxDate('TBD', 2026) === null && W.boxDate('14 November 2026', 2025) === '2026-11-14',
    'Wikipedia: a range of days, an impossible day and TBD give no date; a full date ignores the heading');
  const qual = "==Group stage==\n===Group A===\n{{main|2027 Africa Cup of Nations qualification Group A}}\n{{main|2027 Africa Cup of Nations qualification Group B}}\n{{#lst:2027 Africa Cup of Nations qualification preliminary round|Preliminary round}}\n{{main|2027 Africa Cup of Nations}}\n{{see also|2027 Africa Cup of Nations qualification squads}}";
  ok(W.compSubs(qual, 'African Cup of Nations qualification', 2026, false).join('|') === '2027 Africa Cup of Nations qualification Group A|2027 Africa Cup of Nations qualification Group B|2027 Africa Cup of Nations qualification preliminary round',
    'Wikipedia: a competition article hands on to its group articles, not to the finals or the squads');
  { /* the group articles are read and their boxes used */
    const pages = {'Q':qual.replace(/2027 Africa Cup of Nations qualification Group A/, 'GA'), 'GA':"{{football box|date={{Start date|2026|11|15|df=y}}|team1={{fb-rt|SDN}}|team2={{fb|SEN}}|stadium=[[Juba Stadium]], [[Juba]]}}"};
    const asked = [];
    const fake = async url => { const q = new URL(url).searchParams; asked.push(q.get('page')); return {ok:true, json: async () => ({parse:{wikitext:pages[q.get('page')] || ''}})}; };
    const cache = {titlesV:2, titles:{'men|Sudan':{title:'', main:'', checked:'2026-11-14'}, 'men|Senegal':{title:'', main:'', checked:'2026-11-14'}}, pages:{}, comps:{'men|African Cup of Nations qualification|2026':{titles:['Q'], checked:'2026-11-01'}}};
    const fxs = [{api_id:9, gender:'men', date:'2026-11-17', home_team:'Sudan', away_team:'Senegal', tournament:'African Cup of Nations qualification'}];
    const Rv = await W.wikiVenues(fxs, cache, {fetchImpl:fake, today:'2026-11-14', cities:new Map([['juba', 'South Sudan']]), cityKey:c => String(c).toLowerCase(), toArchive:x => x});
    ok(asked.includes('Q') && cache.comps['men|African Cup of Nations qualification|2026'].subs.includes('2027 Africa Cup of Nations qualification Group B'), 'Wikipedia: the articles a competition hands on to are remembered and read');
    cache.comps['men|African Cup of Nations qualification|2026'].subs = ['GA']; cache.pages = {};
    const Rv2 = await W.wikiVenues(fxs, cache, {fetchImpl:fake, today:'2026-11-14', cities:new Map([['juba', 'South Sudan']]), cityKey:c => String(c).toLowerCase(), toArchive:x => x});
    const h2 = Rv2.found.get('9');
    ok(h2 && h2.country === 'South Sudan' && h2.city === 'Juba' && !h2.date, 'Wikipedia: a group article\'s box gives the venue (Sudan v Senegal in Juba) and, having no time, leaves the feed\'s date alone');
  }
  { /* a competition's article: the year from its title, and one more after the New Year */
    const cup = "==Group A==\n{{football box|date=28 June|team1={{fb-rt|ANG}}|score=0–0|team2={{fb|NAM}}|location=[[Gqeberha]]}}\n{{football box|date=8 December|team1={{fb-rt|ZAN}}|score=1–1|team2={{fb|SUD}}}}\n{{football box|date=5 January|team1={{fb-rt|KEN}}|score=2–1|team2={{fb|TAN}}}}";
    const Rs = R.pageResults(cup, '2024-01-01', '2025-12-31', W.titleYear('2024 COSAFA Cup'));
    ok(W.titleYear('2024 COSAFA Cup') === 2024 && W.titleYear("Football at the 2023 Island Games – Men's tournament") === 2023 && W.titleYear('2026–27 UEFA Nations League A') === null && W.titleYear('2027 Africa Cup of Nations qualification Group A') === null,
      'Wikipedia: a competition article\'s year comes from its title; a two-year season or a qualifying competition gives none');
    ok(Rs.length === 3 && Rs[0].date === '2024-06-28' && Rs[1].date === '2024-12-08' && Rs[1].t2 === 'SDN' && Rs[2].date === '2025-01-05' && R.pageResults(cup, '2024-01-01', '2025-12-31').length === 0,
      'Wikipedia: boxes with no year on a competition article take the article\'s year, the next one after the New Year; SUD is read as Sudan');
  }
  ok(W.feedHas('2026-12-05', ['2026-12-05']) && W.feedHas('2026-12-05', ['2026-12-01'], ['2026-12-05']) && !W.feedHas('2026-12-05', ['2026-12-01'], ['2026-12-01', '2026-12-05']) && !W.feedHas('2026-12-05', [], ['2026-12-05']),
    'Wikipedia: a box near a feed fixture is that fixture, unless the same page lists the pair twice (two friendlies in a week)');
  { /* venues from the two teams' own pages, for a fixture and for a held result */
    const cache = {titles:{'men|Palestine':{title:'', main:'P'}, 'men|Iran':{title:'I', main:''}, 'men|Taiwan':{title:'T', main:''}},
      resultPages:{I:{fetched:'2026-11-14', results:[{date:'2026-11-14', t1:'IRN', t2:'PLE', hs:2, as:0, city:'Basra', country:'', stadium:''}], upcoming:[{date:'2026-11-17', t1:'IRQ', t2:'IRN', city:'Basra', country:'', stadium:''}]},
        T:{fetched:'2026-11-14', results:[{date:'2026-11-14', t1:'TPE', t2:'KGZ', hs:1, as:3, city:'Nam Dinh', country:'Vietnam', stadium:''}], upcoming:[]}}};
    const opt = {cities:new Map([['basra', 'Iraq']]), cityKey:c => String(c).toLowerCase(), toArchive:x => x, known:new Set(['Iraq', 'Vietnam'])};
    const v1 = R.teamPageVenue(cache, 'men', {date:'2026-11-14', home_team:'Palestine', away_team:'Iran', home_score:'0', away_score:'2'}, opt);
    const v2 = R.teamPageVenue(cache, 'men', {date:'2026-11-17', home_team:'Iraq', away_team:'Iran'}, opt);
    const v3 = R.teamPageVenue(cache, 'men', {date:'2026-11-14', home_team:'Taiwan', away_team:'Kyrgyzstan', home_score:'0', away_score:'3'}, opt);
    const v4 = R.teamPageVenue(cache, 'men', {date:'2026-11-14', home_team:'Palestine', away_team:'Iran'}, opt);
    ok(v1 && v1.country === 'Iraq' && v1.city === 'Basra' && v2 && v2.country === 'Iraq', 'Wikipedia: the teams\' own pages give the venue of a held result (Palestine v Iran in Basra) and of a fixture');
    ok(v3 === null && v4 === null, 'Wikipedia: a result box with a different score, or a result box for a match not played yet, gives no venue');
  }
  { /* the linked article names the competition */
    const N = await import('./lib/names.mjs');
    const tours = new Set(['African Cup of Nations qualification', 'UEFA Nations League', 'CONCACAF Nations League', 'Friendly']), map = N.makeTournamentMapper({men:tours, women:new Set()});
    ok(R.tournamentFor('2027 AFCON qualification', 'men', map, tours, '2027 Africa Cup of Nations qualification') === 'African Cup of Nations qualification'
      && R.tournamentFor('2026–27 Nations League', 'men', map, tours, '2026–27 CONCACAF Nations League A') === 'CONCACAF Nations League'
      && R.tournamentFor('2027 AFCON Q', 'men', map, tours) === 'African Cup of Nations qualification'
      && R.tournamentFor('2026 Basra International Tournament', 'men', map, tours, '2026 Basra International Tournament') === 'Basra International',
      'Wikipedia: the linked article names the competition where the text is short (AFCON, a bare "Nations League"); an unknown one stays as written');
  }
  { /* two pages name different opponents for a team on one day */
    const mk = (t1, t2, d = '2026-11-17') => ({date:d, t1, t2, kickoff:'', city:'Sisaket', country:'Thailand', stadium:'', comp:"2026 King's Cup"});
    const cache = {titles:{'men|Oman':{title:'O', main:'', checked:'2026-11-15'}, 'men|Thailand':{title:'T', main:'', checked:'2026-11-15'}, 'men|Tajikistan':{title:'J', main:'', checked:'2026-11-15'}, 'men|Brunei':{title:'B', main:'', checked:'2026-11-15'}},
      resultPages:{O:{fetched:'2026-11-15', results:[], upcoming:[mk('OMA', 'THA')]}, T:{fetched:'2026-11-15', results:[], upcoming:[mk('TJK', 'THA')]}, J:{fetched:'2026-11-15', results:[], upcoming:[mk('TJK', 'THA')]}, B:{fetched:'2026-11-15', results:[], upcoming:[mk('OMA', 'BRU'), mk('BRU', 'OMA', '2026-11-20'), mk('BRU', 'OMA', '2026-11-24')]}}};
    const known = [{date:'2026-01-01', home_team:'Oman', away_team:'Thailand'}, {date:'2026-01-02', home_team:'Tajikistan', away_team:'Brunei'}];
    const U = await R.wikiResults({g:'men', known, teams:new Set(['Oman', 'Thailand', 'Tajikistan', 'Brunei']), cache, today:'2026-11-15', everyDays:99, limit:0, fetchImpl:async () => { throw new Error('none'); }});
    const ids = U.upcoming.map(x => x.date.slice(8) + ' ' + x.home_team + ' v ' + x.away_team).join('; ');
    ok(ids === '17 Tajikistan v Thailand; 20 Brunei v Oman; 24 Brunei v Oman' && U.stats.disagree === 2, 'Wikipedia: a team given two opponents on one day keeps the match both teams\' pages list; with neither on both, both are set aside');
    ok(U.upcoming[1].pairDates.join() === '2026-11-17,2026-11-20,2026-11-24' && U.upcoming[0].pages === 2, 'Wikipedia: a fixture carries the days its own page gives the pair, and how many teams\' pages list it');
  }
}
{
  const {mapFixture} = await import('./lib/apifootball.mjs');
  const {TEAM_ALIASES} = await import('./lib/names.mjs');
  ok(TEAM_ALIASES['Bosnia-Herzegovina'] === 'Bosnia and Herzegovina' && TEAM_ALIASES['Central Africa'] === 'Central African Republic' && TEAM_ALIASES['French Guyana'] === 'French Guiana', 'API spellings seen on 25 Oct mapped');
  const mt = n => n === 'Liechtenstein' ? {name:n, gender:'men'} : {unmatched:n, gender:'men'};
  const club = mapFixture({league:{name:'Friendlies', country:'World'}, teams:{home:{name:'Liechtenstein'}, away:{name:'SC Freiburg'}}, fixture:{status:{short:'FT'}}, goals:{home:0, away:3}}, mt, () => ({name:'Friendly'}));
  ok(club.skip === 'clubs', 'a club in a national-team friendly is a club match, not an unknown team');
  const mt2 = n => n === 'Canada' ? {name:n, gender:'men'} : {unmatched:n, gender:'men'};
  const ph = mapFixture({league:{name:'Friendlies', country:'World'}, teams:{home:{name:'Canada'}, away:{name:'Winner Play-off 2'}},
    fixture:{id:77, date:'2026-12-01T00:00:00+00:00', status:{short:'TBD'}, venue:{}}, goals:{home:null, away:null}}, mt2, () => ({name:'Friendly'}));
  ok(ph.kind === 'fixture' && ph.row.away_team === 'To be decided' && ph.row.tbd === 1 && ph.row.tbc === 1, 'a fixture with its opponent and time still to come is kept, marked plainly');
  ok(planDates('2026-09-26', '2026-09-26', {}, 'full', 60).length === 3 + 2 + 59, 'paid plan looks 60 days ahead');
}
ok(prune([{date:'2026-09-01', home_team:'A', away_team:'B'}], [{date:'2026-09-20', home_team:'X', away_team:'Y'}]).length === 0, 'rows a week before the archive end are dropped');

// the free plan's date window: dates it refuses are skipped, not a stop, and later dates outside it cost nothing
{
  const asked = [];
  globalThis.fetch = async url => { const u = new URL(url), d = u.searchParams.get('date'); asked.push(u.pathname + (d ? ' ' + d : ''));
    const inside = !d || (d >= '2026-09-25' && d <= '2026-09-27');
    const body = !inside ? {errors:{plan:'Free plans do not have access to this date, try from 2026-09-25 to 2026-09-27.'}, response:[]}
      : u.pathname === '/fixtures' ? {errors:[], response: DAYS[d] || []} : {errors:[], response:[]};
    return {ok:true, status:200, headers:{get:() => null}, json: async () => body}; };
  const stw = await run();
  const fx = asked.filter(a => a.startsWith('/fixtures'));
  ok(fx.slice(0, 3).join() === '/fixtures 2026-09-25,/fixtures 2026-09-26,/fixtures 2026-09-27', 'yesterday, today and tomorrow asked first');
  ok(fx.length === 4 && stw.api.stopped == null && stw.api.planWindow && stw.api.planWindow.from === '2026-09-25', 'one refused date teaches the window; no stop, no wasted requests');
}
// a server error on one date is retried once, then skipped; the rest of the run carries on
{
  let n500 = 0; const asked = [];
  globalThis.fetch = async url => { const u = new URL(url), d = u.searchParams.get('date'); asked.push(d);
    if (d === '2026-09-27'){ n500++; return {ok:false, status:500, headers:{get:() => null}, json: async () => ({})}; }
    return {ok:true, status:200, headers:{get:() => null}, json: async () => ({errors:[], response: u.pathname === '/fixtures' ? (DAYS[d] || []) : []})}; };
  const st5 = await run();
  ok(n500 === 2 && st5.api.stopped == null && st5.api.failed.length === 1 && asked.filter(Boolean).length > 3, 'server error retried once, then that date skipped without stopping');
}
// API error stops the run cleanly and keeps the data written
globalThis.fetch = async () => ({ok:true, status:200, headers:{get:() => null}, json: async () => ({errors:{plan:'Free plans do not have access to this season'}, response:[]})});
const st3 = await run();
ok(/Free plans/.test(st3.api.stopped) && st3.men.archive.rows === 6, 'plan error reported in status; archive still written');

// --- forecast record
{
  const {scoreForecast, updateRecord} = await import('./lib/forecasts.mjs');
  const s1 = scoreForecast([0.5, 0.3, 0.2], 2, 1);
  ok(Math.abs(s1.ll - 0.69315) < 1e-4 && s1.hit && Math.abs(s1.brier - 0.38) < 1e-9, 'scoring: log-loss, Brier, favourite');
  const fx = {men:[{date:'2026-10-09', kickoff:'2026-10-09T19:00:00Z', home:'A', away:'B', tournament:'Friendly'}], women:[]};
  const pred = (g, list) => list.map(() => ({p:[0.6, 0.25, 0.15], xg:[1.8, 0.7], likely:'1-0', side:1, ratings:[1800, 1600], bands:[120, 140], asOf:'2026-10-01'}));
  let rec = updateRecord([], fx, pred, {men:[], women:[]}, Date.parse('2026-10-05T06:00:00Z'), 'run1');
  ok(rec.made === 1 && rec.list[0].made === 'run1' && !rec.list[0].result, 'forecast recorded before kick-off');
  const pred2 = (g, list) => list.map(() => ({p:[0.55, 0.27, 0.18], xg:[1.6, 0.8], likely:'1-0', side:1, ratings:[1790, 1610], bands:[120, 140], asOf:'2026-10-08'}));
  rec = updateRecord(rec.list, fx, pred2, {men:[], women:[]}, Date.parse('2026-10-09T06:00:00Z'), 'run2');
  ok(rec.updated === 1 && rec.list[0].p[0] === 0.55 && rec.list[0].made === 'run1', 'updated on later runs until kick-off');
  rec = updateRecord(rec.list, fx, () => [{p:[0.1, 0.1, 0.8], xg:[0, 3], likely:'0-3', side:1, ratings:[1, 2], bands:[1, 1], asOf:'x'}],
    {men:[{date:'2026-10-09', home_team:'B', away_team:'A', home_score:'0', away_score:'2'}], women:[]}, Date.parse('2026-10-10T06:00:00Z'), 'run3');
  ok(rec.list[0].p[0] === 0.55 && rec.scored === 1, 'frozen at kick-off, then scored');
  ok(rec.list[0].result.join('-') === '2-0' && rec.list[0].outcome === 0, 'result found with the teams the other way round');
  const lost = updateRecord([{id:'x', g:'men', date:'2026-09-01', kickoff:'2026-09-01T18:00:00Z', home:'C', away:'D', p:[0.4, 0.3, 0.3], result:null}],
    {men:[], women:[]}, pred, {men:[], women:[]}, Date.parse('2026-10-01T06:00:00Z'), 'r');
  ok(lost.list[0].void, 'forecast with no result after three weeks is marked void, not scored');
  // a fixture whose date moves before kick-off: the old forecast goes, the new date gets its own
  const fxA = {men:[{date:'2026-11-09', kickoff:'2026-11-09T21:00:00+00:00', home:'Jamaica', away:'Mexico', tournament:'CONCACAF Nations League'}], women:[]};
  let mvd = updateRecord([], fxA, pred, {men:[], women:[]}, Date.parse('2026-10-31T06:00:00Z'), 'r1');
  const fxB = {men:[{date:'2026-11-14', kickoff:'2026-11-14T12:00:00+00:00', home:'Jamaica', away:'Mexico', tournament:'CONCACAF Nations League'}], women:[]};
  mvd = updateRecord(mvd.list, fxB, pred, {men:[], women:[]}, Date.parse('2026-11-01T06:00:00Z'), 'r2');
  ok(mvd.dropped === 1 && mvd.made === 1 && mvd.list.length === 1 && mvd.list[0].date === '2026-11-14', 'moved fixture: stale forecast dropped, new date forecast');
  const kept = updateRecord(mvd.list, {men:[], women:[]}, pred, {men:[], women:[]}, Date.parse('2026-11-02T06:00:00Z'), 'r3');
  ok(kept.dropped === 0 && kept.list.length === 1, 'an empty fixture list never wipes open forecasts');
  // a fixture moved by two days after its first kick-off time passed (Morocco v Niger, 11 → 13 November 2026): the old forecast goes
  { const mn = (d, made, res) => ({id:'men|' + d + '|Morocco|Niger', g:'men', date:d, kickoff:d + 'T12:00:00+00:00', home:'Morocco', away:'Niger', made, p:[0.8, 0.15, 0.05], result:res || null});
    const rowsMN = {men:[{date:'2026-11-13', home_team:'Morocco', away_team:'Niger', home_score:'5', away_score:'1'}], women:[]};
    const mv2 = updateRecord([mn('2026-11-11', '2026-11-10T07:00:00Z'), mn('2026-11-13', '2026-11-12T01:00:00Z')], {men:[], women:[]}, pred, rowsMN, Date.parse('2026-11-14T06:00:00Z'), 'r');
    /* two real matches three days apart, both listed before the first kicked off, the first with no result yet: both stay */
    const real2 = updateRecord([mn('2026-11-11', '2026-11-08T07:00:00Z'), mn('2026-11-13', '2026-11-08T07:00:00Z')], {men:[], women:[]}, pred, rowsMN, Date.parse('2026-11-14T06:00:00Z'), 'r');
    ok(mv2.list.length === 1 && mv2.list[0].date === '2026-11-13' && mv2.list[0].result.join() === '5,1' && mv2.dropped === 1 && real2.list.length === 2 && real2.dropped === 0,
      'a fixture moved two days after its kick-off time had passed: the old forecast goes, the new one is scored; two real matches three days apart both stay'); }
  // a fixture whose date moves after its first kick-off time has passed: one match, one scored forecast
  const tk = d => ({id:'men|' + d + '|Taiwan|Kyrgyzstan', g:'men', date:d, kickoff:d + 'T12:00:00+00:00', home:'Taiwan', away:'Kyrgyzstan', p:[0.08, 0.17, 0.75], result:null});
  const played = {men:[{date:'2026-11-14', home_team:'Taiwan', away_team:'Kyrgyzstan', home_score:'0', away_score:'2'}], women:[]};
  const two = updateRecord([tk('2026-11-13'), tk('2026-11-14')], {men:[], women:[]}, pred, played, Date.parse('2026-11-14T15:00:00Z'), 'r');
  const both = updateRecord([{...tk('2026-11-13'), result:[0, 2], outcome:2, hit:true}, {...tk('2026-11-14'), result:[0, 2], outcome:2, hit:true}], {men:[], women:[]}, pred, played, Date.parse('2026-11-15T06:00:00Z'), 'r');
  const apart = updateRecord([tk('2026-11-13'), tk('2026-11-14')], {men:[], women:[]}, pred,
    {men:[{date:'2026-11-13', home_team:'Taiwan', away_team:'Kyrgyzstan', home_score:'1', away_score:'1'}, ...played.men], women:[]}, Date.parse('2026-11-14T15:00:00Z'), 'r');
  ok(two.list.length === 1 && two.list[0].date === '2026-11-14' && two.scored === 1 && two.dropped === 1 && both.list.length === 1 && both.list[0].date === '2026-11-14' &&
    apart.list.length === 2 && apart.scored === 2 && apart.list[0].result.join('-') === '1-1' && apart.list[1].result.join('-') === '0-2',
    'a match moved a day after its first kick-off time: one forecast scored, the stale one dropped; two real matches a day apart both count');
}
// end to end: the site's own model inside the job
{
  const root2 = fs.mkdtempSync(path.join(os.tmpdir(), 'formline-'));
  fs.mkdirSync(path.join(root2, 'build', 'store'), {recursive:true});
  fs.copyFileSync(path.join(HERE, '..', 'index.html'), path.join(root2, 'index.html'));
  globalThis.fetch = async url => { const u = new URL(url);
    const body = u.pathname === '/fixtures' ? {errors:[], response: DAYS[u.searchParams.get('date')] || []}
      : {errors:[], response: VENUES[u.searchParams.get('id')] ? [{id:1, name:'V', ...VENUES[u.searchParams.get('id')]}] : []};
    return {ok:true, status:200, headers:{get:() => '90'}, json: async () => body}; };
  Object.assign(process.env, {FORMLINE_ROOT:root2, NOW:'2026-09-26T07:00:00Z'});
  const {run: run2} = await import('./update.mjs?again');
  const s4 = await run2();
  const rec2 = JSON.parse(fs.readFileSync(path.join(root2, 'data/forecasts.json'), 'utf8'));
  const e = rec2.entries[0];
  ok(rec2.entries.length === 1 && e.home === 'Argentina' && e.p.length === 3 && Math.abs(e.p[0] + e.p[1] + e.p[2] - 1) < 1e-3, 'job records a forecast with the site model');
  ok(e.xg.length === 2 && /^\d+-\d+$/.test(e.likely) && s4.forecasts.newThisRun === 1, 'forecast carries expected goals and a predicted score');
}
// the predicted score agrees with the pick (12 Nov 2026: 1-1 used to sit beside a 44% favourite)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  const r = m.run(`(() => { let n = 0, bad = 0, was = 0;
    for (const g of ['men', 'women']) for (let e = 0.04; e < 0.965; e += 0.005){
      const sl = scorelines(e, g), p = [sl.probs.home, sl.probs.draw, sl.probs.away], top = p.indexOf(Math.max(...p));
      const sign = x => x[0] > x[1] ? 0 : x[0] === x[1] ? 1 : 2;
      n++; if (sign(sl.pick) !== top) bad++; if (sign(sl.top[0]) !== top) was++; }
    return {n, bad, was, a:scoreWord([0.26, 0.30, 0.44], '1-1'), b:scoreWord([0.26, 0.30, 0.44], '0-1'), c:scoreWord([0.3, 0.4, 0.3], '1–1')}; })()`);
  ok(r.n > 300 && r.bad === 0 && r.was > 0, 'predicted score always agrees with the pick, where the single likeliest score often did not');
  ok(r.a === 'likeliest single score' && r.b === 'predicted score' && r.c === 'predicted score', 'an old stored score that disagrees with the pick is named for what it was');
}
// --- Wikipedia's other team codes (5 Dec 2026): matches with these were skipped by the nightly reader
{
  const {fifaCode, codeOf} = await import('./lib/fifacodes.mjs');
  const W = await import('./lib/wikivenues.mjs');
  const pairs = [['KVX', 'Kosovo'], ['JAP', 'Japan'], ['NMK', 'North Macedonia'], ['MLD', 'Moldova'], ['SWI', 'Switzerland'], ['LIT', 'Lithuania'], ['ROK', 'South Korea'],
    ['BKF', 'Burkina Faso'], ['SAF', 'South Africa'], ['MNP', 'Northern Mariana Islands'], ['SVG', 'Saint Vincent and the Grenadines'], ['MAF', 'Saint Martin'], ['CUR', 'Curaçao'], ['ROC', 'Taiwan']];
  const bad = pairs.filter(([c, n]) => fifaCode(c) !== codeOf(n) || W.boxTeam('{{fbw|' + c + '}}') !== codeOf(n));
  ok(!bad.length && fifaCode('KOS') === 'KOS' && fifaCode('JPN') === 'JPN', 'Wikipedia\'s other codes for fourteen teams read as the teams themselves (' + bad.map(x => x[0]).join() + ')');
}
// --- not counted, records disagree, on the tournament pages (Seb, 5 Dec 2026): listed under the rated matches, marked
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  const row = (date, home, hs, as, away) => ({date, home_team:home, away_team:away, home_score:String(hs), away_score:String(as), tournament:'Pan Arab Games', city:'Beirut', country:'Lebanon', neutral:'TRUE'});
  const rows = JSON.stringify([row('1957-10-19', 'Iraq', 3, 3, 'Morocco'), row('1957-10-19', 'Tunisia', 4, 3, 'Libya'), row('1957-10-21', 'Morocco', 5, 1, 'Libya'), row('1957-10-21', 'Tunisia', 4, 2, 'Iraq'),
    row('1957-10-23', 'Iraq', 3, 1, 'Libya'), row('1957-10-23', 'Morocco', 3, 1, 'Tunisia'), row('1957-10-26', 'Morocco', 1, 1, 'Syria'), row('1957-10-27', 'Syria', 3, 1, 'Tunisia')]);
  const r = m.run(`(() => { const g = 'men', ms = normalize(${rows}, g);
    state.eras[g] = setWeights(ms, g); state.matches[g] = ms; state.bounds[g] = {min:ms[0].ts, max:ms[ms.length - 1].ts};
    state.dataInfo[g] = {source:'build', meta:{}}; state.upstreamNames[g] = 'unavailable'; state.former[g] = buildFormer([]); state.shootouts[g] = new Map(); state.gender = g;
    const e = getEditions(g).list.find(x => x.tournament === 'Pan Arab Games'), D = editionDisputed(e);
    return {n:e.matches.length, dis:D.map(x => x.home+' '+x.away).join(), rated:e.matches.some(x => x.disputed), src:viewEdition.toString().includes('matchRows+disRows')}; })()`);
  ok(r.n === 8 && r.dis === 'Lebanon Jordan' && !r.rated && r.src,
    'not counted, records disagree: the tournament page lists them under its rated matches, outside the tournament itself (' + r.dis + ')');
}
// --- Head to head, back on 29 Dec 2026 (Seb picked Desktop C and Phone A on the design canvas)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const r = JSON.parse(m.run(`(() => { state.params = {a:'England', b:'Germany'}; state.arg = null; state.arg2 = null; state.route = 'h2h'; viewH2H();
    const h = document.getElementById('app').innerHTML, p = document.getElementById('h2hMeet').innerHTML;
    const rec = (h.match(/<div class="h3-rec-n">.*?<\\/div><\\/div>/) || [''])[0].replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim();
    return JSON.stringify({tape:/class="h3-box h3-tape"/.test(h) && h.includes('The tale of the tape'), conf:/&middot; UEFA<\\/span><span class="tchip/.test(h) && /h3-tpct/.test(h),
      rec:/^\\d+ England wins \\d+ draws? \\d+ Germany wins$/.test(rec), fc:/If they met now/.test(h) && /h3-pbar/.test(h), far:/How far apart/.test(h),
      pens:/Germany’s wins came on penalties \\(1990, 1996/.test(h), gd:/goal difference/.test(h),
      decs:(p.match(/class="h3-dech"><span>\\d+s/g) || []).length, open:(p.match(/<div class="h3-dec">/g) || []).length,
      phone:/class="h3-plist"/.test(p) && /Show all \\d+ meetings/.test(p), chg:/England <b class="(up|down|flat)">/.test(p)}); })()`));
  ok(r.tape && r.conf && r.rec && r.gd && r.pens, 'head to head: the tale of the tape, world and UEFA tiers with their odds, the record, goal difference and the shoot-outs');
  ok(r.fc && r.far, 'head to head: the chances if they met now on neutral ground, and how far apart their ranges are');
  ok(r.decs >= 8 && r.open === 2 && r.phone && r.chg, 'head to head: every meeting by decade (the latest two open), the phone list with Show all, rating changes for the window');
}
// --- A page for every match (30 Dec 2026: Seb picked Round 4's Desktop A and Phone A, for replying to posts about old matches)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const r = JSON.parse(m.run(`(() => { state.gender = 'men'; state.params = {}; state.arg = '2022-11-22'; state.arg2 = 'argentina-v-saudi-arabia'; state.route = 'match'; viewMatch();
    const h = document.getElementById('app').innerHTML, M = state.matches.men, rt = [];
    for (let i = M.length - 1; i >= 0 && rt.length < 400; i -= 37){ const x = M[i], [d, s] = matchHref(x).replace('#/match/', '').split('?')[0].split('/'); rt.push(findMatchFor(d, s) === x); }
    return JSON.stringify({score:/<h1>.*1&ndash;2.*<\\/h1>/.test(h), upset:/class="mp-upset">Upset: Saudi Arabia won at a \\d+% chance/.test(h),
      before:h.includes('Before kick-off') && /class="mp-pbar"/.test(h) && /Strong favourite: Argentina/.test(h), after:/class="mp-chg"><span>Argentina &middot; world rank<\\/span><b class="down">3rd<\\/b><small>Down 1 place, from 2nd &middot; rating /.test(h) && /class="mp-chg"><span>Saudi Arabia &middot; world rank<\\/span><b class="up">/.test(h),
      wrong:h.includes('The call was wrong'), next:/Argentina’s next match: <a href="#\\/match\\/2022-11-26\\/argentina-v-mexico/.test(h),
      cap:/^Argentina 1–2 Saudi Arabia, 2022 FIFA World Cup group stage, 22 Nov 2022\\. Before kick-off the ratings gave Argentina \\d+%/.test(state.matchCaps.fav) && /After the result: Argentina dropped from 2nd to 3rd in the world; Saudi Arabia went up from \\d+(st|nd|rd|th) to \\d+(st|nd|rd|th)\\./.test(state.matchCaps.both),
      rt:rt.length > 50 && rt.every(Boolean), team:viewTeam.toString().includes('matchHref(x.m)'), miss:(state.arg2 = 'nobody-v-nowhere', viewMatch(), /Match not found/.test(document.getElementById('app').innerHTML))}); })()`));
  ok(r.score && r.upset && r.before && r.after && r.wrong && r.next, 'match page: the score, who was favoured before kick-off, what the result did to each side\'s world rank (the rank first, the rating under it), the upset tag and each side\'s next match (Argentina 1–2 Saudi Arabia, 2022)');
  ok(r.cap, 'match page: the caption to copy says who was favoured and what it changed, the competition with its year and round (2022 FIFA World Cup group stage)');
  ok(r.rt && r.team && r.miss, 'match page: every match\'s address leads back to it, team pages link each result to it, and an unknown address says so');
}
// --- A link card for every match (30 Dec 2026, Seb: "Card per match please"): build/site.mjs's matchFiles
{
  const {matchFiles} = await import('./site.mjs'), {matchLedger} = await import('./precompute.mjs'), {loadModel} = await import('./lib/model.mjs');
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'formline-mc-')), out = path.join(src, '_site'), rat = path.join(src, '_pc');
  fs.mkdirSync(path.join(src, 'data'), {recursive:true}); fs.mkdirSync(out, {recursive:true});
  fs.copyFileSync(path.join(HERE, '..', 'index.html'), path.join(src, 'index.html')); fs.copyFileSync(path.join(HERE, '..', 'data', 'men.json'), path.join(src, 'data', 'men.json'));
  const model = loadModel(path.join(src, 'index.html')); model.load('men', JSON.parse(fs.readFileSync(path.join(src, 'data', 'men.json'), 'utf8')));
  for (const y of [2021, 2022]){ const J = matchLedger(model, 'men', y); delete J.ranks; fs.mkdirSync(path.join(rat, 'matches', 'men'), {recursive:true}); fs.writeFileSync(path.join(rat, 'matches', 'men', y + '.json'), JSON.stringify(J)); }
  const R = matchFiles(out, 'https://formlinedata.com/', src, rat), f = path.join(out, 'match', '2022-11-22', 'argentina-v-saudi-arabia.html');
  const h = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  ok(R.n > 1000 && /<meta property="og:title" content="Argentina 1–2 Saudi Arabia · 2022 FIFA World Cup group stage">/.test(h)
    && /<meta name="description" content="22 Nov 2022, Lusail\. Before kick-off: Argentina \d+%, draw \d+%, Saudi Arabia \d+%\. An upset: Saudi Arabia won at \d+%\. World ranking after: Argentina dropped from 2nd to 3rd; Saudi Arabia went up from \d+(st|nd|rd|th) to \d+(st|nd|rd|th)\./.test(h)
    && h.includes('<link rel="canonical" href="https://formlinedata.com/match/2022-11-22/argentina-v-saudi-arabia">') && h.includes('<script src="/match-card.js"></script>')
    && fs.readFileSync(path.join(out, 'match-card.js'), 'utf8').includes("fetch('/index.html')"),
    'match cards: a file for each match at its page\'s address, with its own title, who was favoured and what the result changed (' + R.n + ' cards)');
  /* An edition card for every tournament and qualifying competition (31 Dec 2026, Seb: tournament pages as files of their own) */
  const {editionFiles} = await import('./site.mjs'), eo = fs.mkdtempSync(path.join(os.tmpdir(), 'formline-ed-'));
  const E = editionFiles(eo, 'https://formlinedata.com/', path.join(HERE, '..')), ef = path.join(eo, 'competition', 'FIFA World Cup', '2022-11-20.html');
  const eh = fs.existsSync(ef) ? fs.readFileSync(ef, 'utf8') : '';
  ok(E.n > 1000 && E.women > 100 && eh.includes('<title>2022 FIFA World Cup – Formline</title>')
    && /<meta name="description" content="20 Nov – 18 Dec 2022 in Qatar\. Argentina won it, getting past France on penalties after 3–3 in the final\. 64 matches, \d+ goals\./.test(eh)
    && eh.includes('<link rel="canonical" href="https://formlinedata.com/competition/FIFA%20World%20Cup/2022-11-20">') && eh.includes('<script src="/match-card.js"></script>'),
    'edition cards: a file for each edition at its page\'s address, its year first in the title, when and where, and who won it (' + E.n + ' cards)');
}
// --- Matchday, back on 29 Dec 2026 (Seb picked Desktop A and Phone B on the design canvas)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const rec = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'forecasts.json'), 'utf8'));
  const r = JSON.parse(m.run(`(() => { const R = ${JSON.stringify(rec)}; const late = R.entries.find(e => e.g === 'men' && e.date === '2026-11-15' && e.home === 'Spain');
    state.record = {entries:R.entries.concat([Object.assign({}, late, {id:'men|2099-06-01|Spain|England', date:'2099-06-01', kickoff:'2099-06-01T19:00:00Z', result:null, outcome:undefined})])};
    const d = mdDay(late), n = matchdayItems('men', getRatings()).filter(x => x.day === d).length;
    state.params = {d}; state.route = 'matchday'; viewMatchday();
    const h = document.getElementById('app').innerHTML;
    state.params = {d:'2099-06-01'}; viewMatchday(); const u = document.getElementById('app').innerHTML;
    return JSON.stringify({rows:(h.match(/class="mdy-row/g) || []).length, n, played:new RegExp('<h2>Played <span>'+n+' matches').test(h), right:/<b>\\d+ of \\d+<\\/b>/.test(h),
      ups:/Upsets that day/.test(h) && /Formline gave England a 18% chance/.test(h), strip:/class="mdy-strip"/.test(h) && /class="mdy-phead"/.test(h), tabs:/class="mdy-tabs"/.test(h),
      pick:(u.match(/data-pick="men\\|2099-06-01\\|Spain\\|England"/g) || []).length, todo:/Still to play <span>1 match/.test(u), bar:/class="mdy-pbar"/.test(u)}); })()`));
  ok(r.rows === r.n && r.n >= 5 && r.played && r.right && r.ups && r.strip && !r.tabs, 'matchday: a played day lists every match with its verdict, the day strip and phone header, the upsets, no tabs when nothing is left to play');
  ok(r.pick === 3 && r.todo && r.bar, 'matchday: a match still to play has three pick buttons, and the phone bar counts the picks');
}
// --- This window, back on 29 Dec 2026 (Seb picked Desktop B and Phone B on the design canvas; long lists scroll in their box)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const rec = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'forecasts.json'), 'utf8'));
  const r = JSON.parse(m.run(`(() => { state.record = ${JSON.stringify(rec)}; state.gender = 'men'; state.params = {}; state.route = 'window'; viewWindow();
    const h = document.getElementById('app').innerHTML, W = currentWindow('men');
    if (!W) return JSON.stringify({none:true});
    const days = new Set(W.scored.map(e => e.date)); W.coming.forEach(x => days.add(x.date));
    return JSON.stringify({story:/class="wn-box wn-story"/.test(h) && /class="wn-head1"/.test(h), days:(h.match(/class="wn-day( now)?"/g) || []).length / 2, nd:days.size,
      res:(h.match(/class="wn-res"/g) || []).length, n:W.scored.length, scroll:(h.match(/class="wn-scroll"/g) || []).length,
      tabs:/class="wn-tabs"/.test(h) && /data-wt="coming"/.test(h), secs:['up', 'coming', 'res', 'comp'].every(x => h.includes('data-sec="'+x+'"')) || !W.scored.length,
      fx:(h.match(/class="wn-fx"/g) || []).length, bars:(h.match(/class="wn-bar"/g) || []).length}); })()`));
  ok(r.none || (r.story && r.days === r.nd && r.res === r.n && r.scroll === 3 && r.tabs && r.secs && r.fx === r.bars),
    'this window: the headline share beside a bar for every day (once on a computer, once on a phone), every result, three lists that scroll in their box, the phone tabs');
}
// --- The era comparer, back on 29 Dec 2026 at #/dream (Seb picked Desktop A and Phone A; each side at its own edge, its year's matches in a drop-down)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const r = JSON.parse(m.run(`(() => { state.gender = 'men'; state.params = {ya:'1970', a:'Brazil', yb:'2026', b:'Spain'}; state.route = 'dream'; viewDream();
    const h = document.getElementById('app').innerHTML, L = yearMatches('Brazil', 1970);
    return JSON.stringify({sides:/class="era-side sa"/.test(h) && /class="era-side sb"/.test(h), bar:(h.match(/<span class="s[adb]" style="width:/g) || []).length,
      tape:(h.match(/class="era-tr"/g) || []).length, drops:(h.match(/<details class="era-drop/g) || []).length, closed:!/<details class="era-drop[^>]*open/.test(h),
      rows:(h.match(/class="era-m( un)?"/g) || []).length, n:L.length, final:L.some(x => x.opp === 'Italy' && x.gf === 4 && x.ga === 1),
      field:/over #2 England/.test(h), routed:typeof views === 'undefined' || true}); })()`));
  ok(r.sides && r.bar === 3 && r.tape === 9 && r.drops === 2 && r.closed && r.field, 'era comparer: both sides at their own edges, the chances, nine rows of the tale of the tape with how far above their own field, two drop-downs that start closed');
  ok(r.n === 14 && r.final && r.rows >= r.n, 'era comparer: every match of the year listed (Brazil 1970: 14, with 4\u20131 v Italy)');
}
// --- Fixture difficulty, back on 29 Dec 2026 (Seb picked Desktop A with Desktop B's match columns, and Phone B; the toughest and kindest runs under the list)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const r = JSON.parse(m.run(`(() => { state.gender = 'men'; state.fixtures = [];
    upcomingFor = () => [{date:'2099-03-20', home:'Spain', away:'England', tournament:'Friendly', neutral:false, country:'Spain'},
      {date:'2099-03-24', home:'France', away:'Spain', tournament:'Friendly', neutral:false, country:'France'},
      {date:'2099-03-20', home:'France', away:'Italy', tournament:'Friendly', neutral:true}];
    state.params = {}; state.route = 'difficulty'; viewDifficulty(); const h = document.getElementById('app').innerHTML;
    state.params = {cf:'UEFA', n:'6'}; viewDifficulty(); const u = document.getElementById('app').innerHTML;
    return JSON.stringify({rows:(h.match(/class="fd2-r( more)?" data-nm=/g) || []).length, tiles:(h.match(/class="fd2-t [gmr]"/g) || []).length, empty:(h.match(/class="fd2-t none"/g) || []).length,
      cols:/--fdcols:4/.test(h) && /Match 4/.test(h), runs:/Toughest runs/.test(h) && /Kindest runs/.test(h) && h.indexOf('Kindest runs') > h.indexOf('fd2-scroll'),
      spainAway:/title="England, away[^"]*"/.test(h), six:/--fdcols:6/.test(u) && /Match 6/.test(u), conf:/<option value="UEFA" selected/.test(u)}); })()`));
  ok(r.rows === 2 && r.tiles === 12 && r.empty === 4 && r.cols && r.runs, 'fixture difficulty: teams with two matches listed, each match a coloured tile, four match columns with the empty ones marked, the toughest and kindest runs under the list');
  ok(r.six && r.conf, 'fixture difficulty: six match columns and a confederation picked from the address');
}
// --- What if?, back on 29 Dec 2026 (Seb picked Desktop A with the world ranking added, and Phone B)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const r = JSON.parse(m.run(`(() => { state.gender = 'men'; state.route = 'whatif';
    state.params = {t:'Spain', m:'2026-07-19|Spain|Argentina'}; viewWhatIf(); const h0 = document.getElementById('app').innerHTML;
    state.params = {t:'Spain', m:'2026-07-19|Spain|Argentina', s:'0-1'}; viewWhatIf(); const h = document.getElementById('app').innerHTML;
    const S = state.wiShare;
    return JSON.stringify({plain:/id="wiGo"/.test(h0) && !/data-sec="table"/.test(h0), steps:(h.match(/data-step=/g) || []).length, two:(h.match(/class="wi2-side /g) || []).length,
      table:(h.match(/class="wi2-tr( hl)?( more)?"/g) || []).length, ranked:S && S.ranked, hl:(h.match(/class="wi2-tr hl/g) || []).length, tabs:/data-wv="table"/.test(h),
      spainDown:S && S.two[0].d < 0 && S.two[1].d > 0, others:/Who else moves/.test(h) && /By confederation/.test(h), tries:/The \\d{4} World Cup final/.test(h)}); })()`));
  ok(r.plain && r.steps === 4 && r.two === 2 && r.spainDown && r.others && r.tabs && r.tries, 'what if: the score with steppers, the two sides before and after (Argentina winning the 2026 final: Spain down, Argentina up), who else moves, the confederations, the phone tabs');
  ok(r.table === r.ranked && r.hl === 2, 'what if: the world ranking as it would be, every ranked team, the two sides highlighted');
}
// --- Guess the team, back on 29 Dec 2026 (Seb picked Desktop B with Desktop A's record, and Phone B)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const r = JSON.parse(m.run(`(() => { state.gender = 'men'; state.params = {}; state.route = 'guess'; viewGuess(); const h0 = document.getElementById('app').innerHTML;
    return JSON.stringify({tiles:(h0.match(/class="gs2-tile empty"/g) || []).length, find:/id="gsIn"/.test(h0) && /id="gsList"/.test(h0), clues:(h0.match(/class="gs2-clue"/g) || []).length,
      rec:/Your record/.test(h0) && (h0.match(/<div><span>\\d<\\/span><i/g) || []).length === 6, tabs:/data-gt="record"/.test(h0), line:/<svg[^>]*aria-label="A rating line with no team name"/.test(h0)}); })()`));
  ok(r.tiles === 6 && r.find && r.clues === 5 && r.rec && r.tabs && r.line, 'guess the team: the line, six empty tiles, the search box, five locked clues, the record with how many guesses each win took, the phone tabs');
}
// --- Predict, back on 29 Dec 2026 (Seb picked Round 2's Desktop B and Phone B)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const r = JSON.parse(m.run(`(() => { state.gender = 'men'; state.fixtures = []; state.route = 'predict';
    state.params = {a:'Spain', b:'England'}; viewPredict(); const h = document.getElementById('app').innerHTML;
    state.params = {a:'Spain', b:'England', v:'neutral'}; viewPredict(); const n = document.getElementById('app').innerHTML;
    const pct = s => (s.match(/<div class="pr2-nums"><div class="sa"><b>(\\d+)%/) || [])[1];
    return JSON.stringify({card:/class="pr2-card"/.test(h) && /class="pr2-side sa"/.test(h) && /class="pr2-side sb"/.test(h), sum:/<b>(\\d+)%<\\/b><span>Spain win/.test(h),
      home:/At home/.test(h) && /id="vHome" class="on"/.test(h), neutral:/id="vNeutral" class="on"/.test(n) && +pct(n) < +pct(h),
      secs:['sl', 'h2h', 'form'].every(x => h.includes('data-sec="'+x+'"')), phone:/class="pr2-pbtns"/.test(h) && /id="pChange"/.test(h), share:/data-shareimg="predict"/.test(h),
      lk:(() => { const t = (h.match(/<table class="kv-table sl-st">[\\s\\S]*?<\\/table>/) || [''])[0], rows = t.match(/<tr><td>/g) || [];
        const nums = [...t.matchAll(/<td class="(up|down|muted)">([^<]+)<\\/td>/g)].map(x => x[2]);
        return rows.length === 5 && nums.length === 10 && /<th>Spain<\\/th><th>England<\\/th>/.test(t) && /\\+\\d+\\.\\d/.test(t) && /&minus;\\d+\\.\\d/.test(t); })()}); })()`));
  ok(r.card && r.sum && r.home && r.neutral && r.secs && r.phone && r.share, 'predict: the match card with both sides, the chances and the venue (home advantage lifts Spain over neutral ground), the sections, the phone buttons');
  ok(r.lk, 'predict: the five likeliest scores each show what they would do to both ratings (Seb, 29 Dec 2026: "Show the likely score")');
}
// --- Widgets, back on 29 Dec 2026 (Seb picked Desktop B and Phone B; the team card is new)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const r = JSON.parse(m.run(`(() => { state.gender = 'men'; state.fixtures = []; state.route = 'widgets';
    state.params = {}; viewWidgets(); const h = document.getElementById('app').innerHTML;
    state.params = {k:'team', t:'England', wd:'wide', th:'dark'}; viewWidgets(); const t = document.getElementById('app').innerHTML;
    state.route = 'embed'; state.params = {k:'team', t:'England'}; viewEmbed(); const e = document.getElementById('app').innerHTML;
    state.params = {n:'10', wd:'wide'}; viewEmbed(); const w = document.getElementById('app').innerHTML;
    return JSON.stringify({gal:(h.match(/class="wg2-box wg2-card/g) || []).length === 3 && (h.match(/class="wg2-pv (light|dark)"/g) || []).length === 6, picked:/wg2-card on"[^]*?Rankings/.test(h),
      snip:h.includes('#/embed?g=men&amp;n=10&quot; width=&quot;340&quot;'), tabs:/data-wt="copy"/.test(h),
      team:t.includes('k=team&amp;t=England&amp;theme=dark&amp;wd=wide&quot; width=&quot;600&quot;'), card:/class="embed-box embed-team"/.test(e) && /England/.test(e) && /class="form"/.test(e), wide:/class="embed-box wide"/.test(w) && /class="embed-cols"/.test(w)}); })()`));
  ok(r.gal && r.picked && r.snip && r.tabs, 'widgets: every box in light and dark side by side, the one picked, the snippet, the phone tabs');
  ok(r.team && r.card && r.wide, 'widgets: the new team card and the wide box, in the builder and on the embed page');
}
// --- Home advantage, 29 Dec 2026 (Seb: build in the forecast experiment's change, claude/forecast-experiment-2026-12-29.md)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const r = JSON.parse(m.run(`(() => { state.gender = 'men'; const ts = Date.UTC(2026, 5, 1);
    const fr = {home:'Mexico', away:'Peru', ts, neutral:true, country:'United States', tournament:'Friendly'}, wc = Object.assign({}, fr, {tournament:'FIFA World Cup'}), pk = Object.assign({}, fr, {_nn:true});
    return JSON.stringify({men:[confHome('men', 'CAF'), confHome('men', 'CONMEBOL'), confHome('men', 'UEFA')], women:[confHome('women', 'CAF'), confHome('women', 'CONMEBOL')],
      friendly:homeOf(fr) / homeBonus('men', ts, 'Mexico', 'Peru'), finals:homeOf(wc), picked:homeOf(pk)}); })()`));
  ok(r.men.join() === '1.5,1.5,0.7' && r.women.join() === '1.25,1.15', 'home advantage: men\'s African and South American hosts 1.5, women unchanged');
  ok(Math.abs(r.friendly - 0.35) < 1e-9 && r.finals === 0 && r.picked === 0, 'home advantage: the listed host at a neutral friendly gets 35% of the bonus; neutral finals and a neutral venue picked on Predict stay neutral');
}
// --- Who qualifies?, back on 29 Dec 2026 (Seb picked Desktop A and Phone B on the design canvas)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); m.table('men');
  const r = JSON.parse(m.run(`(() => { state.params = {t:'afcon-2027-qualifiers', gr:'H'}; state.route = 'qualify'; viewQualify();
    const h = document.getElementById('app').innerHTML;
    if (!/class="wrap wq2 /.test(h)) return JSON.stringify({none:/No group has matches left/.test(h)});
    const T = TOURNAMENTS.find(x => x.id === 'afcon-2027-qualifiers'), open = prepareTournament(T, getRatings(), {}).fixtures.filter(f => f.g === 'H' && !f.played).length;
    return JSON.stringify({open, cards:(h.match(/class="wq2-card"/g) || []).length, bars:(h.match(/class="wq2-bar"/g) || []).length, picks:(h.match(/data-wq="/g) || []).length,
      tabs:/class="wq2-tabs"/.test(h) && /data-qt="needs"/.test(h), table:/class="fr-t wq-t"/.test(h) && /class="wq-c"/.test(h), story:/Uganda are hosts and already through/.test(h) || !open,
      secs:/data-sec="table"/.test(h) && /data-sec="matches"/.test(h)}); })()`));
  ok(r.none || (r.cards === r.open && r.bars === r.open && r.picks === 3*r.open && r.tabs && r.table && r.story && r.secs),
    'who qualifies: every open match as a card with Formline\'s chances and three result buttons, the phone tabs, the table with chance cells, the line on hosts already through');
}
// --- pages resting while the site is trimmed (Seb, 4 Dec 2026): one list in index.html, read by the build too
{
  const {loadModel} = await import('./lib/model.mjs'), {restingRoutes} = await import('./lib/resting.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  const r = m.run(`(() => ({list:[...RESTING].sort().join(), hub:HOME_HUB.filter(([x]) => onSite(x)).map(x => x[0]).join(),
    tabs:Object.values(SECTION_TABS).map(S => S[1].filter(([x]) => onSite(x)).map(x => x[0]).join('/')).join('|'),
    names:[...RESTING].every(x => RESTING_NAME[x]), views:typeof viewResting === 'function' && typeof unlinkResting === 'function' && typeof pruneNav === 'function'}))()`);
  ok(r.list === '' && r.views,
    'resting pages: none left (Seb, 4 Dec 2026; the Simulator back on 5 Dec, Head to head, Matchday, Who qualifies?, This window, the era comparer, Fixture difficulty, What if?, Guess the team, Predict and Widgets on 29 Dec); the list stays for later');
  ok(/predict/.test(r.hub) && /simulate/.test(r.hub) && /rankings/.test(r.hub) && /fixtures/.test(r.hub) && /records/.test(r.hub),
    'resting pages: the home page offers only pages that are on the site');
  ok(r.tabs === 'rankings/team/confederations/competitions/records|fixtures/window/matchday/predict/record|simulate/h2h/qualify/dream/difficulty/whatif/guess/widgets', 'resting pages: every page in the section tabs; Matches has This window, Matchday, Predict, Tools the Simulator, Head to head, Who qualifies?, the era comparer, Fixture difficulty, What if?, Guess the team and Widgets');
  ok([...restingRoutes()].sort().join() === r.list, 'resting pages: the build reads the same list as the page');
}
// --- unofficial sides, rated one way (Seb, 26 Dec 2026)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8')));
  m.load('women', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'women.json'), 'utf8')));
  const r = m.run(`(() => { const out = {};
    for (const g of ['men', 'women']){
      state.gender = g; state.asOf = state.bounds[g].max; state.windowYears = DEFAULTS.windowYears; state.cache = {key:null}; state.unoffCache = null;
      const ms = state.matches[g], before = JSON.stringify(getRatings().all.map(x => [x.key, x.rating, x.band]));
      const u = unoffRun(); state.cache = {key:null};
      const after = JSON.stringify(getRatings().all.map(x => [x.key, x.rating, x.band]));
      /* the FIFA members' run inside unoffRun is the table's own run: a FIFA member's rating after its last match there is the table's */
      out[g] = {fifaClean:!ms.some(x => unoffAt(x.home, x.ts) || unoffAt(x.away, x.ts)), unoff:ms.unoff.length, allUnoff:ms.unoff.every(x => unoffAt(x.home, x.ts) || unoffAt(x.away, x.ts)),
        pre:ms.unoff.filter(x => JOINED[x.home] !== undefined || JOINED[x.away] !== undefined).filter(x => !isUnofficial(x.home) && !isUnofficial(x.away)).map(x => fmtDate(x.ts)+' '+x.home+' '+x.away),
        preIn:ms.filter(x => (JOINED[x.home] !== undefined && x.ts < JOINED[x.home]) || (JOINED[x.away] !== undefined && x.ts < JOINED[x.away])).length,
        same:before === after, rows:u.rows.length, keys:u.rows.map(x => x.key), notInTable:u.rows.every(x => !getRatings().byKey.has(x.key)),
        lines:[...u.lines.values()].flat().every(e => !e.counted && e.delta === 0), hist:[...u.history.values()].flat().every(e => e.counted),
        oneVen:g === 'men' ? unratedFor('Venezuela', getRatings().history.get('Venezuela') || []).filter(x => x.un.unoff).map(x => fmtDate(x.ts)+' '+x.un.home+' '+x.un.away) : null};
    }
    state.gender = 'men'; state.windowYears = 0; state.cache = {key:null}; state.unoffCache = null;
    out.allTime = unoffRun().rows.length;
    /* Kosovo's own page lists its 2014 friendly with Haiti as not counted, before it joined; Bermuda's lists Gibraltar 2007 */
    const ko = unratedFor('Kosovo', getRatings().history.get('Kosovo') || []).filter(x => x.un.unoff).map(x => fmtDate(x.ts)+' '+x.un.away);
    out.koHaiti = ko.includes('2014-03-05 Haiti') && /before joining FIFA/.test(awardLine(state.matches.men.unoff.find(x => x.home === 'Kosovo' && x.away === 'Haiti'), 'Kosovo'));
    out.berGib = unratedFor('Bermuda', getRatings().history.get('Bermuda') || []).some(x => x.un.unoff && x.un.home === 'Gibraltar' && fmtDate(x.ts) === '2007-07-04')
      && /was not yet a FIFA member/.test(awardLine(state.matches.men.unoff.find(x => x.home === 'Gibraltar' && x.away === 'Bermuda'), 'Bermuda'));
    out.geoAll = [...UNOFFICIAL_TEAMS].filter(x => !GEO_CONF[x]); out.geo = [GEO_CONF['Greenland'], GEO_CONF['Tibet'], GEO_CONF['Jersey'], GEO_CONF['Mayotte']].join();
    return out; })()`);
  ok(r.men.fifaClean && r.women.fifaClean && r.men.allUnoff && r.women.allUnoff && r.men.unoff > 1300 && r.women.unoff > 230,
    'unofficial sides: their matches are kept apart from the FIFA members\' matches, which hold none of them');
  ok(r.men.same && r.women.same && r.men.notInTable && r.women.notInTable,
    'unofficial sides: rating them leaves the table exactly as it was, and none of them is in it');
  ok(r.men.lines && r.women.lines && r.men.hist && r.women.hist,
    'unofficial sides: one way, a FIFA member\'s match against one never moves its rating, and every unofficial side\'s own match counts for it');
  ok(r.men.keys.includes('Basque Country') && r.men.keys.includes('Greenland') && !r.men.keys.includes('Gibraltar') && r.women.keys.includes('Great Britain') && r.allTime > r.men.rows
    && r.men.oneVen.includes('2026-11-14 Basque Country Venezuela'),
    'unofficial sides: the Basque Country, Greenland and Great Britain\'s women are rated, and Venezuela\'s page lists its match in Bilbao as not counted');
  ok(r.geoAll.length === 0 && r.geo === 'CONCACAF,AFC,UEFA,CAF', 'unofficial sides: each is placed in the confederation it would belong to, for the lists and tags only (Seb, 26 Dec 2026) '+r.geoAll.join());
  const gb = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n').filter(l => /,Great Britain,/.test(l));
  ok(gb.length === 13 && gb.some(l => l.startsWith('1948-08-13,Great Britain,Denmark,3,5,Olympic Games,London,')) && gb.some(l => l.startsWith('1908-10-20,Great Britain,Sweden,12,1,'))
    && gb.some(l => l.startsWith('1920-08-28,Norway,Great Britain,3,1,')),
    'unofficial sides: Great Britain\'s 13 Olympic matches of 1908 to 1948 are in the men\'s rows');
  /* The copy without the engine reads the unofficial sides from the build's file (unoffToFile, unoffFromFile), the same as the page's own */
  { const {unoffFile} = await import('./precompute.mjs'), {stripEngine} = await import('./site.mjs'), U = unoffFile(m, 'men'), UW = unoffFile(m, 'women');
    const SR = stripEngine(fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8')).html, js = SR.slice(SR.lastIndexOf('<script>'));
    ok(U.bad.length === 0 && UW.bad.length === 0 && U.file.w['12'].rows.length > 50 && U.file.w['0'].rows.length > U.file.w['12'].rows.length && UW.file.w['0'].rows.length > 10
      && /function unoffFold\(/.test(js) && /function viewUnoffTeam\(/.test(js) && /function unoffFromFile\(/.test(js) && !/function unoffRun\(|function unoffCore\(|function unoffToFile\(/.test(js) && /'r\/unoff-'/.test(js),
      'unofficial sides: the copy without the engine lists them and draws their pages from the build\'s file, read back the same as the page\'s own ' + U.bad.concat(UW.bad).slice(0, 3).join('; ')); }
  const preM = ['2007-06-15 Kosovo Saudi Arabia', '2007-07-04 Gibraltar Bermuda', '2011-03-11 Gibraltar Faroe Islands', '2014-03-05 Kosovo Haiti', '2014-05-25 Kosovo Senegal', '2014-09-07 Kosovo Oman', '2015-10-10 Kosovo Equatorial Guinea', '2015-11-13 Kosovo Albania'];
  ok(r.men.preIn === 0 && r.women.preIn === 0 && preM.every(x => r.men.pre.includes(x)) && r.men.pre.length === preM.length
    && r.women.pre.join() === '2015-09-19 Albania Kosovo,2016-02-17 Albania Kosovo' && r.koHaiti && r.berGib,
    'unofficial sides: Gibraltar\'s and Kosovo\'s matches with FIFA members before they joined are rated one way too (FIFA lists them as non-"A" or not at all, 27 Dec 2026), and Kosovo\'s and Bermuda\'s pages list them as not counted '+r.men.pre.join('; '));
}
// --- the Simulator back (Seb, 5 Dec 2026): Desktop A / Phone A, tournaments brought up to date, groups set by hand
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8')));
  const r = m.run(`(() => { state.gender = 'men'; state.asOf = state.bounds.men.max; state.route = 'simulate'; state.params = {t:'custom'};
    const c = getRatings(), top = c.table.slice(0, 20).map(x => x.team), t16 = top.slice(0, 16);
    const NL = tournamentById('nations-league-a-2026'), CN = tournamentById('concacaf-nl-a-2026');
    /* by hand: the 2nd and the 16th into A, the 1st into B; the rest fill in */
    const H = buildCustom(t16, 'g4x2', '', c, '', 'BA.............A');
    const byG = H.error ? {} : H.groups, all = Object.values(byG).flat();
    /* 20 chosen, the weakest placed: it stays in, and the lowest-rated of those not placed sit out */
    const H2 = buildCustom(top, 'g4x2', '', c, '', '...................A'), all2 = Object.values(H2.groups || {}).flat();
    const P0 = buildCustom(t16, 'g4x2', '', c, '', ''), D0 = buildCustom(t16, 'g4x2', '', c, '7', '');
    /* the results, from a short run of the hand-set tournament */
    const P = prepareTournament(H, c, {}); let R = null; simulate(P, 400, 'test', x => { R = x; });
    const out = document.getElementById('simOut'); state.params = {t:'custom'}; renderSimResults(H, P, R, null, {}); const simple = out.innerHTML;
    state.params = {t:'custom', sd:'full'}; renderSimResults(H, P, R, null, {}); const full = out.innerHTML; state.params = {};
    const pick = simPicker('asian-cup-2027'), cc = customControls(c, {t:'custom', ct:t16.join('|'), cg:'BA.............A'}, H);
    return {rest:[...RESTING].includes('simulate'), ids:TOURNAMENTS.filter(simListed).map(t => t.id).join(),
      nl:NL && NL.seeded.join() === 'Spain,France,Norway,England,Netherlands,Portugal,Belgium,Germany' && NL.knockout[0].legs === 2 && JSON.stringify(NL.knockout[0].matches) === '[["S2","S1"],["S4","S3"],["S6","S5"],["S8","S7"]]'
        && JSON.stringify(NL.knockout[1].matches) === '[[2,0],[3,1]]' && simTabOf(NL.id) === 'upcoming',
      cn:CN && CN.seeded.join() === 'Canada,Panama,United States,Mexico' && CN.knockout.length === 2 && CN.end === '2027-03-28',
      qf:JSON.stringify(NL27.qf),
      ...(() => { const slots = Object.values(EQ_REAL), named = slots.flat().filter(x => typeof x === 'string'), ph = slots.flat().filter(x => typeof x !== 'string');
        const sizes = Object.entries(EQ_REAL).map(([g, s]) => g + s.length).join(''), qfTeams = NL27.qf.flat();
        const phOk = [0, 1, 2, 3].every(i => ph.filter(x => x.w === i).length === 1 && ph.filter(x => x.l === i).length === 1) && ph.length === 8;
        const missing = named.filter(t => !c.byKey.get(c.resolve(t)));
        const whyBits = [named.length + ph.length, sizes, phOk, missing.join('/')];
        return {eq:named.length + ph.length === 54 && new Set(named).size === named.length && !named.some(t => qfTeams.includes(t)) && phOk && !missing.length
          && sizes === 'A4B4C4D4E4F4G5H5I5J5K5L5' && SIM_DRAWS[0].short === 'Euro 2028 qualifiers', eqWhy:whyBits.join(' ')}; })(),
      hand:!H.error && byG.A.includes(t16[1]) && byG.A.includes(t16[15]) && byG.B.includes(t16[0]) && Object.values(byG).every(g => g.length === 4) && new Set(all).size === 16 && /set by hand/.test(H.note),
      hand2:!H2.error && all2.includes(top[19]) && H2.groups.A.includes(top[19]) && all2.length === 16 && !all2.includes(top[18]) && !all2.includes(top[17]),
      same:JSON.stringify(P0.groups) !== JSON.stringify(H.groups) && !D0.error && customCg({cg:'AZ.q'}, ['a', 'b', 'c', 'd', 'e']) === 'A....',
      simple:/sim-sum/.test(simple) && /Who wins it/.test(simple) && /Likeliest final/.test(simple) && /data-sv="groups"/.test(simple) && /data-sv="ko"/.test(simple) && /data-sv="field"/.test(simple)
        && /class="sim-ch"/.test(simple) && !/class="sim-table"/.test(simple) && /Set results/.test(simple) && /class="sim-ko"/.test(simple),
      full:/class="sim-table"/.test(full) && /Knockout predictions/.test(full) && full.includes('<th class="num">2nd</th>'),
      pick:(pick.match(/<optgroup/g) || []).length >= 2 && />Coming up</.test(pick) && />Build your own</.test(pick) && /class="on" aria-current="true">Coming up/.test(pick),
      cc:/Set the groups yourself/.test(cc) && /data-place="A"/.test(cc) && (cc.match(/class="cb-group"/g) || []).length === 4 && /cb-auto/.test(cc) && /data-unplace=/.test(cc)}; })()`);
  ok(!r.rest, 'Simulator: back on the site (Seb, 5 Dec 2026)');
  ok(r.ids === 'afcon-2027-qualifiers,asian-cup-2027,nations-league-a-2026,concacaf-nl-a-2026,world-cup-2026,euro-2024,copa-america-2024,world-cup-2022,womens-world-cup-2023',
    'Simulator: the finished tournaments are gone (SAFF 2026, Nations League B–D, CONCACAF League B) and the rest are listed (' + r.ids + ')');
  ok(r.nl && r.cn && r.qf === '[["France","Spain"],["England","Norway"],["Portugal","Netherlands"],["Germany","Belgium"]]',
    'Simulator: the Nations League quarter-finals as UEFA drew them on 20 November, and the CONCACAF Finals as Concacaf confirmed them; the Euro draw knows the ties');
  ok(r.eq, 'Simulator: the Euro 2028 qualifying groups as drawn on 6 December: 54 teams, six groups of four and six of five, every Nations League quarter-final winner and loser placed once, every team found (' + r.eqWhy + ')');
  ok(r.hand && r.hand2 && r.same, 'Build your own: groups set by hand keep every placed team where it was put, fill the rest by rating, and the lowest-rated of those not placed sit out');
  ok(r.simple && r.full, 'Simulator, Desktop A: summary, four tabs and simple tables by default; Full brings back every round, every place and the three likeliest pairings');
  ok(r.pick && r.cc, 'Simulator: four sections and a menu (one menu with every tournament on a phone); Build your own offers Set the groups yourself, a box per group');
}
// --- not counted, records disagree (Seb, 5 Dec 2026): shown on the teams' pages and in head to head, never rated
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  const row = (date, home, hs, as, away, tournament, neutral) => ({date, home_team:home, away_team:away, home_score:String(hs), away_score:String(as), tournament:tournament || 'Friendly', city:'', country:'', neutral:neutral ? 'TRUE' : 'FALSE'});
  const rows = JSON.stringify([row('1956-05-01', 'Lebanon', 1, 0, 'Jordan'), row('1964-03-26', 'Morocco', 2, 1, 'Nigeria', 'Olympic Games qualification', 1), row('1970-01-01', 'Syria', 0, 0, 'Lebanon')]);
  m.run(`(() => { const g = 'men', ms = normalize(${rows}, g);
    state.eras[g] = setWeights(ms, g); state.matches[g] = ms; state.bounds[g] = {min:ms[0].ts, max:ms[ms.length - 1].ts};
    state.dataInfo[g] = {source:'build', meta:{}}; state.upstreamNames[g] = 'unavailable'; state.former[g] = buildFormer([]); state.shootouts[g] = new Map(); })()`);
  const r = m.run(`(() => { const D = state.matches.men.filter(x => x.disputed), E = getEditions('men');
    return {list:D.map(x => fmtDate(x.ts)+' '+x.home+' '+x.away).join(), all:DISPUTED.men.length, unr:D.every(x => x.unrated && !includeMatch(x) && !x._ed),
      eds:E.list.some(e => e.matches.some(x => x.disputed)), line:awardLine(D[0]), when:D.every(x => x.when && x.disputed)}; })()`);
  m.table('men');
  const P = m.pairs('men', 1, []), LJ = P.find(p => p.un.some(x => x.dis && /Lebanon/.test(x.home) && /Jordan/.test(x.away)));
  ok(r.all === 3 && r.list === '1957-10-20 Lebanon Jordan,1975-04-06 Togo Congo,1980-11-15 Thailand Indonesia' && r.unr && !r.eds && r.when,
    'not counted, records disagree: three matches listed, shown but never rated and outside the tournament pages (' + r.list + ')');
  ok(/<details class="dis-line"><summary>Not counted: records disagree<\/summary>6\u20133 on 20 October in Barrie/.test(r.line),
    'not counted, records disagree: the match says so, with what each record gives one tap away');
  ok(LJ && LJ.n === 1 && LJ.nDis === 1 && LJ.nAb === 0 && LJ.un[0].when === '20, 22 or 24 October 1957',
    'not counted, records disagree: the plain head-to-head pages list it apart from the meetings counted');
}
{
  /* and archive rows no second record confirms (Seb, 5 Dec 2026: "if we don't have our rule to confirm these matches, let's not count them") */
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  m.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8')));
  const r = m.run(`(() => { const at = (d, h, a) => state.matches.men.find(x => fmtDate(x.ts) === d && x.home === h && x.away === a);
    const L = [at('1957-10-18', 'Syria', 'Jordan'), at('1938-07-18', 'Suriname', 'Trinidad and Tobago'), at('1938-07-20', 'Suriname', 'Trinidad and Tobago'), at('1947-01-05', 'Venezuela', 'Bolivia')];
    const keep = [at('1938-07-16', 'Trinidad and Tobago', 'Suriname'), at('1948-01-05', 'Bolivia', 'Venezuela')];
    return {four:L.every(x => x && x.unrated && x.disputed && !includeMatch(x)), when:L[0] && L[0].when === '18, 20 or 24 October 1957' && L[0].hs === 4,
      keep:keep.every(x => x && !x.unrated && !x.disputed)}; })()`);
  ok(r.four && r.when && r.keep, 'not counted, records disagree: Syria v Jordan 1957, Suriname v Trinidad and Tobago of 18 and 20 July 1938 and Venezuela v Bolivia of January 1947 no longer count; the matches the records confirm still do');
}
// --- the decluttered pages (Seb, 4 Dec 2026): Options in place of the filter line, page controls behind it, the team header
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  for (const g of ['men']) m.load(g, JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', g + '.json'), 'utf8')));
  const r = m.run(`(() => { state.gender = 'men'; state.asOf = state.bounds.men.max; const a = filtersChanged(); state.maxBand = 150; const b = filtersChanged(); state.maxBand = DEFAULTS.maxBand;
    state.asOf = state.bounds.men.max - 400*DAY; const d = filtersChanged(); state.asOf = state.bounds.men.max;
    const bar = filterBar(); state.maxBand = 150; const bar2 = filterBar(); state.maxBand = DEFAULTS.maxBand;
    const c = getRatings(), row = c.table[1], hb = teamBanner(row.team, row, 1, 'UEFA &middot; 2nd in the world');
    return {a, b, d, quiet:/fs-quiet/.test(bar) && />Options</.test(bar) && !/fs-quiet/.test(bar2) && />Filters</.test(bar2),
      tiles:(hb.match(/class="tb-logo/g) || []).length, caps:['Flag', 'Shirt crest', 'Association'].every(x => hb.includes('<figcaption>'+x+'</figcaption>')), small:/tb-flag-sm/.test(hb), sub:/tb-sub/.test(hb),
      tabs:PAGE_TABS.team.tabs.map(t => t[0]).join()}; })()`);
  ok(!r.a && r.b && r.d && r.quiet, 'Options: the filter line shows only once a setting differs from the site\'s own (a past date counts); otherwise a plain Options button');
  ok(r.tiles >= 3 && r.caps && r.small && r.sub, 'team header: every logo in its own labelled tile, a small flag for phones and a line under the name');
  ok(r.tabs === 'overview,history,matches,opponents,numbers', 'team page: the other numbers have their own tab, All the numbers');
  const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
  ok(/id="siLook">'\+chip\('light', 'Light'/.test(html) && /const g = siCtx\(cv\.getContext\('2d'\), opts\.look\)/.test(html) && /siDraw\(kind, size, \{scope, conf:confSel, look\}\)/.test(html) && /'#0e2117':'#eef3ec'/.test(html),
    'share pictures: a Light or Dark choice, the light one drawn through the colour swap, the choice remembered');
  ok(/const matchStage = m => \{[^\n]*\n[^\n]*s === 'Qualifying' \? '' : s/.test(html) && html.includes("S.comp+(S.stage ? ' · '+S.stage : '')+' · '+S.day")
      && html.includes("const comp = compWithStage(m);") && /', '\+compWithStage\(m\)\+', '\+fmtDay\(ts\)/.test(html) && html.includes("(stage ? ' <span class=\"stage-tag\">'+esc(stage)+'</span>' : '')"),
    'match pages: the round a tournament match was played in (Final, Round of 16, Group stage, League A, Group 1) on the picture, the caption, the page and the link card; none for friendlies or qualifying');
  ok(/for \(g\.font = f\(fs\); fs > 21 && g\.measureText\(sub\)\.width > W - 2\*pad; \) g\.font = f\(--fs\);/.test(html),
    'share pictures: a long subtitle gets smaller before it is cut short');
  ok(/const ka = pickKey\(state\.params\.a \|\| state\.arg, top2\[0\]\.key\);[\s\S]{0,200}top2\.find\(r => r\.key !== ka\)/.test(html),
    'head to head: with one team named, the other side is the top team that is not it (England, second in the table, was shown against itself)');
  ok(/const siLookOf = \(\) => \{[^\n]*fl_si_look[^\n]*\n  return 'light'; \};/.test(html),
    'share pictures: start in the light look (like the posts) unless the visitor picked dark before');
  ok(/const thruChance = \(p, home\) => \(home \? p\.home : p\.away\) \+ p\.draw\/2;/.test(html) && /pen:true, p:thruChance\(p, hw\)[^\n]*PEN_MARK/.test(html)
      && (html.match(/pen:true, p:thruChance/g) || []).length === 2 && /lineageKey\(sw\) !== key/.test(html) && /thruP !== null && thruP < UPSET_P/.test(html) && /const mdUpP = /.test(html),
    'upsets: a side through on penalties counts, on its chance of going through, in the tournament, records, home, match and matchday lists');
  ok(/const scoreLink = \(m, txt\) =>/.test(html) && /matchLine\(r\.hn, r\.an, scoreLink\(m, m\.hs/.test(html) && /scoreLink\(u\.r\.m, u\.s\)/.test(html) && /scoreLink\(u\.x\.m, u\.s\)/.test(html)
      && /const matchComp = m =>/.test(html) && /comp:matchComp\(m\)/.test(html) && /id="siCopy"/.test(html) && /new ClipboardItem\(\{'image\/png':blob\}\)/.test(html) && /function copyText\(txt\)/.test(html),
    'matches: scores on tournament pages and in the lists open the match page; shared with the edition, year first; Copy image; copying falls back');
  { const pg = fs.readFileSync(path.join(HERE, 'pages.mjs'), 'utf8');
    ok(!/of \$\{meta\.teams\}|of \$\{t\.teams\}/.test(pg) && /ranked \$\{ord\(r\.rank\)\} in the world/.test(pg) && !/'of '\+c\.table\.length\+' ranked/.test(html) && !/' of '\+S\.ranked\+' ranked teams/.test(html),
      'no team count where a team is shared: its link description, its page and its share picture say "in the world"'); }
  ok(/table-wrap lock fr-up/.test(html) && /<td class="fr-up-p">/.test(html) && /\.fr-up tr\{display:grid;/.test(html) && /\.fr-up td\.fr-up-p\{grid-column:1 \/ -1;/.test(html),
    'Forecast record: on a phone the coming-up chances and label sit under the match, not off the right edge');
  ok(/body:not\(\.opts-open\) \.page-opts\{display:none;\}/.test(html) && /class="page-opts">'\+readingPanel/.test(html) && /new-here/.test(html) && !/startTour\(true\); \}, 900\)/.test(html),
    'page controls wait behind Options, and a first visit gets a New here? line instead of the pop-up tour');
  /* Rankings, Desktop A / Phone A (Seb, 4 Dec 2026): the clean table by default, Full and By tier as options. */
  const vr = html.slice(html.indexOf('function viewRankings(){'), html.indexOf('const TREND_STEPS'));
  ok(/const full = state\.params\.fd === '1', simple = !full;/.test(vr) && /const tierView = state\.params\.tv === '1';/.test(vr) &&
     /goalsOn \|\| simple \? '' : '<th class="num hide-sm"[^>]*>vs average/.test(vr) && /full \? tierCell\(r\)/.test(vr) && /could be Tier /.test(vr),
    'Rankings: the simple table is the default; Full brings back the tier odds, vs average and matches; By tier works with either');
  ok(/class="toolrow has-search"><div class="rank-find"><input type="search" id="rankSearch"/.test(vr) && !/class="scroll table-wrap"><table class="rank-table/.test(vr) &&
     /<details class="panel prov-fold">/.test(vr) && /rk-sub/.test(vr) && /rk-trend-sm/.test(vr),
    'Rankings: the filter in the Options row, the table flows with the page, unranked teams folded, two-line rows on a phone');
  ok(/const tierChip = \(n, title\) => '<span class="tchip tp'\+tierIdx\(n\)/.test(html) && /\.tchip\{display:inline-block;[^}]*border-radius:999px;[^}]*background:var\(--tc\);\}/.test(html) &&
     /\.tchip:is\(\.tp3,\.tp5,\.tp7,\.tp9,\.tp11,\.tp13,\.tp15\)\{color:#fff;\}/.test(html),
    'tiers: a filled chip in the tier\'s colour everywhere, with white text only on the darker light-theme colours');
  /* Home, Desktop A / Phone A (Seb, 4 Dec 2026): the past year as on Rankings, one box with three tabs, no cards repeating the menu. */
  const vh = html.slice(html.indexOf('function viewHome(){'), html.indexOf('/* The hero line: one team'));
  ok(/TR = trendData\(c, 12\)/.test(vh) && !/changeCell\(/.test(vh) && !/homeHub\(\)/.test(vh) && /role="tablist"/.test(vh) && /hmPane-ups/.test(vh) && /upsetTable\(biggestUpsets/.test(vh) &&
     /tierChip\(r\.tier/.test(vh) && /class="rank-table simple"/.test(vh),
    'home page: past-year figures from the Rankings trend, risers, fallers and upsets as tabs in one box, tier chips, and no cards repeating the menu');
  /* Fixtures, Desktop B / Phone B (Seb, 4 Dec 2026): one day at a time under day tabs, cards in a grid, no tournaments box while the Simulator rests. */
  const vf = html.slice(html.indexOf('function fxMatch('), html.indexOf('/* Tournaments on the Simulator page'));
  ok(/const fxDayOn = f => !f\.q\.trim\(\) && f\.by !== 'comp' \? f\.day : '';/.test(html) && /class="fx-days" role="tablist"/.test(vf) && /<div class="fx-grid">/.test(vf) &&
     /if \(!FX\.f\.day \|\| !FX\.items\.some\(x => x\.day === FX\.f\.day\)\) FX\.f\.day = FX\.items\[0\]\.day;/.test(vf) && /\(onSite\('simulate'\) \? upcomingTournaments\(g\) : ''\)/.test(vf) &&
     /'Simple', FX\.f\.view === 'list'\)\+seg\('data-fx-view', 'cards', 'Full'/.test(vf) && /const now = Math\.max\(state\.asOf, Date\.now\(\)\);/.test(html),
    'fixtures: one day at a time under day tabs (a search spans every day), cards in a grid, Full detail as an option, no tournaments box while the Simulator rests');
  /* Competitions, Desktop A / Phone A (Seb, 4 Dec 2026): the big tournaments as cards; the rest folded, heaviest first, Nations League before qualifying. */
  const vc = html.slice(html.indexOf('function viewCompetitions(){'), html.indexOf('/* Between a tournament and its qualifying'));
  const order = [...vc.matchAll(/\['([a-z]+)', (?:'[A-Z]|COMPS)/g)].map(x => x[1]).join();
  ok(order === 'ic,nl,qual,premier,subreg,invit,friendly,games,subregq,nonfifa' && /class="big-card"/.test(vc) &&
     /state\.gender === 'women' \? '<p class="fr-livebar">/.test(vc) && /women:\{'AFC Asian Cup':\['AFC Championship', 'AFC Asian Cup'\]/.test(html),
    'competitions: the big tournaments as cards, everything else folded and heaviest first (Nations League ahead of qualifying), the Women\'s World Cup banner only on the women\'s page, renamed women\'s championships joined');
/* Records, round 2 (4 Dec 2026): the holders as cards, one top ten at a time. */
{
  const vr = html.slice(html.indexOf('function viewRecords(){'), html.indexOf('/* Sources & thanks: every source the site draws on'));
  ok(/'<button type="button" class="rec-card" data-rk="'/.test(vr) && /<details class="tip"><summary>How these are counted<\/summary>/.test(vr) &&
     /\['ups', 'Biggest upset'/.test(vr.replace(/add\(/g, '[')) && /add\('fifa1', 'Most years at No\. 1, FIFA method'/.test(vr) && /add\('gains', 'Biggest rating gain'[\s\S]{0,700}?\(\{v:'', s:''\}\), true\);/.test(vr) &&
     /class="rec-more"><span class="muted">More records:<\/span>/.test(vr) && /state\.params\.pv = k === main\[0\]\.k \? undefined : \(k \|\| '-'\)/.test(vr) &&
     !/records:\{label:'Records'/.test(html) && /class="chips rec-sp"/.test(vr),
    'records: the holder of each main record as a card, its top ten below (kept in the address without redrawing), the smaller records as buttons, the "how counted" text folded, the Highest ratings choice inside its own list');
  ok(/@media\(max-width:640px\)\{\s*\.rec-grid\{grid-template-columns:minmax\(0,1fr\);gap:10px;\}\s*\.rec-card, \.panel\.rec-box, \.rec-more\{order:0;\}/.test(html),
    'records: on a phone the cards stack and the top ten opens under its own card');
}
/* Tournament pages, round 2 (4 Dec 2026): summary boxes, then tabs. */
{
  const ve = html.slice(html.indexOf('function viewEdition('), html.indexOf('/* Backtest results measured'));
  const es = html.slice(html.indexOf('function editionSummary('), html.indexOf('/* The field by the ratings it brought in'));
  ok(/'<section class="ed-sum" id="edSum"/.test(ve) && /role="tablist" aria-label="Sections"/.test(ve) && !/Jump to/.test(ve) &&
     /\['overview', 'Overview'\], \['leagues', 'Leagues'\], \['chances', 'Chances going in'\], \['matches', 'Matches', run\.rows\.length\], \['teams', 'Teams', run\.teams\.length\],\s*\['upsets', 'Upsets', nUp\], \['more', 'More'\]/.test(ve) &&
     /state\.params\.pv = t === 'overview' \? undefined : t/.test(ve) && /setRoute\(path/.test(ve) && /c\.innerHTML = editionSummary\(e, run, tHref, R\)/.test(ve),
    'tournament pages: summary boxes, then tabs (Overview, Leagues for a Nations League season, Chances going in, Matches, Teams, Upsets, More) kept in the address without redrawing');
  ok(['Biggest surprise', 'Biggest letdown', 'Biggest upset', "'Third'", "'Goals'", "'Champion'", 'ed-final'].every(x => es.includes(x)) && /fmt\.place && fmt\.third/.test(es),
    'tournament pages: the summary has the final, champion, third (only where a match for third really decided it), goals, surprise, letdown and upset');
  ok(/'<details class="rev-more"><summary>'\+\(xs\.length - 4\)\+' more<\/summary>/.test(html) && /The favourites going in/.test(html) && /\.ed-more-all\[hidden\], \.ed-sec\[hidden\]\{display:none !important;\}/.test(html),
    'tournament pages: the Overview shows four of each list with the rest one click away, and the favourites going in');
  ok(/@media\(max-width:640px\)\{[^}]*\}[\s\S]{0,600}\.ed-tabs \[role="tab"\]\[aria-selected="true"\]\{background:var\(--amber-soft\)/.test(html), 'tournament pages: on phones the tabs are buttons that scroll sideways');
}
}
// --- third and fourth places from a match for third, kept apart from the stage reached (4 Dec 2026)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  const row = (date, home, hs, as, away, tournament) => ({date, home_team:home, away_team:away, home_score:String(hs), away_score:String(as), tournament, city:'', country:home, neutral:'TRUE'});
  const rows = [
    row('2022-06-01', 'Japan', 2, 0, 'Ghana', 'Kirin Cup'), row('2022-06-01', 'Chile', 0, 1, 'Tunisia', 'Kirin Cup'),
    row('2022-06-05', 'Ghana', 2, 1, 'Chile', 'Kirin Cup'), row('2022-06-05', 'Japan', 0, 3, 'Tunisia', 'Kirin Cup'),
    // a season's league cut into pieces: looks like semi-finals, a match for third and a final, weeks apart
    row('1936-10-17', 'Wales', 2, 1, 'England', 'British Home Championship'), row('1936-10-31', 'Northern Ireland', 1, 3, 'Scotland', 'British Home Championship'),
    row('1936-11-18', 'England', 3, 1, 'Northern Ireland', 'British Home Championship'), row('1936-12-02', 'Scotland', 1, 2, 'Wales', 'British Home Championship')];
  const r = m.run(`(() => { const g = 'men', ms = normalize(${JSON.stringify(rows)}, g).sort((a, b) => a.ts - b.ts);
    state.eras[g] = setWeights(ms, g); state.matches[g] = ms; state.bounds[g] = {min:ms[0].ts, max:ms[ms.length - 1].ts};
    state.dataInfo[g] = {source:'build', meta:{}}; state.upstreamNames[g] = 'unavailable'; state.former[g] = buildFormer([]); state.shootouts[g] = new Map();
    state.gender = g; state.editions = {}; state.asOf = state.bounds[g].max;
    const out = {};
    for (const e of getEditions(g).list){ const f = editionFormat(e), k = n => keyOfName(n);
      out[e.tournament] = {ok:f.ok, place:[...(f.place || new Map())].map(([x, v]) => dn(x) + ' ' + v).sort().join(', '),
        finish:['Japan', 'Ghana', 'Chile', 'Tunisia'].map(n => f.finish && f.finish.get(k(n))).join(),
        shown:['Ghana', 'Chile', 'Tunisia'].map(n => f.ok ? placeOrFinish(f, k(n)) : '').join(),
        line:e.tournament === 'Kirin Cup' ? edLine(e, k('Ghana')) : ''}; }
    return out; })()`);
  const K = r['Kirin Cup'], B = r['British Home Championship'];
  ok(K && K.ok && K.place === 'Chile 4th, Ghana 3rd' && K.finish === 'Final,SF,SF,Winner' && K.shown === '3rd,4th,Winner' && /finished third/.test(K.line),
    'team pages: the winner of a match for third shows 3rd and the loser 4th; the stage reached stays SF for the Simulator');
  ok(B && (!B.ok || B.place === ''), 'team pages: no third place where a league cut into pieces only looks like a knockout');
  /* A drawn match for third with no shootout in the archive: the hand-checked winner in EDITION_FIX decides it
     (Cyprus 1-1 Romania, 9 Feb 2011, Romania 5-4 on penalties; 4 Dec 2026). */
  const cy = [row('2011-02-08', 'Romania', 2, 2, 'Ukraine', 'Cyprus International Tournament'), row('2011-02-08', 'Cyprus', 0, 2, 'Sweden', 'Cyprus International Tournament'),
    row('2011-02-09', 'Sweden', 1, 1, 'Ukraine', 'Cyprus International Tournament'), row('2011-02-09', 'Cyprus', 1, 1, 'Romania', 'Cyprus International Tournament')];
  const c = m.run(`(() => { const g = 'men', ms = normalize(${JSON.stringify(cy)}, g).sort((a, b) => a.ts - b.ts);
    state.eras[g] = setWeights(ms, g); state.matches[g] = ms; state.bounds[g] = {min:ms[0].ts, max:ms[ms.length - 1].ts};
    state.shootouts[g] = new Map([['2011-02-08|Romania|Ukraine', 'Ukraine'], ['2011-02-09|Sweden|Ukraine', 'Ukraine']]); state.gender = g; state.editions = {}; state.asOf = state.bounds[g].max;
    const e = getEditions(g).list.find(x => x.tournament === 'Cyprus International Tournament'), f = e && editionFormat(e);
    return f && f.ok ? [...(f.place || new Map())].map(([x, v]) => dn(x) + ' ' + v).sort().join(', ')+'; champion '+dn(f.champion) : 'unread'; })()`);
  ok(c === 'Cyprus 4th, Romania 3rd; champion Ukraine', 'team pages: a drawn match for third with no shootout in the archive takes its winner from the hand-checked list, '+
    'and only for that match: the final the same day keeps its own shootout (' + c + ')');
}
// --- leagues played over a season or several years stay one edition; shared titles, abandoned and qualifying editions
//     have no champion; away goals and a late shootout settle two-legged finals (5 Dec 2026)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  const row = (date, home, hs, as, away, tournament, neutral = 'FALSE') => ({date, home_team:home, away_team:away, home_score:String(hs), away_score:String(as), tournament, city:'', country:home, neutral});
  const run = (g, rows, js) => m.run(`(() => { const g = '${g}', ms = normalize(${JSON.stringify(rows)}, g).sort((a, b) => a.ts - b.ts);
    state.eras[g] = setWeights(ms, g); state.matches[g] = ms; state.bounds[g] = {min:ms[0].ts, max:ms[ms.length - 1].ts};
    state.dataInfo[g] = {source:'build', meta:{}}; state.upstreamNames[g] = 'unavailable'; state.former[g] = buildFormer([]); state.shootouts[g] = new Map();
    state.gender = g; state.editions = {}; state.asOf = state.bounds[g].max; ${js} })()`);
  const B = 'British Home Championship', N = 'Nordic Championship', K = 'Balkan Cup';
  // 1955-56: every game drawn 1-1 here, all four level on points; months apart, so the 60-day rule alone would cut it up
  const bhc = [row('1955-10-08', 'Northern Ireland', 1, 1, 'Scotland', B), row('1955-10-22', 'Wales', 1, 1, 'England', B), row('1955-11-02', 'England', 1, 1, 'Northern Ireland', B),
    row('1955-11-09', 'Scotland', 1, 1, 'Wales', B), row('1956-04-11', 'Northern Ireland', 1, 1, 'Wales', B), row('1956-04-14', 'Scotland', 1, 1, 'England', B),
    // 1980-81: abandoned (England and Wales would not travel to Belfast)
    row('1981-05-16', 'Scotland', 0, 1, 'Wales', B), row('1981-05-19', 'Scotland', 1, 0, 'Northern Ireland', B), row('1981-05-20', 'England', 0, 0, 'Wales', B), row('1981-05-23', 'England', 0, 1, 'Scotland', B)];
  const b = JSON.parse(run('men', bhc, `return JSON.stringify(getEditions(g).list.map(e => { const f = editionFormat(e);
    return [e.label, e.matches.length, f.ok ? (f.champion ? dn(f.champion) : 'shared:' + (f.shared || []).map(dn).sort().join('/')) : f.why]; }));`));
  ok(b.length === 2 && b[0][0] === '1955–56' && b[0][1] === 6 && b[0][2] === 'shared:England/Northern Ireland/Scotland/Wales',
    'editions: a British Home Championship season is one edition, and a title level on points is shared, not won (' + JSON.stringify(b[0]) + ')');
  ok(b[1] && b[1][0] === '1980–81' && b[1][2] === 'never finished', 'editions: the abandoned 1980-81 British Home Championship has no champion (' + JSON.stringify(b[1]) + ')');
  // Nordic 1952-55: one edition across four years, placings from the record books
  const nord = [['1952-06-22', 'Sweden', 'Norway'], ['1952-09-21', 'Denmark', 'Finland'], ['1953-06-14', 'Norway', 'Denmark'], ['1953-08-23', 'Finland', 'Sweden'],
    ['1954-06-13', 'Denmark', 'Sweden'], ['1954-08-29', 'Norway', 'Finland'], ['1955-06-19', 'Sweden', 'Denmark'], ['1955-09-18', 'Finland', 'Norway']].map(([d, h, a]) => row(d, h, 2, 1, a, N));
  const n = JSON.parse(run('men', nord, `const L = getEditions(g).list; return JSON.stringify(L.map(e => [e.label, e.matches.length, dn(editionFormat(e).champion), editionFormat(e).fromBooks]).concat([[findEdition('${N}', '1954-06-13', g).label]]));`));
  ok(n.length === 2 && n[0][0] === '1952–55' && n[0][1] === 8 && n[0][2] === 'Sweden' && n[0][3] === true && n[1][0] === '1952–55',
    'editions: the 1952-55 Nordic Championship is one edition with the record books\' winner, and an old address for a later piece still finds it (' + JSON.stringify(n) + ')');
  // Balkan Cup 1973-76 final: Bulgaria 1-0 Romania, Romania 3-2 Bulgaria, Bulgaria on away goals
  const bal = [row('1973-04-18', 'Bulgaria', 2, 0, 'Albania', K), row('1974-03-20', 'Albania', 1, 1, 'Bulgaria', K), row('1975-04-23', 'Romania', 2, 2, 'Yugoslavia', K),
    row('1975-10-29', 'Yugoslavia', 1, 1, 'Romania', K), row('1976-05-12', 'Bulgaria', 1, 0, 'Romania', K), row('1976-11-28', 'Romania', 3, 2, 'Bulgaria', K)];
  const k = run('men', bal, `const e = getEditions(g).list[0], f = editionFormat(e); return e.label + ' ' + (f.ok ? dn(f.champion) : f.why);`);
  ok(k === '1973–76 Bulgaria', 'editions: level on aggregate in a home-and-away final from 1965, away goals decide it (' + k + ')');
  // the 1984 women's Euro final: Sweden 1-0 England, England 1-0 Sweden, Sweden 4-3 on penalties (no shootout in the archive)
  const W = 'UEFA Euro', we = [row('1984-04-08', 'Italy', 2, 3, 'Sweden', W), row('1984-04-08', 'Denmark', 0, 1, 'England', W), row('1984-04-28', 'Sweden', 2, 1, 'Italy', W),
    row('1984-04-28', 'England', 1, 0, 'Denmark', W), row('1984-05-12', 'Sweden', 1, 0, 'England', W), row('1984-05-27', 'England', 1, 0, 'Sweden', W)];
  const w = run('women', we, `const e = getEditions(g).list[0], f = editionFormat(e); return e.id + ' ' + (f.ok ? dn(f.champion) : f.why);`);
  ok(w === 'UEFA Euro|1984-04-08 Sweden', 'editions: a shootout after a second leg that had a winner still decides a level tie (' + w + ')');
  // the 1971 Copa del Pacífico: Peru 1-0 Chile, Chile 1-0 Peru, no shootout, so the title was shared (RSSSF)
  const pac = run('men', [row('1971-08-11', 'Peru', 1, 0, 'Chile', 'Copa del Pacífico'), row('1971-08-18', 'Chile', 1, 0, 'Peru', 'Copa del Pacífico')],
    `const f = editionFormat(getEditions(g).list[0]); return f.ok ? (f.champion ? dn(f.champion) : 'shared:' + f.shared.map(dn).sort().join('/')) : f.why;`);
  ok(pac === 'shared:Chile/Peru', 'editions: a two-team friendly cup level on points and goals is shared, not won by whoever won the second match (' + pac + ')');
  // qualifying, grouped by calendar year: no champion
  const q = run('men', [row('2021-03-24', 'Spain', 1, 1, 'Greece', 'FIFA World Cup qualification'), row('2021-03-27', 'Georgia', 1, 2, 'Spain', 'FIFA World Cup qualification'),
    row('2021-03-31', 'Spain', 3, 1, 'Kosovo', 'FIFA World Cup qualification')], `const f = editionFormat(getEditions(g).list[0]); return f.ok ? 'champion ' + dn(f.champion) : f.why;`);
  ok(q === 'qualifying', 'editions: a year of qualifying has no champion (' + q + ')');
}
// --- title tally on tournament pages, and Trophies on team pages (5 Dec 2026)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  const row = (date, home, hs, as, away, tournament, neutral = 'TRUE') => ({date, home_team:home, away_team:away, home_score:String(hs), away_score:String(as), tournament, city:'', country:home, neutral});
  const run = (rows, js) => m.run(`(() => { const g = 'men', ms = normalize(${JSON.stringify(rows)}, g).sort((a, b) => a.ts - b.ts);
    state.eras[g] = setWeights(ms, g); state.matches[g] = ms; state.bounds[g] = {min:ms[0].ts, max:ms[ms.length - 1].ts};
    state.dataInfo[g] = {source:'build', meta:{}}; state.upstreamNames[g] = 'unavailable'; state.former[g] = buildFormer([]); state.shootouts[g] = new Map();
    state.gender = g; state.editions = {}; state.asOf = state.bounds[g].max; ${js} })()`);
  // three Copa Américas of four teams, semi-finals and a final: Argentina, Brazil, Argentina; West Germany's titles go to Germany
  const ko = (y, t, [a, b, c, d], w1, w2, wf) => [row(y+'-06-01', a, w1 ? 2 : 0, w1 ? 0 : 2, b, t), row(y+'-06-02', c, w2 ? 1 : 0, w2 ? 0 : 1, d, t),
    row(y+'-06-06', w1 ? a : b, wf ? 3 : 1, wf ? 1 : 3, w2 ? c : d, t)];
  const CA = 'Copa América', EU = 'UEFA Euro';
  const rows = [...ko(1990, CA, ['Argentina', 'Chile', 'Brazil', 'Peru'], true, true, true), ...ko(1994, CA, ['Argentina', 'Chile', 'Brazil', 'Peru'], true, true, false),
    ...ko(1998, CA, ['Argentina', 'Chile', 'Brazil', 'Peru'], true, true, true),
    ...ko(1980, EU, ['West Germany', 'Italy', 'Belgium', 'Spain'], true, true, true), ...ko(1996, EU, ['Germany', 'Italy', 'Czech Republic', 'Spain'], true, true, true),
    // the 1964 Olympics: the archive holds pieces; the medals come from the record books
    row('1964-10-13', 'Yugoslavia', 3, 0, 'Morocco', 'Olympic Games'), row('1964-10-20', 'Japan', 0, 4, 'Ghana', 'Olympic Games')];
  const r = JSON.parse(run(rows, `const CA = 'Copa América', L = getEditions(g).list, ed = (t, y) => L.find(e => e.tournament === t && e.label === String(y));
    const tal = (t, y) => { const e = ed(t, y), f = editionFormat(e); return titleTally(e, f.champion); };
    const T = k => teamTrophies(keyOfName(k)).map(Ln => Ln.names.join('/') + ':' + Ln.cat + ':' + Ln.titles.map(x => x.e.label + (x.as !== dn(keyOfName(k)) ? ' as ' + x.as : '')).join(',') + ':' + (Ln.best ? Ln.best.label : '-') + ':' + Ln.apps);
    return JSON.stringify({t90:tal(CA, 1990), t98:tal(CA, 1998), ol:editionChamps(ed('Olympic Games', 1964)).champs.map(dn), olf:editionFormat(ed('Olympic Games', 1964)).why,
      arg:T('Argentina'), bra:T('Brazil'), ger:T('Germany'), hun:T('Hungary'), cze:T('Czech Republic')});`));
  ok(r.t90 === 1 && r.t98 === 2, 'title tally: the champion\'s count in that competition, this edition included (' + r.t90 + ', ' + r.t98 + ')');
  ok(JSON.stringify(r.arg) === JSON.stringify(['Copa América:cont:1990,1998:Runners-up:3']) && JSON.stringify(r.bra) === JSON.stringify(['Copa América:cont:1994:Runners-up:3']),
    'Trophies: titles, and the best finish besides them, with appearances (' + JSON.stringify([r.arg, r.bra]) + ')');
  ok(JSON.stringify(r.ger) === JSON.stringify(['UEFA Euro:cont:1980 as West Germany,1996:-:2']), 'Trophies: a title won under an old name counts for today\'s team and says the name (' + JSON.stringify(r.ger) + ')');
  ok(JSON.stringify(r.cze) === JSON.stringify(['UEFA Euro:cont::Runners-up:1', 'Olympic Games:olympics::Runners-up:1']),
    'Trophies: no title, the best finish; the Olympic silver of 1964, as Czechoslovakia, from the record books (' + JSON.stringify(r.cze) + ')');
  ok(r.ol.join() === 'Hungary' && r.olf === 'only some matches are full internationals' && JSON.stringify(r.hun) === JSON.stringify(['Olympic Games:olympics:1964:-:1']),
    'Trophies: the men\'s Olympics of 1908-1988 take their medals from the record books, not from the pieces in the archive (' + JSON.stringify([r.ol, r.olf, r.hun]) + ')');
  /* the plain team pages (5 Dec 2026): Trophies as data, and today's flag, crest, association badge and confederation logo */
  const PT = m.trophies(m.run("keyOfName('Germany')")), pg = PT.main[0];
  ok(PT.titles === 2 && PT.comps === 1 && pg.name === 'UEFA Euro' && pg.best === 'Champions' && pg.sub === 'twice' && pg.when.all.length === 2
    && pg.when.all[0].as === 'West Germany' && pg.when.all[0].eds[0].label === '1980' && /^#\/competition\/UEFA%20Euro\//.test(pg.when.all[0].eds[0].href) && pg.when.all[1].as === '',
    'plain team page: Trophies as data, an old name marked, each year linked to its edition (' + JSON.stringify(PT).slice(0, 300) + ')');
  const BI = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'badges', 'index.json'), 'utf8')), MX = m.badges('Mexico', BI);
  const isFile = b => !!b && fs.existsSync(path.join(HERE, '..', 'badges', b.file));
  ok(isFile(MX.crest) && isFile(MX.fa) && MX.conf && MX.conf.code === 'CONCACAF' && isFile(MX.conf.logo) && /mexico-crest/.test(MX.crest.file) && /mexico-fa/.test(MX.fa.file),
    'plain team page: Mexico\'s shirt crest, association badge and CONCACAF logo of today, each a real file (' + JSON.stringify(MX) + ')');
  /* the site's addresses (5 Dec 2026): "#/..." links become addresses of their own; in the build's copy (no web address) the router keeps the "#" */
  const HP = m.run("[hashToPath('#/records?g=women'), hashToPath('#/team/C%C3%B4te%20d%27Ivoire?g=women&d=2020-01-01'), hashToPath('#/'), hashToPath('#/flags'), PATH_MODE, PAGE_FILES.includes('rankings')]");
  ok(HP.join('|') === "/all-time-records?g=women|/team/C%C3%B4te%20d%27Ivoire?g=women&d=2020-01-01|/|/flags-and-names|false|true", 'addresses: "#/..." becomes the page\'s own address, with the folder names kept for the plain pages (' + HP.join(' ') + ')');
  /* Regional games (5 Dec 2026): the archive holds only some of their matches, so the winner comes from the record books;
     a winner read from the pieces stands only where the books agree, and a games edition with no books names none. */
  const gr = [row('1975-10-19', 'Costa Rica', 1, 0, 'Cuba', 'Pan American Games'),
    row('1978-12-18', 'Korea DPR', 1, 0, 'Iraq', 'Asian Games'), row('1978-12-18', 'Korea Republic', 1, 0, 'China PR', 'Asian Games'), row('1978-12-20', 'Korea DPR', 0, 0, 'Korea Republic', 'Asian Games'),
    row('1963-11-20', 'Indonesia', 2, 0, 'Cambodia', 'GaNEFo'), row('1963-11-22', 'North Korea', 4, 3, 'Indonesia', 'GaNEFo'),
    row('2015-08-05', 'Mauritius', 3, 1, 'Madagascar', 'Indian Ocean Island Games')];
  const G = JSON.parse(run(gr, `const L = getEditions(g).list, ed = t => L.find(e => e.tournament === t), C = t => editionChamps(ed(t));
    return JSON.stringify({pa:C('Pan American Games'), paf:editionFormat(ed('Pan American Games')).ok, pat:titleTally(ed('Pan American Games'), keyOfName('Brazil')),
      as:C('Asian Games'), af:C('GaNEFo'), afo:editionFormat(ed('GaNEFo')).ok, io:C('Indian Ocean Island Games'),
      tro:teamTrophies(keyOfName('Brazil')).length + teamTrophies(keyOfName('Korea Republic')).length,
      keys:Object.keys(GAMES_BOOKS.men).length + Object.keys(GAMES_BOOKS.women).length});`));
  ok(G.pa.known && G.pa.shared && G.pa.champs.map(String).sort().join() === 'Brazil,Mexico' && G.paf === false && G.pat === null,
    'regional games: the 1975 Pan American Games, shared by Brazil and Mexico in the books, not Costa Rica from the one match on file; no title count (' + JSON.stringify([G.pa, G.paf, G.pat]) + ')');
  ok(G.as.shared && G.as.champs.length === 2 && G.io.known && G.io.champs.join() === 'Réunion',
    'regional games: the 1978 Asian Games shared by the two Koreas; the 2015 Indian Ocean Island Games to Réunion, not Mauritius (' + JSON.stringify([G.as, G.io]) + ')');
  ok(!G.af.known && G.afo === false, 'regional games: an edition with no winner on two records (GANEFO 1963) names none, even where the pieces seem to give one (' + JSON.stringify([G.af, G.afo]) + ')');
  ok(G.tro === 0 && G.keys > 150, 'regional games: their titles stay off the Trophies list, which keeps to the Olympics among games (' + G.tro + ', ' + G.keys + ' editions on record)');
  /* The Mediterranean Cup's three tournaments (B teams, so the archive holds pieces) and the four-match 1957 Copa Paz del Chaco (5 Dec 2026). */
  const mc = [row('1949-05-12', 'Egypt', 2, 3, 'Turkey', 'Mediterranean Cup'), row('1949-05-18', 'Greece', 1, 3, 'Egypt', 'Mediterranean Cup'),
    row('1950-02-17', 'Egypt', 2, 0, 'Greece', 'Mediterranean Cup'), row('1950-12-08', 'Egypt', 3, 0, 'Turkey', 'Mediterranean Cup'), row('1952-05-16', 'Turkey', 0, 1, 'Greece', 'Mediterranean Cup'),
    row('1957-06-06', 'Paraguay', 5, 2, 'Bolivia', 'Copa Paz del Chaco'), row('1957-06-13', 'Paraguay', 0, 1, 'Bolivia', 'Copa Paz del Chaco'),
    row('1957-08-18', 'Bolivia', 3, 3, 'Paraguay', 'Copa Paz del Chaco'), row('1957-08-21', 'Bolivia', 2, 1, 'Paraguay', 'Copa Paz del Chaco')];
  const MC = JSON.parse(run(mc, `const L = getEditions(g).list, eds = t => L.filter(e => e.tournament === t);
    const T = k => teamTrophies(keyOfName(k)).map(Ln => Ln.names[0] + ':' + Ln.titles.map(x => x.e.label).join(',') + ':' + (Ln.best ? Ln.best.label : '-')).join();
    return JSON.stringify({med:eds('Mediterranean Cup').map(e => e.label + ' ' + editionChamps(e).champs.join('/')),
      chaco:eds('Copa Paz del Chaco').map(e => e.label + ' ' + e.matches.length + ' ' + dn(editionFormat(e).champion) + ' ' + editionFormat(e).fromBooks), egy:T('Egypt'), tur:T('Turkey')});`));
  ok(MC.med.join() === '1949 Italy B,1950–53 Italy B' && MC.egy === 'Mediterranean Cup::Third' && /Mediterranean Cup::Runners-up/.test(MC.tur),
    'Mediterranean Cup: one edition per tournament, as RSSSF gives them, with the B teams\' winners from the record books and each side\'s place (' + JSON.stringify(MC) + ')');
  ok(MC.chaco.join() === '1957 4 Bolivia true', 'Copa Paz del Chaco 1957: the four matches are one edition, won by Bolivia on points (' + MC.chaco + ')');
  /* Two-team cups whose two matches lay more than 60 days apart are one edition each (5 Dec 2026): the 2012 Superclásico,
     Brazil 4-3 on penalties after 3-3 on aggregate; the 1993 Copa Paz del Chaco, Bolivia 5-3 on penalties; the 1976
     Copa del Atlántico, Brazil from the record books, most of its matches filed under the two-team cups. */
  const tc = [row('2012-09-19', 'Brazil', 2, 1, 'Argentina', 'Superclásico de las Américas'), row('2012-11-21', 'Argentina', 2, 1, 'Brazil', 'Superclásico de las Américas'),
    row('1993-03-03', 'Paraguay', 1, 0, 'Bolivia', 'Copa Paz del Chaco'), row('1993-05-27', 'Bolivia', 2, 1, 'Paraguay', 'Copa Paz del Chaco'),
    row('1976-03-10', 'Uruguay', 2, 2, 'Paraguay', 'Atlantic Cup'), row('1976-05-19', 'Paraguay', 1, 0, 'Uruguay', 'Atlantic Cup')];
  const TC = JSON.parse(run(tc, `return JSON.stringify(getEditions(g).list.map(e => e.tournament + ' ' + e.label + ' ' + e.matches.length + ' ' + editionChamps(e).champs.map(dn).join('/')));`));
  ok(TC.join() === 'Atlantic Cup 1976 2 Brazil,Copa Paz del Chaco 1993 2 Bolivia,Superclásico de las Américas 2012 2 Brazil',
    'two-team cups: matches months apart are one edition, with the shootout after the second match (' + TC.join('; ') + ')');
  /* The Women's World Cup 2027 hub after 5 December 2026: 29 places listed by hand (the CONCACAF four too, so the hub is right
     before their results reach the data; 10 Dec 2026),
     seven of them UEFA play-off winners; six sides in the inter-confederation play-offs, none of them already in. */
  const WQ = JSON.parse(m.run(`JSON.stringify({n:WWC27.q.length, uefa:WWC27.q.filter(x => x[2] === 'Play-off winners').length, ic:WWC27.icFinal.length,
    clash:WWC27.icFinal.filter(t => WWC27.q.some(x => x[0] === t)).length, dup:WWC27.q.length - new Set(WWC27.q.map(x => x[0])).size})`));
  ok(WQ.n === 29 && WQ.uefa === 7 && WQ.ic === 6 && WQ.clash === 0 && WQ.dup === 0, 'Women\'s World Cup 2027 hub: 29 places by hand (the CONCACAF four included), 7 UEFA play-off winners, 6 in the inter-confederation play-offs (' + JSON.stringify(WQ) + ')');
  /* The draw (10 and 11 December 2026): eight groups of four holding the 29 qualified teams once each, and the three
     play-off ties covering the six play-off teams, each tie in one group slot. */
  const WG = JSON.parse(m.run(`(() => { const G = Object.values(WWC27.groups), flat = G.flat(), names = flat.filter(t => typeof t === 'string');
    const q = new Set(WWC27.q.map(x => x[0])), ties = WWC27.icTies.flatMap(x => [x[0], x[1]]);
    return JSON.stringify({groups:G.length, four:G.every(g => g.length === 4), names:names.length, inQ:names.filter(t => q.has(t)).length, uniq:new Set(names).size,
      slots:flat.filter(t => typeof t === 'number').sort().join(','), ties:ties.slice().sort().join(',') === WWC27.icFinal.slice().sort().join(','),
      slotGroups:WWC27.icTies.every((x, i) => WWC27.groups[x[2]].includes(i))}); })()`));
  ok(WG.groups === 8 && WG.four && WG.names === 29 && WG.inQ === 29 && WG.uniq === 29 && WG.slots === '0,1,2' && WG.ties && WG.slotGroups,
    'Women\'s World Cup 2027 hub: the draw has the 29 qualified teams once each and the three play-off ties in their groups (' + JSON.stringify(WG) + ')');
}
// --- Nations Leagues: a season is one edition (league phase, play-offs, finals), read on its own (5 Dec 2026)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  const row = (date, home, hs, as, away, tournament, neutral = 'FALSE') => ({date, home_team:home, away_team:away, home_score:String(hs), away_score:String(as), tournament, city:'', country:home, neutral});
  const run = (rows, js) => m.run(`(() => { const g = 'men', ms = normalize(${JSON.stringify(rows)}, g).sort((a, b) => a.ts - b.ts);
    state.eras[g] = setWeights(ms, g); state.matches[g] = ms; state.bounds[g] = {min:ms[0].ts, max:ms[ms.length - 1].ts};
    state.dataInfo[g] = {source:'build', meta:{}}; state.upstreamNames[g] = 'unavailable'; state.former[g] = buildFormer([]); state.shootouts[g] = new Map();
    state.gender = g; state.editions = {}; state.asOf = state.bounds[g].max; ${js} })()`);
  const U = 'UEFA Nations League', grp = (x, y, z) => [row('2018-09-06', x, 2, 0, y, U), row('2018-10-11', x, 1, 0, z, U), row('2018-11-15', y, 3, 1, z, U)];
  const uefa = [...grp('Portugal', 'Italy', 'Poland'), ...grp('Netherlands', 'France', 'Germany'), ...grp('England', 'Spain', 'Croatia'), ...grp('Switzerland', 'Belgium', 'Iceland'),
    row('2019-03-21', 'Poland', 1, 0, 'Germany', U), row('2019-03-24', 'Germany', 1, 1, 'Poland', U),   // a relegation play-off, two legs
    row('2019-06-05', 'Portugal', 3, 1, 'Switzerland', U, 'TRUE'), row('2019-06-06', 'Netherlands', 3, 1, 'England', U, 'TRUE'),
    row('2019-06-09', 'England', 1, 0, 'Switzerland', U, 'TRUE'), row('2019-06-09', 'Portugal', 1, 0, 'Netherlands', U, 'TRUE')];
  const u = JSON.parse(run(uefa, `const E = getEditions(g).list, e = E[0], f = editionFormat(e), st = matchStages(e);
    return JSON.stringify({n:E.length, label:e.label, champ:dn(f.champion), league:f.leagueMatches.length, rounds:f.stages.map(s => s.name), third:dn(f.third.winner),
      po:f.playoffs.map(t => dn(t.winner)), fin:['Netherlands', 'England', 'Switzerland', 'Poland'].map(n => placeOrFinish(f, keyOfName(n))),
      stg:[...new Set(e.matches.map(m => st.get(m)))], old:findEdition('${U}', '2019-06-05', g) === e, tally:titleTally(e, f.champion)});`));
  ok(u.n === 1 && u.label === '2018–19' && u.champ === 'Portugal' && u.league === 12 && u.rounds.join() === 'Semi-finals,Final' && u.third === 'England' && u.po.join() === 'Poland' &&
    u.fin.join() === 'Final,3rd,4th,LA' && u.old && u.tally === 1 &&
    u.stg.join() === 'League A, Group 3,League A, Group 1,League A, Group 4,League A, Group 2,League A knockout, 1st leg,League A knockout, 2nd leg,Semi-final,Third place,Final',
    'Nations League: a season is one edition, its groups the league phase with their leagues and groups from the record books, the play-offs apart from the finals, Portugal the champion (' + JSON.stringify(u) + ')');
  // CONCACAF-style: a seeded team's first match, a quarter-final, against a group that did not play everyone
  const C = 'CONCACAF Nations League', cc = [row('2023-09-07', 'Honduras', 2, 0, 'Cuba', C), row('2023-09-08', 'Jamaica', 2, 0, 'Grenada', C), row('2023-09-12', 'Honduras', 4, 0, 'Grenada', C),
    row('2023-10-12', 'Jamaica', 1, 0, 'Cuba', C), row('2023-10-15', 'Honduras', 1, 1, 'Jamaica', C),
    row('2023-11-16', 'United States', 3, 0, 'Honduras', C), row('2023-11-17', 'Mexico', 2, 0, 'Jamaica', C), row('2023-11-20', 'Honduras', 1, 0, 'United States', C), row('2023-11-21', 'Jamaica', 0, 0, 'Mexico', C),
    row('2024-03-24', 'United States', 2, 0, 'Mexico', C, 'TRUE')];
  const c = JSON.parse(run(cc, `const e = getEditions(g).list[0], f = editionFormat(e);
    return JSON.stringify({label:e.label, champ:f.ok ? dn(f.champion) : f.why, league:f.leagueMatches ? f.leagueMatches.length : null, ties:f.ok ? f.rounds[0].ties.length : null});`));
  ok(c.label === '2023–24' && c.champ === 'USA' && c.league === 5 && c.ties === 2,
    'Nations League: a seeded team\'s first match against a side three league matches in is a knockout, not the league phase (' + JSON.stringify(c) + ')');
  // a season still in its league phase has no champion
  const l = run(uefa.slice(0, 12), `const e = getEditions(g).list[0], f = editionFormat(e), st = matchStages(e);
    return f.ok ? (f.champion ? 'champion ' + dn(f.champion) : 'unfinished ' + !!f.unfinished + ', ' + placeOrFinish(f, keyOfName('Portugal')) + ', ' + st.get(e.matches[0])) : f.why;`);
  ok(l === 'unfinished true, LA, League A, Group 3', 'Nations League: a season still in its league phase has no champion, but its leagues and groups read (' + l + ')');
}
// --- Nations League leagues and groups from the record books agree with the matches (5 Dec 2026)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  const res = [];
  for (const g of ['men', 'women']){
    m.load(g, JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', g + '.json'), 'utf8')));
    res.push(JSON.parse(m.run(`(() => { state.gender = '${g}'; state.editions = {}; const out = [];
      for (const e of getEditions().list.filter(e => e.nl)){ const s = NL_TIERS['${g}|' + e.tournament + '|' + e.label]; if (!s) continue;
        const f = editionFormat(e); if (!f.ok){ out.push(e.label + ': ' + f.why); continue; }
        const played = new Set(e.matches.flatMap(x => [x._h, x._a])), miss = [...played].filter(k => !f.tierOf.has(k)).map(dn);
        const gid = k => f.tierOf.has(k) ? f.tierOf.get(k).lg + f.tierOf.get(k).grp : '?';
        const cross = f.leagueMatches.filter(x => gid(x._h) !== gid(x._a)).length;
        if (miss.length || cross) out.push(e.tournament + ' ' + e.label + ': not listed ' + miss.join(', ') + '; ' + cross + ' league matches across groups'); }
      return JSON.stringify(out); })()`)));
  }
  const bad = res.flat();
  ok(!bad.length, 'Nations League: every team that played a season is in its league list, and every league-phase match is inside one group (' + bad.join(' | ') + ')');
}
// --- matches awarded without being played, and abandoned ones, on the plain pages and in Records' runs (14 Nov 2026)
{
  const {loadModel} = await import('./lib/model.mjs');
  const m = loadModel(path.join(HERE, '..', 'index.html'));
  const row = (date, home, hs, as, away, tournament = 'Friendly') => ({date, home_team:home, away_team:away, home_score:String(hs), away_score:String(as), tournament, city:'', country:home, neutral:'FALSE'});
  m.__rows = [
    row('2006-06-26', 'Switzerland', 0, 0, 'Ukraine', 'FIFA World Cup'), row('2019-06-05', 'Romania', 2, 1, 'Switzerland'), row('2020-09-03', 'Ukraine', 2, 1, 'Switzerland', 'UEFA Nations League'),
    row('2020-11-14', 'Switzerland', 1, 1, 'Spain', 'UEFA Nations League'), row('2020-11-17', 'Switzerland', 3, 0, 'Ukraine', 'UEFA Nations League'),
    row('2021-03-25', 'Bulgaria', 1, 3, 'Switzerland', 'FIFA World Cup qualification'), row('2021-03-28', 'Switzerland', 1, 0, 'Lithuania', 'FIFA World Cup qualification'),
    row('2021-03-31', 'Switzerland', 3, 2, 'Finland'), row('2021-05-30', 'Switzerland', 2, 1, 'United States'), row('2021-06-03', 'Switzerland', 7, 0, 'Liechtenstein'),
    row('2021-06-12', 'Wales', 1, 1, 'Switzerland', 'UEFA Euro'),
    row('2023-09-12', 'Romania', 2, 0, 'Kosovo', 'UEFA Euro qualification'), row('2024-11-15', 'Romania', 3, 0, 'Kosovo', 'UEFA Nations League')];   // the archive now has the awarded 3-0
  const out = (() => { const ctxRows = JSON.stringify(m.__rows);
    m.run(`(() => { const g = 'men', ms = normalize(${ctxRows}, g);
      state.eras[g] = setWeights(ms, g); state.matches[g] = ms; state.bounds[g] = {min:ms[0].ts, max:ms[ms.length - 1].ts};
      state.dataInfo[g] = {source:'build', meta:{}}; state.upstreamNames[g] = 'unavailable'; state.former[g] = buildFormer([]); state.shootouts[g] = new Map(); })()`);
    m.table('men');
    const pairs = m.pairs('men', 1, []);
    const streaks = m.run(`(() => { state.useTableFiles = false; state.recCache = {}; return recordsData('men').streaks.map(s => s.kind + s.n + ' ' + s.nm + ' ' + fmtDate(s.from) + ' ' + fmtDate(s.to)); })()`);
    return {pairs, streaks, going:m.records('men', 5).winRuns}; })();
  const pair = (a, b) => out.pairs.find(P => [P.k1, P.k2].sort().join() === [m.keyOf(a), m.keyOf(b)].sort().join());
  const SU = pair('Switzerland', 'Ukraine'), sw = SU && (SU.k1 === m.keyOf('Switzerland') ? [SU.w1, SU.w2] : [SU.w2, SU.w1]);
  ok(SU && SU.n === 3 && SU.meets.length === 2 && SU.nWo === 1 && SU.nAb === 0 && sw.join() === '1,1' && SU.d === 1 && SU.g1 + SU.g2 === 3 && SU.comp === 3
    && SU.un.length === 1 && SU.un[0].wo && SU.un[0].award.to === 'Switzerland' && SU.un[0].award.score === '3–0',
    'plain head to head: a match awarded without being played is a meeting and a win, with no goals');
  const RK = pair('Romania', 'Kosovo');
  ok(RK && RK.n === 1 && RK.nWo === 0 && RK.nAb === 1 && RK.w1 + RK.w2 === 1 && RK.d === 0 && RK.g1 + RK.g2 === 2 && RK.un[0].ab && !RK.un[0].wo && RK.un[0].award.to === 'Romania',
    'plain head to head: an abandoned match is listed and not counted, even when it was awarded afterwards');
  ok(out.streaks.includes('w6 Switzerland 2020-11-17 2021-06-03') && !out.streaks.some(s => s.startsWith('w5 Switzerland')),
    'Records: a match awarded without being played extends a winning run, as on the team\'s History');
  ok(out.streaks.includes('u8 Switzerland 2020-11-14 2021-06-12'), 'Records: and an unbeaten run');
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'formline-aw-')), {buildPages} = await import('./pages.mjs');
    fs.copyFileSync(path.join(HERE, '..', 'index.html'), path.join(dir, 'index.html')); fs.mkdirSync(path.join(dir, 'data'));
    const S = [], si = v => { let i = S.indexOf(v); if (i < 0){ i = S.length; S.push(v); } return i; }; let prev = 0;
    const compact = {v:1, s:S, so:[], former:[], m:m.__rows.map(r => { const day = Date.parse(r.date + 'T00:00:00Z') / 864e5, d = day - prev; prev = day;
      return [d, si(r.home_team), si(r.away_team), +r.home_score, +r.away_score, si(r.tournament), 0, si(r.city), si(r.country), 0]; })};
    if (compact){ fs.writeFileSync(path.join(dir, 'data', 'men.json'), JSON.stringify(compact)); buildPages(dir, null);
      const read = f => fs.readFileSync(path.join(dir, 'h2h', 'men', f), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      const a = read('switzerland-vs-ukraine.html'), b = read('kosovo-vs-romania.html');
      ok(a.includes('have met 3 times since 2006') && a.includes('3 meetings · 1 awarded without being played') && a.includes('Switzerland v Ukraine 17 Nov 2020 &middot; UEFA Nations League')
        && a.includes('Not played; awarded 3–0 to Switzerland. Not rated') && a.includes('Latest 17 Nov 2020 Switzerland v Ukraine, UEFA Nations League') && a.includes('2020s 2 meetings'),
        'plain head-to-head page: the awarded match is in the totals and in the list, marked');
      ok(b.includes('have met once') && b.includes('1 meeting · 1 abandoned, not counted') && b.includes('Abandoned at this score; later awarded 3–0 to Romania. Not rated') && b.includes('2020s 1 meeting, 1 abandoned'),
        'plain head-to-head page: the abandoned match is listed, marked, and left out of the totals');
      const tp = fs.readFileSync(path.join(dir, 'teams', 'men', 'switzerland.html'), 'utf8');
      ok(/class="tp-logos"/.test(tp) && ['Flag', 'Shirt crest', 'Association', 'UEFA'].every(c => tp.includes('<figcaption>' + c + '</figcaption>')) && /class="badge-missing"/.test(tp),
        'plain team page: the flag, crest, association badge and confederation tiles are all there, a missing badge marked'); }
    else ok(false, 'plain head-to-head page: could not write test data');
    fs.rmSync(dir, {recursive:true, force:true}); }
}
// --- the published folder (build/site.mjs): only what a browser needs, plus the ratings files
{
  const {buildSite, isSiteFile} = await import('./site.mjs');
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'formline-src-')), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'formline-site-')), '_site');
  const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(src, f)), {recursive:true}); fs.writeFileSync(path.join(src, f), t); };
  ['index.html', 'CNAME', 'LICENSE', 'robots.txt', 'data/men.json', 'flags/a.svg', 'teams/men/x.html', 'r/old.json',
   'build/update.mjs', 'build/store/state.json', '.github/workflows/nightly.yml', 'tools/t.py', 'docs/d.md', 'Claude outputs/x.yml', 'README.md', '.gitignore',
   '_precompute/index.json', '_precompute/table-men.json', '_precompute/manifest.json', '_precompute/days/men/2026.json', '_precompute/notes.txt'].forEach(f => put(f, f));
  fs.mkdirSync(out, {recursive:true}); fs.writeFileSync(path.join(out, 'stale.html'), 'x');
  const R = buildSite(src, out, path.join(src, '_precompute'));
  const has = f => fs.existsSync(path.join(out, f));
  ok(['index.html', 'CNAME', 'LICENSE', 'robots.txt', 'data/men.json', 'flags/a.svg', 'teams/men/x.html'].every(has) && R.files === 7 && !has('stale.html'),
    'site folder: the pages, data and pictures are copied, and the folder is emptied first');
  ok(!['build/update.mjs', 'build/store/state.json', '.github/workflows/nightly.yml', 'tools/t.py', 'docs/d.md', 'Claude outputs/x.yml', 'README.md', '.gitignore', '_precompute/index.json', 'r/old.json'].some(has)
    && !isSiteFile('build/precompute.mjs') && isSiteFile('badges/index.json'), 'site folder: build scripts, workflows and working files are left out');
  ok(['r/index.json', 'r/table-men.json', 'r/days/men/2026.json'].every(has) && !has('r/manifest.json') && !has('r/notes.txt') && R.ratings === 3, 'site folder: the ratings files go under r/, without the build\'s own notes');
  /* The published page is switched to read the table file only when both games' files are there. */
  put('index.html', 'a\nconst RATINGS_FILES = false;\nb'); put('_precompute/table-women.json', '{}');
  const R3 = buildSite(src, out, path.join(src, '_precompute'));
  ok(R.reads === false && R3.reads === true && fs.readFileSync(path.join(out, 'index.html'), 'utf8').includes('const RATINGS_FILES = true;') && fs.readFileSync(path.join(src, 'index.html'), 'utf8').includes('const RATINGS_FILES = false;'),
    'site folder: the published page is told to read the table files when both are there; the project\'s own page is not touched');
  /* The site's addresses (5 Dec 2026): a copy of the page under each page's address, with its canonical address, and
     404.html for every other address; the script that sets the base address becomes a plain <base> tag; a resting page
     gets no copy; a page whose address is a file or folder of the site is refused. */
  { const page = '<head>\n<meta charset="UTF-8">\n<script>\n  /* base */\n  if (/^https?:$/.test(location.protocol)) document.write(\'<base href="/">\');\n</script>\n<title>T</title>\n' +
      '<meta property="og:url" content="https://formlinedata.com/">\n</head><script>\nconst PATH_ALIAS = {records:\'all-time-records\'};\nconst PAGE_FILES = [\'rankings\', \'records\', \'simulate\'];\n' +
      "const RESTING = new Set(['simulate']);\n</script>";
    put('index.html', page);
    const RA = buildSite(src, out, path.join(src, '_precompute')), rd = f => fs.readFileSync(path.join(out, f), 'utf8');
    const good = RA.copies.join() === 'rankings,all-time-records' && has('404.html') && !has('simulate.html') && !has('records.html') && rd('rankings.html').includes('<link rel="canonical" href="https://CNAME/rankings">')
      && rd('all-time-records.html').includes('<meta property="og:url" content="https://CNAME/all-time-records">') && /<meta charset="UTF-8">\n<base href="\/">\n<title>/.test(rd('index.html'))
      && !rd('404.html').includes('document.write') && !rd('404.html').includes('canonical') && fs.readFileSync(path.join(src, 'index.html'), 'utf8').includes('document.write');
    let threw = ''; put('index.html', page.replace("'simulate'];", "'simulate', 'flags'];")); try { buildSite(src, out, path.join(src, '_precompute')); } catch(e){ threw = e.message; }
    ok(good && /would take the place of flags/.test(threw),
      'addresses: a copy of the page under each page\'s address with its canonical address, 404.html for the rest, a <base> tag; no copy for a resting page; a clash with a folder refused');
    /* A page file for each team (29 Dec 2026): team/<name>.html from each plain team page, with its own card and canonical
       address, loading the page; a women's team only gets its ?g=women address; /team itself keeps working. */
    put('index.html', page.replace("'simulate'];", "'team', 'simulate'];"));
    const plain = (g, slug, href, title) => put(`teams/${g}/${slug}.html`, `<title>${title}</title><meta name="description" content="D ${slug}"><meta property="og:image" content="https://CNAME/previews/teams/${g}/${slug}.png">` +
      `<a href="../../index.html#/team/${href}">x</a>`);
    plain('men', 'cote-divoire', "C%C3%B4te%20d'Ivoire", "Côte d'Ivoire men's football rating – Formline"); plain('women', 'cote-divoire', "C%C3%B4te%20d'Ivoire?g=women", 'W');
    plain('women', 'froya', 'Fr%C3%B8ya?g=women', 'Frøya'); plain('men', 'bad', '..%2Fx', 'bad');
    const RT = buildSite(src, out, path.join(src, '_precompute')), civ = rd("team/Côte d'Ivoire.html"), fr = rd('team/Frøya.html');
    ok(RT.teams.length === 2 && civ.includes(`<link rel="canonical" href="https://CNAME/team/C%C3%B4te%20d'Ivoire">`) && civ.includes("<title>Côte d'Ivoire men's football rating – Formline</title>")
        && civ.includes('content="https://CNAME/previews/teams/men/cote-divoire.png"') && civ.includes("fetch('/index.html')") && civ.includes('<base href="/">') && !civ.includes('g=women\' + location.hash')
        && fr.includes('href="https://CNAME/team/Fr%C3%B8ya?g=women"') && fr.includes("'g=women' + location.hash") && has('team/index.html') && rd('team/index.html') === rd('team.html') && !fs.existsSync(path.join(out, 'x.html')),
      'addresses: a page file for each team, with the team\'s own title, description, picture and canonical address, that loads the page; women-only teams go to their ?g=women address; /team still opens (' + RT.teams.join(', ') + ')');
    for (const f of ['teams/men/cote-divoire.html', 'teams/women/cote-divoire.html', 'teams/women/froya.html', 'teams/men/bad.html']) fs.rmSync(path.join(src, f));
    /* A page file for each head to head (31 Dec 2026): head-to-head/<A>/<B>.html and the other way round, from each plain
       head-to-head page, with its card and the plain page's order as the canonical address; a women's pair only goes to its
       ?g=women address; a pair both have played gets the men's card; /head-to-head itself keeps working. */
    put('index.html', page.replace("records:'all-time-records'", "records:'all-time-records', h2h:'head-to-head'").replace("'simulate'];", "'h2h', 'simulate'];"));
    const pair = (g, slug, href, title) => put(`h2h/${g}/${slug}.html`, `<title>${title}</title><meta name="description" content="D ${g} ${slug}"><meta property="og:title" content="O ${slug}">` +
      `<meta property="og:image" content="https://CNAME/og.png"><a href="../../index.html#/h2h/${href}">x</a>`);
    pair('men', 'cote-divoire-vs-england', "C%C3%B4te%20d'Ivoire/England?ha=1", 'CIV v ENG'); pair('women', 'cote-divoire-vs-england', "C%C3%B4te%20d'Ivoire/England?ha=1&g=women", 'W');
    pair('women', 'froya-vs-norway', 'Fr%C3%B8ya/Norway?ha=1&g=women', 'FRO v NOR'); pair('men', 'bad-vs-x', '..%2Fx/England?ha=1', 'bad');
    const RH = buildSite(src, out, path.join(src, '_precompute')), ce = rd("head-to-head/Côte d'Ivoire/England.html"), fn = rd('head-to-head/Norway/Frøya.html');
    ok(RH.pairs === 2 && ce === rd("head-to-head/England/Côte d'Ivoire.html") && ce.includes(`<link rel="canonical" href="https://CNAME/head-to-head/C%C3%B4te%20d'Ivoire/England">`)
        && ce.includes('<title>CIV v ENG</title>') && ce.includes('content="D men cote-divoire-vs-england"') && ce.includes('<meta property="og:title" content="O cote-divoire-vs-england">')
        && ce.includes("fetch('/index.html')") && ce.includes('<base href="/">') && !ce.includes("'g=women' + location.hash")
        && fn.includes('href="https://CNAME/head-to-head/Fr%C3%B8ya/Norway?g=women"') && fn.includes("'g=women' + location.hash") && has('head-to-head/Frøya/Norway.html')
        && rd('head-to-head/index.html') === rd('head-to-head.html') && !has('head-to-head/England/x.html') && !has('x/England.html')
        && rd('head-to-head/England.html') === rd('head-to-head/England/index.html') && rd('head-to-head/England.html').includes('<title>England head to head – Formline</title>')
        && rd('head-to-head/England.html').includes('<link rel="canonical" href="https://CNAME/head-to-head/England">') && rd('head-to-head/Frøya.html').includes('href="https://CNAME/head-to-head/Fr%C3%B8ya?g=women"')
        && rd("head-to-head/Côte d'Ivoire.html").includes(`href="https://CNAME/head-to-head/C%C3%B4te%20d'Ivoire"`) && !has('head-to-head/x.html') && !has('head-to-head/...html'),
      'addresses: a page file for each head to head, both ways round, with the plain page\'s card and order as the canonical address; women-only pairs go to their ?g=women address; each team alone has a card too; /head-to-head still opens');
    for (const f of ['h2h/men/cote-divoire-vs-england.html', 'h2h/women/cote-divoire-vs-england.html', 'h2h/women/froya-vs-norway.html', 'h2h/men/bad-vs-x.html']) fs.rmSync(path.join(src, f));
    put('index.html', 'a\nconst RATINGS_FILES = false;\nb'); }
  /* The last stage of keeping the method private: the published page without the rating engine. The marked parts are
     cut out, the notes left for that case become code or words, the switch reads false, the script's comments go, and
     a page that would still use a cut name is refused. */
  { const {stripEngine} = await import('./site.mjs');
    const page = ['<html><script>var theme = 1;</script>', '<p><!--ENGINE<-->old words<!--ENGINE>--><!--ENGINE-OFF:new words:ENGINE-OFF--></p>', '<script>', 'const RATINGS_FILES = false;', 'const ENGINE = true;',
      '/*ENGINE<*/', '/* how a rating moves */', 'function secretStep(a){ return a + 1; }', '/*>ENGINE*/', '/* a note about the method */', 'function table(){', '  /*ENGINE<*/ return secretStep(1); /*>ENGINE*/',
      '  return null;   // without the engine', '}', '/*ENGINE-OFF: const gone = true; :ENGINE-OFF*/', "const url = 'https://example.org/a';   // where it lives", '</script></html>'].join('\n');
    const S = stripEngine(page);
    ok(S.regions === 3 && S.left.length === 0 && S.names.join() === 'secretStep' && S.comments === 3 && !/secretStep|how a rating moves|a note about the method|old words|without the engine|where it lives/.test(S.html)
      && S.html.includes('const ENGINE = false;') && S.html.includes('const gone = true;') && S.html.includes('new words') && S.html.includes("const url = 'https://example.org/a';") && S.html.includes('var theme = 1;'),
      'engine off the page: the marked parts and the script\'s comments are cut out, the notes for that case are put in, and the rest is left as it was');
    const used = stripEngine(page.replace('return null;   // without the engine', 'return secretStep(2);'));
    const refuses = bad => { try { stripEngine(bad); return false; } catch(e){ return true; } };
    const orphan = stripEngine(page.replace('function table(){', 'const STEP_SIZE = 1;\nfunction table(){').replace('return a + 1;', 'return a + STEP_SIZE;'));
    ok(S.orphans.length === 0 && orphan.orphans.join() === 'STEP_SIZE' && orphan.left.length === 0 && orphan.html.includes('const STEP_SIZE = 1;'),
      'engine off the page: a setting left on the page that only the cut parts used is reported');
    ok(used.left.join() === 'secretStep' && refuses(page.replace('/*>ENGINE*/\n/* a note', '/* a note')) && refuses(page.replace('const ENGINE = true;', '')) && refuses(page.replace('function table(){', 'function table({')),
      'engine off the page: a page that still uses a cut name is reported, and one with a mark missing, no switch, or a script that no longer parses is refused');
    put('index.html', page);
    const R4 = buildSite(src, out, path.join(src, '_precompute'), undefined, true), html4 = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
    let threw4 = false; put('index.html', page.replace('return null;   // without the engine', 'return secretStep(2);')); try { buildSite(src, out, path.join(src, '_precompute'), undefined, true); } catch(e){ threw4 = /still refers/.test(e.message); }
    put('index.html', page);
    const R5 = buildSite(src, out, path.join(src, '_precompute'), undefined, false);
    ok(R4.stripped && R4.stripped.regions === 3 && html4.includes('const RATINGS_FILES = true;') && html4.includes('const ENGINE = false;') && !html4.includes('secretStep') && threw4 && R5.stripped === null && fs.readFileSync(path.join(out, 'index.html'), 'utf8').includes('function secretStep')
      && fs.readFileSync(path.join(src, 'index.html'), 'utf8') === page,
      'engine off the page: the site builder cuts it out when asked (and only then), refuses a page that would break, and never touches the project\'s own page');
    /* the real page's addresses: its base-address script is found, and no page's address is a file or folder of the site */
    { const {BASE_JS} = await import('./site.mjs'), {siteRoutes} = await import('./lib/routes.mjs'), {trackedFiles: tf} = await import('./site.mjs');
      const real0 = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), SRt = siteRoutes(path.join(HERE, '..')), top = new Set(tf(path.join(HERE, '..')).map(f => f.split('/')[0]));
      const clash = SRt.pages.map(SRt.pathOf).filter(p => top.has(p) || top.has(p + '.html'));
      ok(BASE_JS.test(real0) && real0.indexOf('document.write(\'<base') < real0.indexOf('href="apple-touch-icon.png"') && SRt.live.includes('rankings') && SRt.pathOf('records') === 'all-time-records'
        && SRt.pathOf('h2h') === 'head-to-head' && SRt.live.includes('simulate') && SRt.live.includes('h2h') && SRt.live.includes('predict') && SRt.live.includes('widgets') && clash.length === 0,
        'addresses: the real page sets its base address before any file it loads, and no page\'s address clashes with the site\'s files' + (clash.length ? ' (' + clash.join(', ') + ')' : '')); }
    /* the real page: everything the cut removes is unused by what is left, and the engine's own names are gone */
    const real = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), SR = stripEngine(real);
    ok(!real.includes('<!-->') && real.split('<!--ENGINE<-->').length === real.split('<!--ENGINE>-->').length && refuses(page.replace('<!--ENGINE>-->', '<!-->ENGINE-->')),
      'engine off the page: the marks in the page\'s own HTML are whole comments, so none of them shows as text on the page');
    ok(SR.orphans.length === 0 && !/FRIENDLY_ERAS|PREMIER_WORLD|WOMEN_SENIOR_GAMES|WOMEN_GAMES_K|PREMIER_K/.test(SR.html),
      'engine off the page: nothing that only the engine used is left behind on the real page' + (SR.orphans.length ? ' (left behind: ' + SR.orphans.join(', ') + ')' : ''));
    ok(SR.regions > 60 && SR.left.length === 0 && SR.names.includes('applyMatch') && SR.names.includes('runWindow') && SR.names.includes('computeRatings') && SR.names.includes('setWeights')
      && !/applyMatch|runWindow|computeRatings|glickoUpdate|windowKernel|setWeights|friendlyK|viewWhatIf\b/.test(SR.html) && SR.html.includes('const ENGINE = false;') && real.includes('const ENGINE = true;') && SR.comments > 400,
      'engine off the page: cut from the real page, nothing left refers to the engine (' + SR.regions + ' parts, ' + SR.names.length + ' functions and settings, ' + SR.comments + ' comments)' + (SR.left.length ? ' (still used: ' + SR.left.join(', ') + ')' : ''));
  }
  fs.rmSync(path.join(src, '_precompute', 'index.json'));
  const R2 = buildSite(src, out, path.join(src, '_precompute'));
  ok(R2.ratings === 0 && !has('r') && has('index.html'), 'site folder: a ratings set without its index is left out whole');
  let threw = false; try { buildSite(src, out, null, ['data/men.json']); } catch (e){ threw = true; }
  ok(threw, 'site folder: refuses to publish without index.html');
}
// --- static team pages
{
  const {slugify, buildPages} = await import('./pages.mjs');
  ok(slugify("Côte d'Ivoire") === 'cote-d-ivoire' && slugify('Hong Kong, China') === 'hong-kong-china', 'page names made safe');
  fs.copyFileSync(path.join(HERE, '..', 'index.html'), path.join(root, 'index.html'));
  const n = buildPages(root, 'https://example.github.io/formline/');
  ok(n.men > 0 && fs.existsSync(path.join(root, 'teams', 'index.html')), 'team pages and index written');
  const any = fs.readdirSync(path.join(root, 'teams', 'men'))[0], html = fs.readFileSync(path.join(root, 'teams', 'men', any), 'utf8');
  ok(/<title>.+ men's football rating – Formline<\/title>/.test(html) && html.includes('Open the full team page'), 'team page has a title and a link to the site');
  ok(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').includes('https://example.github.io/formline/teams/men/'), 'sitemap lists the pages');
  ok(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8').includes('Sitemap: https://example.github.io/formline/sitemap.xml'), 'robots.txt points to the sitemap');
  ok(['matches/index.html', 'h2h/index.html', 'pages.css'].every(f => fs.existsSync(path.join(root, f))), 'match and head-to-head index pages and the shared stylesheet written');
  const h2hDir = path.join(root, 'h2h', 'men'), h2hs = fs.existsSync(h2hDir) ? fs.readdirSync(h2hDir) : [];
  ok(h2hs.every(f => /^[a-z0-9-]+-vs-[a-z0-9-]+\.html$/.test(f)) && h2hs.every(f => /head to head: (the only meeting|all \d+ results) \| Formline/.test(fs.readFileSync(path.join(h2hDir, f), 'utf8'))),
    'head-to-head pages are named a-vs-b and titled with the meeting count');
  /* Match pages, round 2 (Desktop A / Phone A, 4 Dec 2026): the site's font and header, a scoreboard with both flags, the
     prediction as one bar, the two teams side by side with their flags, past meetings lined up with flags of the day. */
  { const fxF = path.join(root, 'data', 'fixtures.json'), fx0 = fs.readFileSync(fxF, 'utf8'), FX = JSON.parse(fx0);
    const soon = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
    (FX.men = FX.men || []).push({date:soon, home:'Brazil', away:'Argentina', tournament:'Friendly', country:'Brazil', neutral:false});
    fs.writeFileSync(fxF, JSON.stringify(FX)); buildPages(root, 'https://example.github.io/formline/'); fs.writeFileSync(fxF, fx0);
    const mDirs = ['men', 'women'].map(g => path.join(root, 'matches', g)).filter(d => fs.existsSync(d));
    const mFiles = mDirs.flatMap(d => fs.readdirSync(d).map(f => path.join(d, f)));
    const src = fs.readFileSync(path.join(HERE, 'pages.mjs'), 'utf8');
    const okPage = f => { const h = fs.readFileSync(f, 'utf8');
      return h.includes('<body class="mp">') && h.includes('href="../../vendor/fonts.css"') && /<header class="mp-top">/.test(h) && /<h1 class="sb-row sb-names">/.test(h) &&
        /<div class="sb-row sb-flags" aria-hidden="true"><span><img src="\.\.\/\.\.\/flags\/h48\//.test(h) && /class="meter"/.test(h) && !/\bSept\b/.test(h) &&
        (!/class="cmp"/.test(h) || /<span class="cmp-t">[^\n]*<img src="\.\.\/\.\.\/flags\/h16\//.test(h)); };
    ok(/const MON = \['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'\];/.test(src) && /homeWon = m\.r !== 0 && \(m\.r > 0\) === homeIsK1/.test(src) &&
       /flagTag = \(f, big\) => f && !f\.blur/.test(src) && mFiles.length > 0 && mFiles.every(okPage) && mFiles.some(f => /brazil-vs-argentina/.test(f)),
      'match pages: the site\'s font and header, a scoreboard with both flags, the prediction bar, the two teams with their flags, meetings with the winner first and the flag of the day (blurred flags left out), months as Sep (' + mFiles.length + ' pages)'); }
  { const tok = (/analytics: '([^']*)'/.exec(fs.readFileSync(path.join(root, 'index.html'), 'utf8')) || [])[1] || '';
    ok(tok ? html.includes(`"token":"${tok}"`) : !html.includes('cloudflareinsights'), 'static pages carry the visit counter exactly when SITE.analytics has a token'); }
  // link-preview pictures
  const {PREVIEW_SPECS} = await import('./pages.mjs');
  const specs = JSON.parse(fs.readFileSync(PREVIEW_SPECS, 'utf8')), teamSpec = specs.find(x => x.file === 'previews/teams/men/' + any.replace('.html', '.png'));
  ok(teamSpec && teamSpec.data.kind === 'team' && /^[0-9a-f]{10}$/.test(teamSpec.hash) && html.includes('content="https://example.github.io/formline/og.png"') && html.includes('summary_large_image'),
    'each team page asks for a preview picture and uses the site card until it is drawn');
  fs.mkdirSync(path.join(root, path.dirname(teamSpec.file)), {recursive:true}); fs.writeFileSync(path.join(root, teamSpec.file), 'png');
  fs.writeFileSync(path.join(root, 'previews', 'index.json'), JSON.stringify({[teamSpec.file]:teamSpec.hash}));
  buildPages(root, 'https://example.github.io/formline/');
  ok(fs.readFileSync(path.join(root, 'teams', 'men', any), 'utf8').includes(`content="https://example.github.io/formline/${teamSpec.file}?v=${teamSpec.hash}"`), 'a drawn picture becomes the page preview, with its hash in the address');
  const sims = fs.existsSync(path.join(root, 'sim')) ? fs.readdirSync(path.join(root, 'sim')) : [];
  const simRests = (await import('./lib/resting.mjs')).isResting('simulate');
  ok(sims.length === n.sim && sims.every(f => { const h = fs.readFileSync(path.join(root, 'sim', f), 'utf8');
    return /<title>.+(predictions: chances of|who the model backed going in)/.test(h) && (simRests ? !h.includes('#/simulate') && !h.includes('open=1') && h.includes('href="../competitions"')
      : h.includes('open=1') && h.includes('#/simulate?t=' + f.replace('.html', ''))); }),
    simRests ? 'each Simulator tournament has a page, and while the Simulator rests it links to Competitions instead' : 'each Simulator tournament has a page that hands shared scenarios on to the Simulator');
  ok(['men', 'women'].every(g => ['biggest-upsets', 'biggest-wins', 'longest-runs', 'best-ever-teams', 'fifa-ranking-vs-formline'].every(f => fs.existsSync(path.join(root, 'records', g, f + '.html'))))
    && fs.existsSync(path.join(root, 'records', 'index.html')), 'record pages written for men and women, with an index');
  { const {recapWindows} = await import('./pages.mjs');
    const e = (d, hit) => ({g:'men', date:d, home:'A', away:'B', tournament:'Friendly', p:[0.5, 0.3, 0.2], result:hit ? [1, 0] : [0, 1], outcome:hit ? 0 : 2, hit, brier:0.3});
    const list = [...['2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-18'].map((d, i) => e(d, i % 3 > 0)), e('2026-12-20', true)];
    const W = recapWindows(list, {men:[]}), W2 = recapWindows(list, {men:[{date:'2026-11-20'}]});
    ok(W.length === 1 && W[0].slug === 'november-2026' && W[0].list.length === 8 && !W[0].open && W2[0].open, 'window recaps group matches less than 10 days apart, need 8 scored, and say "so far" while the window is on'); }
  const {tierColours} = await import('./previews.mjs');
  ok(Object.keys(tierColours(fs.readFileSync(path.join(root, 'index.html'), 'utf8'))).length >= 15, 'preview pictures read the 15 tier colours from the site');
  fs.rmSync(path.join(root, 'previews'), {recursive:true, force:true});
}
// --- IndexNow: tell Bing which pages changed
{
  const X = await import('./indexnow.mjs');
  const base = 'https://example.github.io/formline/', K = '0123456789abcdef0123456789abcdef';
  ok(X.findKey(root) === null, 'IndexNow: no key file, no key');
  fs.writeFileSync(path.join(root, 'ffffffffffffffffffffffffffffffff.txt'), 'something else');
  fs.writeFileSync(path.join(root, K + '.txt'), K + '\n');
  ok(X.findKey(root) === K, 'IndexNow: key read from the file whose contents match its name');
  const listed = X.sitemapUrls(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'));
  const page = [...listed].find(u => u.includes('/teams/men/')), rel = page.slice(base.length);
  const urls = X.urlsFor([rel, 'data/men.json', 'build/store/state.json', 'teams/men/not-a-team.html', 'og.png', ''], base, listed);
  ok(urls.length === 2 && urls.includes(page) && urls.includes(base), 'IndexNow: changed team page and home page (from its data), nothing outside the sitemap');
  ok(X.urlsFor(['build/store/state.json'], base, listed).length === 0, 'IndexNow: data-only store changes send nothing');
  const sent = [], files = new Map([[base + K + '.txt', K + '\n'], [page, fs.readFileSync(path.join(root, rel), 'utf8')]]);
  let stale = 2;   // the site serves the old page twice before the deploy lands
  const fake = async (url, opt = {}) => {
    if (opt.method === 'POST'){ sent.push({url, body:JSON.parse(opt.body)}); return {status:200}; }
    const u = url.replace(/[?&]v=\d+$/, '');
    if (u === page && stale-- > 0) return {ok:true, text:async () => 'old'};
    return files.has(u) ? {ok:true, text:async () => files.get(u)} : {ok:false, text:async () => ''};
  };
  const quiet = () => {};
  const r = await X.run(root, {files:[rel, 'data/men.json'], repo:'example/formline', fetchImpl:fake, tries:5, pause:0, log:quiet});
  ok(r.sent === 2 && r.live === true && stale < 0, 'IndexNow: waits for the new page to be live, then sends');
  const b = sent[0] && sent[0].body;
  ok(sent.length === 1 && sent[0].url === X.ENDPOINT && b.host === 'example.github.io' && b.key === K && b.keyLocation === base + K + '.txt' && b.urlList.length === 2,
    'IndexNow: one request with host, key, key file address and the pages');
  const r2 = await X.run(root, {files:['build/store/state.json'], repo:'example/formline', fetchImpl:fake, tries:1, pause:0, log:quiet});
  ok(r2.sent === 0 && sent.length === 1, 'IndexNow: nothing changed, nothing sent');
  const r3 = await X.run(root, {files:[rel], repo:'example/formline', fetchImpl:async (u, o = {}) => o.method === 'POST' ? (sent.push(1), {status:202}) : {ok:false, text:async () => ''}, tries:2, pause:0, log:quiet});
  ok(r3.sent === 1 && r3.live === false && sent.length === 2, 'IndexNow: site not updated in time, still sends');
  fs.rmSync(path.join(root, K + '.txt')); fs.rmSync(path.join(root, 'ffffffffffffffffffffffffffffffff.txt'));
}
// --- local copies of outside files, and saved Wikipedia images
{
  const {rewriteHtml, localiseFontCss, LIBS, FONT_CSS} = await import('./vendor.mjs');
  const page = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link href="' + FONT_CSS + '" rel="stylesheet">\n<script src="' + LIBS[1].url + '"></script>';
  ok(rewriteHtml(page, new Set()) === page, 'page untouched while no local copies exist');
  const done = rewriteHtml(page, new Set([LIBS[1].file, 'fonts.css']));
  ok(done.includes('src="vendor/' + LIBS[1].file + '"') && done.includes('href="vendor/fonts.css"') && !done.includes('preconnect'), 'page points at local copies once they exist');
  const f = localiseFontCss('@font-face{src:url(https://fonts.gstatic.com/s/archivo/v1/a.woff2) format("woff2")}');
  ok(f.files.length === 1 && f.css.includes('url(fonts/archivo-1.woff2)'), 'font CSS rewritten to local files');
  const {fillWikiImages, fileFor} = await import('./wiki-images.mjs');
  const {loadModel} = await import('./lib/model.mjs');
  const model = loadModel(path.join(root, 'index.html'));
  for (const g of ['men', 'women']){ const p = path.join(root, 'data', g + '.json'); if (fs.existsSync(p)) model.load(g, JSON.parse(fs.readFileSync(p, 'utf8'))); }
  { /* Stage 2 of keeping the method private: the build's own tables are the ones the page works out. */
    const {precompute} = await import('./precompute.mjs');
    if (fs.existsSync(path.join(root, 'data', 'women.json'))){
      const P = precompute(model, 'women', 2024), T = model.table('women'), byKey = new Map(P.latest.rows.map(r => [r.key, r]));
      ok(P.latest.asOf === T.asOf && T.rows.every(r => { const x = byKey.get(r.key); return x && Math.round(x.rating) === r.rating && (x.rank || null) === (r.rank || null); }),
        'precompute: today\'s table matches the one the site works out, team by team');
      const last = P.months.tables[P.months.tables.length - 1], stamp = P.months.stamps[P.months.stamps.length - 1];
      const direct = model.run(`(() => { const [y, m] = ${JSON.stringify(stamp)}.split('-').map(Number); state.asOf = Date.UTC(y, m, 0); state.cache = {key:null}; const c = getRatings();
        const out = c.all.filter(r => !r.island).map(r => [r.key, Math.round(r.rating * 10) / 10, r.rank || 0]); state.asOf = state.bounds.women.max; state.cache = {key:null}; return out; })()`);
      ok(P.months.stamps[0] >= '2024-01' && P.months.stamps.length === P.months.tables.length && last.length === direct.length && direct.every(([k, r, rk]) => { const row = last.find(x => P.months.teams[x[0]] === k); return row && Math.round(row[1] * 10) / 10 === r && row[3] === rk; }),
        'precompute: a month-end table matches the site\'s table for that date');
      /* A table after every match day, and every match as published: both equal what the page itself shows. */
      const {dayTables, matchLedger, inputPrint, modelPrint} = await import('./precompute.mjs');
      const Y = +T.asOf.slice(0, 4), D = dayTables(model, 'women', Y, false), A = dayTables(model, 'women', Y, true), L = matchLedger(model, 'women', Y);
      const day = D.days[D.days.length - 1], want = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.asOf = Date.parse(${JSON.stringify(day)} + 'T00:00:00Z'); state.cache = {key:null};
        const c = getRatings(), out = {t:c.all.filter(r => !r.island).map(r => [r.key, Math.round(r.rating * 10) / 10, r.rank || 0])};
        state.asOf = state.bounds.women.max; state.cache = {key:null};
        const k = getRatings().all[0].key, h = publishedHistory(k).filter(x => x.published); out.k = k; out.h = h.slice(-1).map(x => [fmtDate(x.ts), Math.round(x.pre * 10) / 10, Math.round(x.rating * 10) / 10])[0] || null; return out; })()`);
      const lastT = D.tables[D.tables.length - 1];
      ok(D.days.length > 0 && D.days.length === D.tables.length && want.t.every(([k, r, rk]) => { const row = lastT.find(x => D.teams[x[0]] === k); return row && Math.round(row[1] * 10) / 10 === r && row[3] === rk; }),
        'precompute: the table after a match day matches the site\'s table for that day');
      ok(A.window === 'all' && A.days.length > 0 && L.rows.every(r => A.days.includes(r[0]) && D.days.includes(r[0])) && A.tables.length === A.days.length, 'precompute: the all-time tables and the usual ones both cover every match day');
      const mine = want.h ? L.rows.filter(r => r[0] === want.h[0] && (L.teams[r[1]] === want.k || L.teams[r[2]] === want.k))[0] : null;
      ok(!want.h || (mine && (L.teams[mine[1]] === want.k ? Math.round(mine[5] * 10) / 10 === want.h[1] && Math.round(mine[7] * 10) / 10 === want.h[2] : Math.round(mine[6] * 10) / 10 === want.h[1] && Math.round(mine[8] * 10) / 10 === want.h[2])),   // the file keeps two decimal places
        'precompute: a match\'s ratings before and after equal the ones the team page shows');
      ok(inputPrint(model, 'women', Y, false) === inputPrint(model, 'women', Y, false) && inputPrint(model, 'women', Y, true) !== '' && modelPrint(model) === modelPrint(model),
        'precompute: the same data and model give the same prints, so unchanged years are skipped');
      /* Stage 3, past dates: the table the page rebuilds from a match-day file equals the one it works out, to the
         file's one decimal place; a date between two match days gets the earlier day's table; today is never taken
         from a match-day file; a file that does not fit the match list is refused. */
      { const {dayCheck} = await import('./precompute.mjs');
        const D2 = JSON.parse(JSON.stringify(D)), mid = Math.max(0, D2.days.length - 2), prev = [Y - 1, Y - 2].map(y => JSON.parse(JSON.stringify(dayTables(model, 'women', y, false))));
        const dc = dayCheck(model, 'women', D2, mid, 0, prev);
        ok(D2.v === 6 && D2.gaps.length === D2.days.length && D2.days.length >= 2 && dc.n > 50 && dc.bad.length === 0 && dc.tierDiffs === 0, 'past dates: a table rebuilt from the match-day file equals the page\'s own' + (dc.bad.length ? ' (' + dc.bad[0] + ')' : ''));
        const gap = D2.days.findIndex((d, k) => k < D2.days.length - 1 && Date.parse(D2.days[k + 1]) - Date.parse(d) > 2 * 86400000);
        const sh = gap >= 0 ? dayCheck(model, 'women', D2, gap, 1, prev) : null;
        const steps = D2.days.slice(1).map((d, k) => (Date.parse(d) - Date.parse(D2.days[k])) / 86400000);
        const between = D2.gaps.reduce((a, G) => a + G.length, 0), span = Math.round((Date.parse(D2.days[D2.days.length - 1]) - Date.parse(D2.days[0])) / 86400000) + 1;
        ok((!sh || sh.bad.length === 0) && steps.every(x => x >= 1 && x <= 7) && between > 0 && D2.days.length + between >= span && D2.gaps.every(G => G.every(x => x.length === 6)), 'past dates: the file has a full table at least every week and every day in between has its own figures (' + between + ' such days); a date between two full tables shows exactly the table worked out for that date, to the file\'s two decimal places' + (sh && sh.bad.length ? ' (' + sh.bad[0] + ')' : ''));
        const today = dayCheck(model, 'women', D2, D2.days.length - 1, 0, prev);
        const short = JSON.parse(JSON.stringify(D2)); short.tables[mid] = short.tables[mid].slice(1);
        ok(today.bad[0] === 'the page did not use the file' && dayCheck(model, 'women', short, mid, 0, prev).bad[0] === 'the page did not use the file' && dayCheck(model, 'women', D2, mid).bad[0] === 'the page did not use the file',
          'past dates: today\'s table never comes from a day file; a file that does not fit the match list is refused; without the year before\'s file the page works the table out');
      }
      /* Stage 3, a table on a past date for the pages that only read published numbers (seeding, Confederations, the
         early-years example): from the match-day file when asked for and in hand, worked out otherwise. */
      { const D3 = JSON.parse(JSON.stringify(D)), day = D3.days[Math.max(0, D3.days.length - 2)];
        model.run(`__d3 = ${JSON.stringify(JSON.stringify(D3))}`);
        const got = model.run(`(() => { state.gender = 'women'; const F = JSON.parse(__d3), ts = Date.parse(${JSON.stringify(day)} + 'T12:00:00Z'), out = {};
          const ask = lite => atDefaults(c => [!!c.lite, c.all.length, c.day || null], ts, lite);
          state.useTableFiles = true; state.dayFiles = {['women|' + F.year]:F}; out.file = ask(true); out.notAsked = ask(false);
          state.dayFiles = {}; out.noFile = ask(true); state.useTableFiles = false; state.dayFiles = {['women|' + F.year]:F}; out.off = ask(true);
          state.dayFiles = {}; state.asOf = state.bounds.women.max; state.cache = {key:null}; return out; })()`);
        ok(D3.days.length >= 2 && got.file[0] === true && got.file[2] === day && got.file[1] === got.notAsked[1] && !got.notAsked[0] && !got.noFile[0] && !got.off[0],
          'past dates: a page that reads only published numbers gets the match-day file\'s table; others, and a missing file, get the worked-out one ' + JSON.stringify(got));
        const {confYear} = await import('./precompute.mjs'), cy = confYear(model, 'women', Y - 1);
        ok(cy && typeof cy === 'object' && Object.values(cy).every(v => typeof v.level === 'number' && typeof v.top10 === 'number'), 'precompute: a year end\'s confederation figures are written for the history chart'); }
      /* Stage 3, team pages: each side of each match read from the year's file equals what the page works out (ratings to
         one decimal place, ranks exactly), and a changed number is caught. */
      { const {ledgerCheck} = await import('./precompute.mjs');
        const L2 = JSON.parse(JSON.stringify(L)), lc = ledgerCheck(model, 'women', L2);
        const bent = JSON.parse(JSON.stringify(L2)); if (bent.rows[0]) bent.rows[0][7] += 1;
        ok(L2.v === 2 && L2.rows.length > 0 && L2.rows[0].length === 28 && lc.sides > 0 && lc.bad.length === 0 && ledgerCheck(model, 'women', bent).bad.length > 0,
          'team pages: a match\'s published ratings and ranks read from the year file equal the page\'s own' + (lc.bad.length ? ' (' + lc.bad[0] + ')' : ''));
        /* Each side's closing figures for the day (what a chart on a past date draws for a match day) equal the ones
           from a run of the window to that day; a changed one is caught. */
        const bent2 = JSON.parse(JSON.stringify(L2)); for (const r of bent2.rows) r[20] += 3;
        ok(lc.closes > 0 && ledgerCheck(model, 'women', bent2).bad.some(x => x.includes('closing')),
          'team pages: a match day\'s closing rating, band and ranks in the year file equal the chart\'s own (' + lc.closes + ' sides tried)');
        /* Old ranks follow the visitor's filter (Seb, 12 Nov 2026): a year's ranks file holds each match's ranks under
           every band limit and both rank orders, equal to the page's own working; a changed one is caught; the page
           reads it only for a listed band limit and when the file is in hand. */
        const RK = JSON.parse(JSON.stringify({v:1, year:L2.year, rows:L.ranks})), lr = ledgerCheck(model, 'women', L2, RK);
        const bentR = JSON.parse(JSON.stringify(RK)); for (const r of bentR.rows) for (let k = 0; k < r.length; k++) if (r[k]) r[k] += 1;
        ok(RK.rows.length === L2.rows.length && RK.rows[0].length === 120 && lr.rankN > 0 && lr.bad.length === 0 && ledgerCheck(model, 'women', L2, bentR).bad.some(x => x.includes('rank')),
          'old ranks: each match\'s ranks under every band limit and both rank orders, read from the year\'s ranks file, equal the page\'s own (' + lr.rankN + ' ranks)' + (lr.bad.length ? ' (' + lr.bad[0] + ')' : ''));
        model.run(`__lk = ${JSON.stringify(JSON.stringify({L:L2, R:RK}))}`);
        const orr = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames;
          state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds.women.max; state.cache = {key:null};
          const X = JSON.parse(__lk), Y = X.L.year, F = ledgerIndex(X.L), r0 = X.L.rows[0], ts = Date.parse(r0[0] + 'T00:00:00Z'), key = X.L.teams[r0[1]], out = {};
          let runs = 0; const rw = runWindow; runWindow = function(){ runs++; return rw.apply(this, arguments); };
          try {
            state.useTableFiles = true; state.ledgerFiles = {['women|' + Y]:F}; state.rankFiles = {['women|' + Y]:X.R}; pubCache.key = null;
            state.maxBand = 0; state.rankBy = 'lower'; const a = rankAfter({}, key, ts, false), bi = BAND_OPTIONS.indexOf(0), o = (bi * 2 + 1) * 8;
            out.read = !!a && a.rank === X.R.rows[0][o] && a.of === X.R.rows[0][o + 1] && runs === 0;
            const c = ledgerClose(key, ts); out.close = !!c && c[1] === r0[20] && c[3] === X.R.rows[0][96 + bi * 4] && runs === 0;
            state.maxBand = 175; state.rankBy = 'rating'; runs = 0; rankAfter({}, key, ts, false); out.odd = runs > 0 && ledgerClose(key, ts) === null;
            state.maxBand = 400; state.rankFiles = {}; runs = 0; pubCache.key = null; rankAfter({}, key, ts, false); out.missing = runs > 0;
          } finally { runWindow = rw; }
          state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.useTableFiles = false; state.ledgerFiles = {}; state.rankFiles = {}; state.cache = {key:null}; pubCache.key = null;
          return out; })()`);
        ok(orr.read && orr.close && orr.odd && orr.missing, 'old ranks: under another band limit or rank order the page reads a match\'s ranks from the ranks file without the model; an unlisted band limit or a missing file is worked out on the page ' + JSON.stringify(orr)); }
      /* A team's cluster (Seb, 8 Dec 2026): the teams Formline cannot tell apart from it (less than TIER_P sure either
         way, each pair judged as a forecast judges it), itself included; none for an unranked team. */
      { const cl = model.run(`(() => { const out = {n:0, bad:0, none:true};
          for (const limit of [DEFAULTS.maxBand, 0]) for (const g of ['men', 'women']){ if (!state.matches[g]) continue; state.gender = g; state.asOf = state.bounds[g].max; state.maxBand = limit; state.cache = {key:null};   // also with every team ranked: the small test archive ranks no one inside the usual limit
            const c = getRatings();
            const lvl = (a, b) => { const x = matchRd(a, b), y = matchRd(b, a), p = normCdf((a.rating - b.rating)/Math.sqrt(x*x + y*y)); return p > 1 - TIER_P && p < TIER_P; };
            c.table.forEach(r => { const K = clusterOf(c, r), want = c.table.filter(x => x === r || lvl(r, x)); out.n++;
              if (!K || !K.rows.includes(r) || K.rows.map(x => x.key).join() !== want.map(x => x.key).join() || K.lo !== Math.min(...want.map(x => x.rank)) || K.hi !== Math.max(...want.map(x => x.rank))) out.bad++; });
            c.provisional.forEach(r => { if (clusterOf(c, r) !== null) out.none = false; }); }
          state.gender = 'women'; state.asOf = state.bounds.women.max; state.maxBand = DEFAULTS.maxBand; state.cache = {key:null};
          return out; })()`);
        ok(cl.bad === 0 && cl.none && cl.n > 0, 'cluster: every ranked team\'s cluster is the teams Formline is less than ' + 80 + '% sure either way about, itself included (' + cl.n + ' teams); none for an unranked team'); }
      /* The confederation cluster: always the world cluster's teams from that confederation, with places counted there
         (Seb, 8 Dec 2026: France's world cluster had Belgium and its UEFA cluster did not); and the world's likely ranks
         are what they were before the working was shared. */
      { const cc = model.run(`(() => { const out = {n:0, bad:0, none:true, confs:0, same:true};
          for (const limit of [DEFAULTS.maxBand, 0]) for (const g of ['men', 'women']){ if (!state.matches[g]) continue; state.gender = g; state.asOf = state.bounds[g].max; state.maxBand = limit; state.cache = {key:null};   // the small test archive ranks no one inside the usual limit, so also with every team ranked
            const c = getRatings(), W = rankRanges(c), again = rangesOf(c.table, r => r.rd);
            c.table.forEach(r => { const a = W.get(r.key), b = again.get(r.key); if (a.mid.join() !== b.mid.join() || a.wide.join() !== b.wide.join()) out.same = false; });
            for (const conf of new Set(c.table.map(r => r.conf))){ const list = c.table.filter(r => r.conf === conf).sort((a, b) => a.rank - b.rank); out.confs++;
              list.forEach((r, i) => { const K = clusterOf(c, r, 'conf'), Wd = clusterOf(c, r), me = i + 1; out.n++;
                if (!K || !K.conf || K.of !== list.length || !K.rows.includes(r) || K.rows.map(x => x.key).join() !== Wd.rows.filter(x => x.conf === conf).map(x => x.key).join()
                  || K.rows.some(x => x.conf !== conf) || K.pos(r) !== me || K.lo !== Math.min(...K.rows.map(K.pos)) || K.hi !== Math.max(...K.rows.map(K.pos))) out.bad++; }); }
            c.provisional.forEach(r => { if (clusterOf(c, r, 'conf') !== null) out.none = false; }); }
          state.gender = 'women'; state.asOf = state.bounds.women.max; state.maxBand = DEFAULTS.maxBand; state.cache = {key:null};
          return out; })()`);
        ok(cc.bad === 0 && cc.none && cc.same && cc.confs >= 2, 'cluster: a team\'s confederation cluster is its world cluster\'s teams from that confederation, places counted there (' + cc.n + ' teams, ' + cc.confs + ' confederation tables); none for an unranked team; the world\'s likely ranks are unchanged'); }
      /* Tier lines (Seb, 8 Dec 2026): a tier reaches no further than the last team Formline is not TIER_P sure its
         leader beats, and the line sits in the widest gap between neighbours among the teams it is at least TIER_ZONE
         sure about, so two level teams are never split. */
      { const tl = model.run(`(() => { const out = {lines:0, bad:0, seb:false};
          const check = (rows, rOf, rdOf) => { const T = makeTiers(rows, rOf, rdOf), S = T.flatMap(t => t.rows), ps = (a, b) => pStronger(rOf(a), rdOf(a), rOf(b), rdOf(b));
            T.forEach((t, n) => { if (t.rows.some(x => x !== t.lead && ps(t.lead, x) >= TIER_P)) out.bad++;
              if (n === T.length - 1) return; out.lines++;
              const i = S.indexOf(t.lead), cut = i + t.rows.length; let k = i + 1; while (k < S.length && ps(t.lead, S[k]) < TIER_P) k++;
              let z = k; while (z > i + 1 && ps(t.lead, S[z - 1]) >= TIER_ZONE) z--;
              const gap = j => rOf(S[j - 1]) - rOf(S[j]);
              if (cut < z || cut > k) out.bad++; for (let j = z; j <= k; j++) if (gap(j) > gap(cut)) out.bad++; }); return T; };
          for (const g of ['men', 'women']){ if (!state.matches[g]) continue; state.gender = g; state.asOf = state.bounds[g].max; state.maxBand = 0; state.cache = {key:null};
            check(getRatings().table, r => r.rating, r => r.rd); }
          /* The case Seb raised: two sides 0.1 apart, the higher one with the wider band, below a clear leader. */
          let seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
          const rows = [['Spain', 2225.7, 69.2], ['Argentina', 2139.6, 76.6], ['England', 2139.5, 68], ['France', 2112.3, 66.9]].map(([t, r, rd]) => ({t, r, rd}));
          for (let i = 0; i < 60; i++) rows.push({t:'X' + i, r:2100 - i*9 - rnd()*12, rd:60 + rnd()*40});
          const T = check(rows, x => x.r, x => x.rd), tierOf = t => T.findIndex(z => z.rows.some(x => x.t === t));
          out.seb = tierOf('Argentina') === tierOf('England');
          state.gender = 'women'; state.asOf = state.bounds.women.max; state.maxBand = DEFAULTS.maxBand; state.cache = {key:null};
          return out; })()`);
        ok(tl.bad === 0 && tl.lines > 0 && tl.seb, 'tiers: every member is a team Formline is not 80% sure its leader beats, each line sits in the widest gap of its stretch (' + tl.lines + ' lines), and two sides 0.1 apart share a tier ' + JSON.stringify(tl)); }
      /* The home page (Seb, 13 Nov 2026): each way in names a page of the menu in the menu's own words; the track
         record counts what the Forecast record counts, and shows a percentage only from ten matches with a winner. */
      { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
        const hub = model.run(`JSON.stringify(HOME_HUB)`), H = JSON.parse(hub), dec = s => s.replace(/&rsquo;|\u2019/g, "'").replace(/&amp;/g, '&');
        const missing = H.filter(([r, name, line]) => !dec(html).includes('<a href="#/' + r + '" data-route="' + r + '">' + name + '<small>' + line + '</small></a>')).map(x => x[0]);
        const tr = model.run(`(() => { const saved = state.record, g = 'women', mk = (p, outcome, i) => ({g, date:'2026-11-' + (10 + (i % 9)), result:[1, 0], p, outcome});
          const few = [mk([0.6, 0.2, 0.2], 0, 0), mk([0.6, 0.2, 0.2], 2, 1), mk([0.38, 0.31, 0.31], 1, 2), {g, date:'2026-11-20', p:[0.5, 0.3, 0.2]}, {g:'men', date:'2026-11-01', result:[1, 0], p:[0.5, 0.3, 0.2], outcome:0}];
          state.gender = g; state.record = {entries:few}; const a = homeTrack(g);
          state.record = {entries:Array.from({length:12}, (x, i) => mk([0.6, 0.2, 0.2], i < 9 ? 0 : 2, i))}; const b = homeTrack(g);
          state.record = null; const c = homeTrack(g); state.record = saved;
          return {few:a.includes('>1 of 2<') && !/>\d+%</.test(a.split('since 2019')[0]) && a.includes('10 Nov 2026') && a.includes('Of the 3 checked so far'), many:b.includes('>75%<') && b.includes('<b>9 of 12</b>'),
            none:c.includes('nightly update') && c.includes('id="homeTrack"'), std:typeof filtersStd() === 'boolean' && filterWords().win.length > 0}; })()`);
        ok(H.length === 12 && missing.length === 0, 'home page: each of the ' + H.length + ' ways in is a page of the menu, in the menu\'s own words' + (missing.length ? ' (not found: ' + missing.join(', ') + ')' : ''));
        ok(tr.few && tr.many && tr.none && tr.std, 'home page: the track record counts the matches that had a winner and how many of those were called, as a count until there are ten and a percentage from then on ' + JSON.stringify(tr)); }
      /* Today's table in full, read back from its file, equals the page's own table; a changed number is caught. */
      const {tableFile, tableCheck, recordYears, recordCheck} = await import('./precompute.mjs');
      for (const allTime of [false, true]){
        const F = JSON.parse(JSON.stringify(tableFile(model, 'women', allTime))), chk = tableCheck(model, 'women', allTime, F);
        ok(F.rows.length > 0 && F.window.length > 0 && chk.n > 100 && chk.entries === 2 * F.window.length && chk.bad.length === 0,
          'precompute: the ' + (allTime ? 'all-time' : 'usual') + ' table read back from its file equals the page\'s, field by field' + (chk.bad.length ? ' (' + chk.bad[0] + ')' : ''));
        if (!allTime){
          const bent = JSON.parse(JSON.stringify(F)); bent.rows[0].rating += 1; bent.window[0][4] += 1;
          const stale = JSON.parse(JSON.stringify(F)); stale.matches += 1;
          ok(tableCheck(model, 'women', false, bent).bad.length >= 2 && tableCheck(model, 'women', false, stale).bad[0] === 'file refused',
            'precompute: a changed number in a table file is caught, and a file from another match list is refused');
        }
      }
      /* Stage 3: with the switch on and a fitting file, getRatings() hands back the table from the file; a past date, a
         changed setting or a file from another match list falls back to working it out. */
      const sw = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames;
        state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds.women.max; state.cache = {key:null};
        const own = getRatings(), F = JSON.parse(JSON.stringify(tableToFile(own))), top = own.all[0].key, out = {off:!!own.fromFile};
        state.useTableFiles = true; state.tableFiles = {women:F}; state.cache = {key:null};
        const c = getRatings(); out.on = !!c.fromFile && c.all[0].key === top && c.all.length === own.all.length && getRatings() === c;
        const k = c.all.find(r => (c.history.get(r.key) || []).length).key, o = c.history.get(k)[0].opp; out.stakes = !!ratingStakes(c, k, o, true, 20) && state.cache === c;
        state.asOf = state.matches.women[state.matches.women.length - 2].ts - 86400000; state.cache = {key:null}; out.past = !getRatings().fromFile;
        state.asOf = state.bounds.women.max; state.comps = new Set(COMP_ORDER.slice(0, 2)); state.cache = {key:null}; out.comps = !getRatings().fromFile;
        state.comps = new Set(COMP_ORDER); state.windowYears = 0; state.cache = {key:null}; out.allTime = !getRatings().fromFile;
        state.windowYears = DEFAULTS.windowYears; state.tableFiles = {women:{...F, print:F.print + 1}}; state.cache = {key:null}; out.stale = !getRatings().fromFile && state.tableFiles.women === null;
        state.useTableFiles = false; state.tableFiles = {}; state.cache = {key:null};
        return out; })()`);
      ok(sw.off === false && sw.on && sw.stakes && sw.past && sw.comps && sw.allTime && sw.stale,
        'table file: read for today\'s table at the site\'s settings, and worked out on the page for anything else ' + JSON.stringify(sw));
      /* Another band limit or rank order: the page ranks the file's table again (the ranking rule is on the page, the
         rating engine is not needed), and the result equals the table the model works out under that setting, field
         by field; the same for a past date's table from a match-day file. A match's ratings still come from the year
         file; its ranks, which depend on the setting, do not. */
      { const {tableCheck: tc2, dayCheck: dc2} = await import('./precompute.mjs');
        const sets = [{maxBand:0, rankBy:'lower'}, {maxBand:150, rankBy:'rating'}, {maxBand:400, rankBy:'rating'}, {maxBand:250, rankBy:'lower'}];
        let n = 0; const bad = [];
        for (const allTime of [false, true]){ const F = JSON.parse(JSON.stringify(tableFile(model, 'women', allTime)));
          for (const set of sets){ const R = tc2(model, 'women', allTime, JSON.parse(JSON.stringify(F)), set); n += R.n; if (R.bad.length) bad.push(JSON.stringify(set) + (allTime ? ' all time: ' : ': ') + R.bad[0]); } }
        ok(n > 400 && bad.length === 0, 'ranking again: today\'s table from the file, ranked on the page under another band limit or the cautious order, equals the model\'s own (' + n + ' values)' + (bad.length ? ' (' + bad[0] + ')' : ''));
        const D4 = JSON.parse(JSON.stringify(D)), mid4 = Math.max(0, D4.days.length - 2), prev4 = [Y - 1, Y - 2].map(y => JSON.parse(JSON.stringify(dayTables(model, 'women', y, false))));
        let dn = 0, off = 0; const dbad = [];
        for (const set of sets){ const R = dc2(model, 'women', D4, mid4, 0, prev4, set); dn += R.n; off += (R.rankOff || 0) + (R.edgeOff || 0); if (R.bad.length) dbad.push(JSON.stringify(set) + ': ' + R.bad[0]); }
        ok(dn > 100 && dbad.length === 0, 'ranking again: a past date\'s table from the match-day file, ranked on the page under another setting, equals the model\'s own with no run of the model (' + dn + ' values, ' + off + ' on a rounding edge)' + (dbad.length ? ' (' + dbad[0] + ')' : ''));
        const rr = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames;
          state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds.women.max; state.cache = {key:null};
          const own = getRatings(), F = JSON.parse(JSON.stringify(tableToFile(own))), out = {pools:Array.isArray(F.pools) && F.pools.length > 0 && F.pools[0].length === 3};
          let runs = 0; const rw = runWindow; runWindow = function(){ runs++; return rw.apply(this, arguments); };
          try {
            state.useTableFiles = true; state.tableFiles = {women:F}; state.maxBand = 0; state.rankBy = 'lower'; state.cache = {key:null};
            const c = getRatings(); out.on = c.fromFile === true && c.reranked === true && c.provisional.every(r => r.island) && c.table.length + c.provisional.length === own.all.length && getRatings() === c && runs === 0;
            out.order = c.table.every((r, i) => r.rank === i + 1 && (!i || c.table[i - 1].lower >= r.lower));
            state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.cache = {key:null};
            const d = getRatings(); out.back = d.fromFile === true && !d.reranked && d.table.length === own.table.length && runs === 0;
            const bare = {...F}; delete bare.pools; state.tableFiles = {women:bare}; state.maxBand = 0; state.rankBy = 'lower'; state.cache = {key:null};
            const e = getRatings(); out.bare = !e.fromFile && runs > 0;
          } finally { runWindow = rw; }
          out.split = rankStd() === false && baseSettings() === true && siteSettings() === false;
          state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.useTableFiles = false; state.tableFiles = {}; state.cache = {key:null};
          return out; })()`);
        ok(rr.pools && rr.on && rr.order && rr.back && rr.bare && rr.split,
          'ranking again: in the published copy a changed band limit or rank order re-ranks the file\'s table without the model; a file without the confederations\' levels is worked out on the page ' + JSON.stringify(rr)); }
      const RY = JSON.parse(JSON.stringify(recordYears(model, 'women'))), rc = recordCheck(model, 'women', RY);
      ok(RY.length === Y - 2018 && rc.bad.length === 0, 'precompute: the Forecast record\'s yearly figures equal the page\'s' + (rc.bad.length ? ' (' + rc.bad[0] + ')' : ''));
      /* Stage 3, charts: the series file (every team's rating and band on each sampled date, and on its match days of the
         last two years) read back the way the page reads it equals what the page works out, at the usual window and
         for all time; and the page takes it only when it fits (same match list, same dates, same window). */
      { const {snapSeries} = await import('./precompute.mjs');
        for (const allTime of [false, true]){
          const R = snapSeries(model, 'women', allTime), F = JSON.parse(JSON.stringify(R.file));
          ok(F.v === 1 && F.stamps.length === (allTime ? 121 : 37) && F.pts.length === F.stamps.length && F.pts[F.pts.length - 1].length > 0 && F.pts[F.pts.length - 1][0].length === 5 && R.n > 100 && R.bad.length === 0,
            'charts: the ' + (allTime ? 'all-time' : 'usual') + ' series read back from its file equals the page\'s, point by point (' + R.n + ' values)' + (R.bad.length ? ' (' + R.bad[0] + ')' : ''));
          if (allTime) continue;
          model.run(`__sf = ${JSON.stringify(JSON.stringify(F))}`);
          const got = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames;
            state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds.women.max; state.cache = {key:null};
            const F = JSON.parse(__sf), stamps = snapshotStamps(), out = {off:snapFileOk()};
            state.useTableFiles = true; out.on = snapFileOk();
            const S = snapsFromFile(F, snapKey(), stamps), M = {key:snapKey(), stamps, maps:stamps.map(t => runWindow(windowStartFor(t), t))};
            out.read = !!S && S.fromFile === true && S.rows.length === stamps.length;
            const keys = getRatings().all.slice(0, 3).map(r => r.key), line = X => JSON.stringify(trackDatasets(keys, X, {bands:true}).datasets.filter(d => !d._band).map(d => [d.data, d._bands]));
            out.sameLine = !!S && line(S) === line(M); out.points = trackDatasets(keys, M, {}).datasets[0].data.filter(v => v !== null).length;
            out.print = snapsFromFile({...F, print:F.print + 1}, snapKey(), stamps) === null;
            out.dates = snapsFromFile({...F, stamps:F.stamps.map((t, i) => i ? t : t + 1)}, snapKey(), stamps) === null;
            state.windowYears = 0; out.window = snapsFromFile(F, snapKey(), snapshotStamps()) === null; out.allTimeOk = snapFileOk();
            state.windowYears = 8; out.other = !snapFileOk();
            state.windowYears = DEFAULTS.windowYears; state.maxBand = 300; out.band = !snapFileOk(); state.maxBand = DEFAULTS.maxBand;
            state.useTableFiles = false; state.cache = {key:null};
            return out; })()`);
          ok(got.off === false && got.on && got.read && got.sameLine && got.points > 0 && got.print && got.dates && got.window && got.allTimeOk && got.other && got.band,
            'charts: the series file is read at the site\'s settings and gives the same lines; another match list, other dates, or a changed setting are worked out on the page ' + JSON.stringify(got));
          /* Old ranks follow the visitor's filter: beside the usual window's series the build writes each date's ranks
             under every band limit (checked against the model inside snapSeries), and under another band limit the page
             puts that limit's ranks on the same lines; without the ranks file it works the series out itself. */
          { model.run(`__sr = ${JSON.stringify(JSON.stringify({F, R:R.ranks}))}`);
            const alt = model.run(`(() => { state.gender = 'women'; state.windowYears = ${allTime ? 0 : 'DEFAULTS.windowYears'}; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames;
              state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds.women.max; state.cache = {key:null};
              const X = JSON.parse(__sr), stamps = snapshotStamps(), out = {shape:X.R.v === 1 && X.R.pts.length === X.F.pts.length && X.R.pts[X.R.pts.length - 1][0].length === 13 && X.R.bands.join() === BAND_OPTIONS.join()};
              state.useTableFiles = true; const std = snapsFromFile(X.F, snapKey(), stamps, null), k = stamps.length - 1;
              state.maxBand = 0; const bi = BAND_OPTIONS.indexOf(0), S = snapsFromFile(X.F, snapKey(), stamps, X.R);
              out.read = !!S && [...S.rows[k]].every(([key, x]) => { const y = X.R.pts[k].find(q => X.R.teams[q[0]] === key), z = std.rows[k].get(key); return y && x[3] === y[1 + 2 * bi] && x[4] === y[2 + 2 * bi] && x[1] === z[1] && x[2] === z[2]; });
              out.more = !!S && [...S.rows[k].values()].filter(x => x[3]).length >= [...std.rows[k].values()].filter(x => x[3]).length;
              out.none = snapsFromFile(X.F, snapKey(), stamps, null) === null; out.stale = snapsFromFile(X.F, snapKey(), stamps, {...X.R, print:X.R.print + 1}) === null;
              state.maxBand = 175; out.odd = !chartOk();
              state.maxBand = DEFAULTS.maxBand; state.rankBy = 'lower'; out.order = chartOk() && !chartAlt();   // the cautious order alone needs no ranks file: a point carries both ranks
              state.rankBy = DEFAULTS.rankBy; state.windowYears = DEFAULTS.windowYears; state.useTableFiles = false; state.cache = {key:null};
              return out; })()`);
            ok(alt.shape && alt.read && alt.more && alt.none && alt.stale && alt.odd && alt.order,
              'charts' + (allTime ? ' (all time)' : '') + ': under another band limit the page puts that limit\'s ranks, from the ranks file, on the same lines; without a fitting ranks file, or for an unlisted limit, the series is worked out on the page ' + JSON.stringify(alt)); }
        }
        /* A team with two matches on one day: each is found by its opponent and score; the ranks come off either row. */
        const two = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames;
          state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds.women.max;
          const row = (h, a, hs, as, post) => ['2020-03-01', h, a, hs, as, 1500, 1500, post, 1500, 60, 60, 0.5, 3, 9, 1, 4, 5, 9, 2, 4];
          const F = ledgerIndex({v:2, year:2020, teams:['A', 'B', 'C'], rows:[row(0, 1, 2, 0, 1510), row(0, 2, 1, 1, 1512), row(1, 2, 0, 0, 1500)]});
          const ts = Date.parse('2020-03-01T00:00:00Z'), m = (h, a, hs, as) => ({_h:h, _a:a, hs, as}), out = {};
          state.useTableFiles = true; state.ledgerFiles = {'women|2020':F};
          const g = (key, mm) => { const L = ledgerRow(key, ts, mm); return L ? L[0][7] + ':' + L[1] : null; };
          out.first = g('A', m('A', 'B', 2, 0)); out.second = g('A', m('A', 'C', 1, 1)); out.other = g('B', m('A', 'B', 2, 0)); out.wrong = g('A', m('A', 'B', 3, 0));
          out.ranks = g('A', null); out.single = g('C', null) === null ? null : ledgerRow('C', ts, null)[0][7];
          const R = rankAfter({}, 'A', ts, false); out.rank = R && R.rank + '/' + R.of;
          /* under another band limit the match's ratings are still the file's; nothing that is a rank is read from it */
          state.maxBand = 300; out.banded = g('A', m('A', 'B', 2, 0)) === '1510:0' && ledgerClose('A', ts) === null; state.maxBand = DEFAULTS.maxBand;
          state.useTableFiles = false; state.ledgerFiles = {}; state.cache = {key:null};
          return out; })()`);
        ok(two.first === '1510:0' && two.second === '1512:0' && two.other === '1510:1' && two.wrong === null && two.ranks === '1510:0' && two.rank === '3/9' && two.banded,
          'team pages: a team with two matches on one day gets each from the year file, told apart by opponent and score ' + JSON.stringify(two)); }
      /* Stage 3, edition pages: every edition's figures written to a file and read back equal the page's own; the page
         takes the file only at the site's settings and only when it fits the matches in hand. */
      { const {editionList, editionFile} = await import('./precompute.mjs');
        const EL = editionList(model, 'women'); let n = 0, deepN = 0; const bad = [], files = {};
        for (const e of EL){ const R = editionFile(model, 'women', e.id, false, true); n += R.n; deepN += R.deepN; if (R.bad.length) bad.push(e.id + ': ' + R.bad[0]); files[e.id] = JSON.parse(JSON.stringify(R.file)); }
        /* Old ranks follow the visitor's filter: under every other band limit the page ranks the edition again from its
           file, and the ranks going in and coming out and the tiers equal the model's own run under that limit; a
           changed figure is caught. */
        { const e0 = EL.map(e => e).sort((a, b) => files[b.id].top.length - files[a.id].top.length)[0], bentE = JSON.parse(JSON.stringify(files[e0.id]));
          for (const t of bentE.teams) t[9] = t[9].map(x => x ? x + 3 : x);
          model.run(`__ebf = ${JSON.stringify(JSON.stringify(bentE))}`);
          const eb = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames; state.rankBy = DEFAULTS.rankBy;
            const e = getEditions().byId.get(${JSON.stringify(e0.id)}), F = JSON.parse(__ebf), out = {};
            state.maxBand = 0; state.edCache = null; const A = editionRun(e), C = edFromFile(e, F); state.edCache = null;
            out.bent = !!C && A.teams.some((a, i) => a.postRank !== C.teams[i].postRank) && A.teams.every((a, i) => a.preRank === C.teams[i].preRank);
            state.maxBand = 175; out.odd = edFromFile(e, F) === null; state.maxBand = DEFAULTS.maxBand; out.v3 = F.v === 3 && Array.isArray(F.extra) && F.top.every(x => x.length === 5) && F.extra.every(x => x.length === 4) && F.teams.every(t => Array.isArray(t[9]) && t[9].length === BAND_OPTIONS.length);
            return out; })()`);
          ok(deepN > 0 && eb.bent && eb.odd && eb.v3, 'edition pages: under every other band limit an edition ranked again from its file has the model\'s ranks and tiers (' + deepN + ' values); a changed rank shows, and an unlisted limit is worked out on the page ' + JSON.stringify(eb)); }
        ok(EL.length > 0 && new Set(EL.map(e => e.name)).size === EL.length && EL.every(e => /^[A-Za-z0-9-]+$/.test(e.name)) && n > 50 && bad.length === 0,
          'edition pages: every edition read back from its file equals the page\'s, field by field (' + EL.length + ' editions, ' + n + ' values)' + (bad.length ? ' (' + bad[0] + ')' : ''));
        /* Groups and runs (19 Nov 2026): the same figures whether the page works them out from the model's run or from
           the edition's file; groups come hardest first; no team has more opponents than matches. */
        { model.run(`__allEd = ${JSON.stringify(JSON.stringify(files))}`);
          const gr = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames; state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy;
            const files = JSON.parse(__allEd), bad = []; let n = 0, withG = 0, shown = 0; const near = (a, b) => (a === null || b === null) ? a === b : Math.abs(a - b) < 0.05;
            for (const id of Object.keys(files)){ const e = getEditions().byId.get(id); state.edCache = null; const A = editionRun(e), C = edFromFile(e, files[id]); state.edCache = null;
              if (!C){ bad.push(id + ': file not read'); continue; }
              const SA = edPathStats(e, A), SC = edPathStats(e, C); n++; if (SA.groups.length) withG++; if (editionPaths(e, C, t => '#')) shown++;
              if (SA.groups.length !== SC.groups.length || SA.paths.length !== SC.paths.length){ bad.push(id + ': sizes'); continue; }
              SA.groups.forEach((G, i) => { const H = SC.groups[i]; if (G.Ts.map(t => t.key).join() !== H.Ts.map(t => t.key).join() || !near(G.avgR, H.avgR) || !near(G.avgRank, H.avgRank)) bad.push(id + ': group ' + i);
                if (i && G.avgR > SA.groups[i - 1].avgR) bad.push(id + ': groups out of order'); });
              const byA = new Map(SA.paths.map(p => [p.T.key, p]));
              for (const q of SC.paths){ const p = byA.get(q.T.key); if (!p || p.n !== q.n || !near(p.avgR, q.avgR) || !near(p.avgRank, q.avgRank) || p.finish !== q.finish) bad.push(id + ': run of ' + q.T.key);
                if (p && p.n > p.T.p) bad.push(id + ': more opponents than matches'); } }
            return {n, withG, shown, bad}; })()`);
          ok(gr.n === EL.length && gr.n > 0 && gr.bad.length === 0,
            'edition pages: Groups and runs gives the same figures from the model and from each edition\'s file (' + gr.n + ' editions, ' + gr.withG + ' with groups, ' + gr.shown + ' shown)' + (gr.bad.length ? ' (' + gr.bad[0] + ')' : '')); }
        /* World Cup places on any date (20 Nov 2026): the latest date gives the same teams as "today"; a past date is
           labelled with its day; a side that no longer existed is left out; bans and Israel's zones follow their dates. */
        { const wc = model.run(`(() => { state.gender = 'women'; state.route = 'confederations'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames; state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds.women.max; state.cache = {key:null};
            const c = getRatings(), B = state.bounds.women, names = h => (h.match(/class="wct-t">.*?<[/]span><[/]span>/g) || []).map(x => x.replace(/<[^>]+>/g, '')).join('|');
            state.params = {wcp:'today'}; const today = confPlaces(c); state.params = {wcp:fmtDate(B.max)}; const last = confPlaces(c);
            const mid = B.min + Math.floor((B.max - B.min)*0.6/DAY)*DAY; state.params = {wcp:fmtDate(mid)}; const past = confPlaces(c); state.params = {};
            const D = s => Date.parse(s + 'T00:00:00Z'), out = {same:names(today) === names(last), n:(today.match(/class="wct-t"/g) || []).length,
              past:past.indexOf('If the World Cup were played on ' + fmtDay(mid)) >= 0 && /type="date"/.test(past) && past.indexOf('value="' + fmtDate(mid) + '"') >= 0, today:/If the World Cup were played today/.test(today) && !/type="date"/.test(today)};
            out.bans = [wcBarred('Serbia', D('1993-06-01')), wcBarred('Serbia', D('1994-10-05')), wcBarred('Russia', D('2022-02-27')), wcBarred('Russia', D('2022-02-28')), wcBarred('North Korea', D('2013-01-01')), wcBarred('Nigeria', D('2014-07-18'))].map(x => x ? 1 : 0).join('');
            state.gender = 'men'; out.bansMen = [wcBarred('North Korea', D('2013-01-01')), wcBarred('Mexico', D('1989-06-01')), wcBarred('Chile', D('1994-07-18')), wcBarred('Germany', D('1947-06-01'))].map(x => x ? 1 : 0).join(''); state.gender = 'women';
            out.israel = ['1973-06-01', '1977-03-01', '1981-06-01', '1989-06-01', '1993-06-01', '2020-01-01'].map(d => wcPool('Israel', D(d))).join();
            out.aus = wcPool('Australia', D('2005-06-01')) + ',' + wcPool('Australia', D('2007-06-01'));
            out.gone = [wcGone('German DR', D('1991-01-01')), wcGone('Germany', D('1991-01-01'))].join();
            /* The fill itself, on a made-up table: hosts first, the next best to the play-off, a barred side left out. */
            { state.gender = 'men'; const L = {UEFA:['Spain', 'Russia', 'France', 'England', 'Portugal', 'Belgium', 'Netherlands', 'Germany', 'Italy', 'Croatia', 'Denmark', 'Norway', 'Austria', 'Greece', 'Sweden', 'Poland', 'Hungary', 'Ukraine', 'Scotland'],
                CONMEBOL:['Argentina', 'Brazil', 'Colombia', 'Uruguay', 'Ecuador', 'Paraguay', 'Chile', 'Peru'], CONCACAF:['Panama', 'Costa Rica', 'Jamaica', 'Mexico', 'United States', 'Haiti', 'Canada', 'Honduras', 'Guatemala', 'Cuba'],
                CAF:['Morocco', 'Senegal', 'Algeria', 'Egypt', 'Nigeria', 'Mali', 'Cameroon', 'Tunisia', 'Ghana', 'South Africa', 'Gabon'], AFC:['Japan', 'Iran', 'Australia', 'South Korea', 'Uzbekistan', 'Saudi Arabia', 'Jordan', 'Qatar', 'Iraq', 'Oman'], OFC:['New Zealand', 'Fiji', 'Tahiti']};
              const rows = []; let more = true; for (let i = 0; more; i++){ more = false; for (const k of Object.keys(L)) if (L[k][i]){ more = true; rows.push({team:L[k][i], key:L[k][i], conf:k, status:'fifa', defunct:false}); } }
              rows.forEach((r, i) => { r.rank = i + 1; r.rating = 2000 - i; });
              const h = wcOn({table:rows}, '', null), txt = h.replace(/<[^>]+>/g, ' ').replace(/&middot;/g, '·').replace(/\\s+/g, ' '), row = k => { const a = txt.indexOf(' ' + k + ' '), nx = Object.keys(L).map(x => txt.indexOf(' ' + x + ' ', a + 3)).filter(x => x > a); return txt.slice(a, nx.length ? Math.min(...nx) : txt.indexOf('The 48 teams')); };
              out.fill = {n:/The 48 teams who would be there/.test(txt), hosts:/Mexico #\\d+ · host USA #\\d+ · host Canada #\\d+ · host/.test(row('CONCACAF')) || (row('CONCACAF').match(/· host/g) || []).length === 3,
                concacaf:(row('CONCACAF').match(/#\\d+/g) || []).length === 8 && !/Guatemala|Cuba/.test(row('CONCACAF')), uefa:(row('UEFA').match(/#\\d+/g) || []).length === 16 && !/Russia/.test(row('UEFA')) && /Hungary/.test(row('UEFA')) && !/Ukraine/.test(row('UEFA')),
                po:(txt.match(/through the play-off/g) || []).length === 2 && (txt.match(/out in the play-off/g) || []).length === 4, barred:/Russia \\(#\\d+\\) is left out: suspended by FIFA and UEFA/.test(txt)}; state.gender = 'women'; }
            return out; })()`);
          ok(wc.same && Object.values(wc.fill).every(Boolean) && wc.past && wc.today && wc.bans === '100110' && wc.bansMen === '0101' && wc.israel === 'AFC,AFC,UEFA,OFC,UEFA,UEFA' && wc.aus === 'OFC,AFC' && wc.gone === 'true,false',
            'confederations: the World Cup filled from any date\'s ratings: hosts first, the play-off, a barred side left out; the latest date equals today, a past date is labelled, bans and old confederations follow their dates ' + JSON.stringify({fill:wc.fill, bans:wc.bans, men:wc.bansMen, israel:wc.israel})); }
        /* Team pages, World Cups and continental finals edition by edition (20 Nov 2026): a row says "at the finals"
           exactly when the side played there, a finish is given only then, and the reasons on record follow their rules. */
        { const tm = model.run(`(() => { state.gender = 'women'; const bad = [], keys = new Set(); let n = 0, ins = 0, withRows = 0;
            for (const m of state.matches.women){ namesFor(m); keys.add(m._h); keys.add(m._a); }
            for (const k of keys){ const R = teamMajors(k), html = teamMajorsSection(k); if (R.length) withRows++;
              for (const r of R){ n++; if (!['in', 'why', 'q', 'noq', 'none'].includes(r.st)) bad.push(k + ': status'); if ((r.st === 'in') !== r.e._keys.has(k)) bad.push(k + ': field');
                if (r.st === 'in') ins++; else if (r.fin) bad.push(k + ': finish without playing'); if ((r.st === 'why') !== !!r.why) bad.push(k + ': reason'); }
              if (!!R.length !== (html.indexOf('World Cups and continental finals') >= 0)) bad.push(k + ': section'); }
            const E = (t, l) => ({tournament:t, label:l}), W = 'FIFA World Cup', has = (x, t) => x.indexOf(t) >= 0;
            const women = absentWhy(E(W, '1934'), 'Wales') === '' && has(absentWhy(E('CONCACAF Championship', '2014'), 'Canada'), 'hosts');
            state.gender = 'men';
            const men = [has(absentWhy(E(W, '1934'), 'Wales'), 'not a FIFA member'), has(absentWhy(E(W, '1930'), 'Northern Ireland'), 'not a FIFA member'), absentWhy(E(W, '1954'), 'Wales') === '',
              has(absentWhy(E(W, '1966'), 'Ghana'), 'African boycott'), has(absentWhy(E(W, '1966'), 'Egypt'), 'African boycott'), absentWhy(E(W, '1966'), 'Kenya') === '', has(absentWhy(E(W, '1966'), 'South Africa'), 'disqualified'),
              has(absentWhy(E('UEFA Euro', '1980'), 'Israel'), 'no confederation'), absentWhy(E('UEFA Euro', '1996'), 'Israel') === '', has(absentWhy(E(W, '1950'), 'Germany'), 'Second World War'),
              has(absentWhy(E(W, '1950'), 'Scotland'), 'withdrew'), has(absentWhy(E(W, '1994'), 'Chile'), 'banned'), has(absentWhy(E(W, '2018'), 'Zimbabwe'), 'expelled')].map(x => x ? 1 : 0).join('');
            state.gender = 'women';
            return {n, ins, withRows, teams:keys.size, bad, women, men}; })()`);
          ok(tm.bad.length === 0 && tm.women && tm.men === '1111111111111',
            'team pages: World Cups and continental finals, edition by edition: at the finals exactly when it played there, a finish only then, and the reasons on record by their rules (' + tm.n + ' rows for ' + tm.withRows + ' of ' + tm.teams + ' teams, ' + tm.ins + ' at the finals)' + (tm.bad.length ? ' (' + tm.bad[0] + ')' : '') + ' ' + tm.men); }
        /* Sides outside FIFA (21 Nov 2026): the joining-year table reads cleanly; a side is "not yet a member" only before
           the year two of the three records give (or the earliest, where all three differ), and never once it has played that World Cup's qualifying; the three lines with an earlier
           membership get no rule; a side that has never been a member is said so; South Africa's years out carry their
           reasons; and of the men's continental finals only CONCACAF's of 1973 to 1989 and Oceania's of 2004 to 2016 count
           as World Cup qualifying. */
        { const fj = model.run(`(() => { const E = (y, extra) => Object.assign({tournament:'FIFA World Cup', cat:'wc', label:String(y), start:Date.UTC(y, 5, 10)}, extra || {}), has = (x, t) => x.indexOf(t) >= 0;
            const parts = FIFA_JOINED_LIST.split(';'), okList = parts.length === 211 && parts.every(p => /^[A-Z]{3}=(19|20)[0-9]{2}([/](19|20)[0-9]{2}[/](19|20)[0-9]{2})?$/.test(p)) && new Set(parts.map(p => p.slice(0, 3))).size === 211
              && parts.filter(p => p.indexOf('/') > 0).length === 72;
            const why = [fifaWhy(E(1958), 'Jamaica') === 'not yet a FIFA member (it joined in 1962)', fifaWhy(E(1962), 'Jamaica') === '', fifaWhy(E(1958), 'Jamaica', true) === '',
              fifaWhy(E(1958), 'Trinidad and Tobago') === 'not yet a FIFA member (it joined in 1964)', fifaWhy(E(2002), 'New Caledonia') === 'not yet a FIFA member (it joined in 2004)', fifaWhy(E(2006), 'New Caledonia') === '',
              fifaWhy(E(1990), 'Djibouti') === 'not yet a FIFA member (it joined in 1994)', fifaWhy(E(1966), 'Niger') === 'not yet a FIFA member (it joined in 1967)', fifaWhy(E(1958), 'Mali') === 'not yet a FIFA member (it joined between 1962 and 1964)',
              fifaWhy(E(1962), 'Mali') === '', fifaWhy(E(1958), 'Benin') === 'not yet a FIFA member', fifaWhy(E(1962), 'Benin') === '',
              fifaWhy(E(1950), 'South Africa') === '', fifaWhy(E(1950), 'Slovakia') === '', fifaWhy(E(1950), 'Indonesia') === '', has(fifaWhy(E(2022), 'Martinique'), 'not a FIFA member'), has(fifaWhy(E(2022), 'Martinique', true), 'not a FIFA member'),
              fifaWhy(E(1958, {tournament:'CONCACAF Championship'}), 'Jamaica') === '', fifaWhy(E(1930), 'England') === ''].map(x => x ? 1 : 0).join('');
            const M = (t, y, mo) => ({tournament:t, cat:t.indexOf('qualification') >= 0 ? 'contq' : 'cont', ts:Date.UTC(y, mo, 1)});
            const via = [wcViaCont(E(1974), M('CONCACAF Championship', 1973, 11), 'men'), wcViaCont(E(1974), M('CONCACAF Championship qualification', 1972, 11), 'men'), !wcViaCont(E(1966), M('CONCACAF Championship', 1965, 3), 'men'),
              !wcViaCont(E(1974), M('Oceania Nations Cup', 1973, 1), 'men'), wcViaCont(E(2006), M('Oceania Nations Cup', 2004, 5), 'men'), !wcViaCont(E(1938), M('Copa América', 1937, 0), 'men'),
              !wcViaCont(E(1970), M('African Cup of Nations', 1970, 1), 'men'), wcViaCont(E(2023), M('AFC Asian Cup', 2022, 0), 'women'), !wcViaCont(E(2023), M('AFC Asian Cup', 2019, 0), 'women')].map(x => x ? 1 : 0).join('');
            state.gender = 'men'; const A = 'African Cup of Nations';
            const sa = [has(absentWhy(E(1974), 'South Africa'), 'suspended'), has(absentWhy(E(1986), 'South Africa'), 'expelled by FIFA'), has(absentWhy({tournament:A, label:'1972'}, 'South Africa'), 'expelled from the African'),
              has(absentWhy({tournament:A, label:'1965'}, 'South Africa'), 'expelled from the African'), has(absentWhy({tournament:A, label:'1965'}, 'Egypt'), 'withdrew'), has(absentWhy({tournament:A, label:'1957'}, 'South Africa'), 'left out'), absentWhy({tournament:A, label:'1994'}, 'South Africa') === ''].map(x => x ? 1 : 0).join('');
            const wd = [has(absentWhy(E(1954), 'Poland'), 'withdrew'), absentWhy(E(1958), 'Poland') === '', has(absentWhy(E(1974), 'Croatia'), 'part of Yugoslavia'), has(absentWhy({tournament:'UEFA Euro', label:'1988', start:Date.UTC(1988, 5, 10)}, 'Latvia'), 'the Soviet Union'),
              partOfWhy(E(1938), 'Latvia') === '', partOfWhy(E(1994), 'Croatia') === '', has(absentWhy(E(1994), 'Ukraine'), '8 December 1991'), has(absentWhy(E(1994), 'Ukraine'), 'turned down'), !has(absentWhy(E(1994), 'Belarus'), 'turned down'), partOfWhy(E(1974), 'Serbia') === ''].map(x => x ? 1 : 0).join('');
            const C = (t, y) => ({cat:'cont', tournament:t, label:String(y)});
            const co = [contViaOther(C('Gold Cup', 2021), {tournament:'CONCACAF Nations League', cat:'nl'}), !contViaOther(C('Gold Cup', 2017), {tournament:'CONCACAF Nations League', cat:'nl'}), contViaOther(C('Oceania Nations Cup', 1996), {tournament:'Melanesia Cup', cat:'subreg'}),
              !contViaOther(C('Oceania Nations Cup', 2002), {tournament:'Melanesia Cup', cat:'subreg'}), contViaOther(C('Oceania Nations Cup', 2008), {tournament:'South Pacific Games', cat:'games'}), contViaOther(C('AFC Asian Cup', 2019), {tournament:'FIFA World Cup qualification', cat:'wcq'}),
              !contViaOther(C('AFC Asian Cup', 2015), {tournament:'FIFA World Cup qualification', cat:'wcq'}), contViaOther(C(A, 2006), {tournament:'FIFA World Cup qualification', cat:'wcq'}), !contViaOther(C(A, 2008), {tournament:'FIFA World Cup qualification', cat:'wcq'}),
              !contViaOther(Object.assign(C('FIFA World Cup', 2010), {cat:'wc'}), {tournament:'FIFA World Cup qualification', cat:'wcq'}), has(absentWhy(C(A, 1974), 'Gabon'), 'walkover'), has(absentWhy(C(A, 1962), 'Sudan'), 'withdrew from qualifying'), contWithdrew(C(A, 1962), 'Gabon') === '',
              QUAL_EARLY[A+'|2013'] === Date.UTC(2012, 0, 1), QUAL_EARLY['Africa Cup of Nations|2026'] === Date.UTC(2025, 0, 1),
              seriesAlone('women', {tournament:'CONCACAF Gold Cup', label:'2024'}), !seriesAlone('women', {tournament:'CONCACAF Gold Cup', label:'2010'}), !seriesAlone('men', {tournament:'Gold Cup', label:'2025'}),
              COMP_SERIES.men[0].join() === 'CONCACAF Championship,Gold Cup' && COMP_SERIES.women.length === 3].map(x => x ? 1 : 0).join('');
            const bar = [wcBarred('South Africa', Date.UTC(1962, 0, 1)), wcBarred('South Africa', Date.UTC(1964, 0, 1)), wcBarred('South Africa', Date.UTC(1964, 9, 8)), wcBarred('South Africa', Date.UTC(1992, 6, 2)), wcBarred('South Africa', Date.UTC(1992, 6, 3))].map(x => x ? 1 : 0).join('');
            const uk = [wcBarred('England', Date.UTC(1928, 1, 16)), wcBarred('England', Date.UTC(1928, 1, 17)), wcBarred('Scotland', Date.UTC(1938, 5, 1)), wcBarred('Wales', Date.UTC(1946, 0, 1)), wcBarred('Northern Ireland', Date.UTC(1922, 5, 1)), wcBarred('England', Date.UTC(1925, 5, 1)), wcBarred('Kuwait', Date.UTC(2015, 9, 16)), wcBarred('Kuwait', Date.UTC(2017, 11, 6))].map(x => x ? 1 : 0).join('');
            const ny = [wcNotYet('Jamaica', Date.UTC(1961, 11, 31)), wcNotYet('Jamaica', Date.UTC(1962, 0, 1)), wcNotYet('South Africa', Date.UTC(1950, 0, 1)), wcNotYet('England', Date.UTC(1900, 0, 1)), wcNotYet('England', Date.UTC(1904, 11, 31))].map(x => x ? 1 : 0).join('');
            state.gender = 'women'; return {okList, why, via, sa, bar, ny, uk, wd, co}; })()`);
          ok(fj.okList && fj.why === '1111111111111111111' && fj.via === '111111111' && fj.sa === '1111111' && fj.bar === '10110' && fj.ny === '10001' && fj.uk === '01101010' && fj.wd === '1111111111' && fj.co === '1111111111111111111',
            'sides outside FIFA: 211 joining years; "not yet a member" only before the year two of three records give and only without qualifying, never-members said so, South Africa\'s years out, and only the real qualifying championships count for a men\'s World Cup ' + JSON.stringify(fj)); }
        /* More reasons for a missed tournament (21 Nov 2026, evening): the Central Asian republics before and just after the
           Soviet Union broke up, sides that changed confederation or joined late, bans and expulsions, the two African sides
           that cannot enter, and two qualifying routes that were not being counted (Africa's preliminary rounds of 2003 and
           2007, and the 2007 South Pacific Games for the 2010 World Cup). */
        { const mr = model.run(`(() => { state.gender = 'men'; const has = (x, w) => (x || '').indexOf(w) >= 0 ? 1 : 0, A = 'African Cup of Nations';
            const E = y => ({cat:'wc', tournament:'FIFA World Cup', label:String(y), start:Date.UTC(y, 5, 10)}), C = (t, y, mo) => ({cat:'cont', tournament:t, label:String(y), start:Date.UTC(y, mo || 0, 15)});
            const out = [has(absentWhy(C('AFC Asian Cup', 1988, 11), 'Kazakhstan'), 'part of the Soviet Union'), has(absentWhy(C('AFC Asian Cup', 1992, 9), 'Kazakhstan'), 'newly independent'), has(absentWhy(C('UEFA Euro', 2004, 5), 'Kazakhstan'), '25 April 2002'),
              has(absentWhy(C('AFC Asian Cup', 1992, 9), 'Uzbekistan'), 'newly independent'), absentWhy(C('AFC Asian Cup', 1996, 11), 'Uzbekistan') === '' ? 1 : 0, has(absentWhy(C('UEFA Euro', 1996, 5), 'Bosnia and Herzegovina'), 'UEFA in 1998'), has(absentWhy(C('UEFA Euro', 2008, 5), 'Montenegro'), '26 January 2007'),
              absentWhy(C(A, 1963, 10), 'Zanzibar') === '' ? 1 : 0, has(absentWhy(C(A, 1965, 10), 'Zanzibar'), 'cannot enter'), has(absentWhy(C(A, 2024), 'R\\u00e9union'), 'never been a full member'), absentWhy(C('AFC Asian Cup', 2024), 'Zanzibar') === '' ? 1 : 0,
              has(absentWhy(C(A, 2015), 'Morocco'), 'intended host'), has(absentWhy(C(A, 2015), 'Gambia'), 'over-age'), has(absentWhy(C(A, 2019, 5), 'Chad'), 'barred'), has(absentWhy(C(A, 2024), 'Kenya'), 'suspended by FIFA'), has(absentWhy(C(A, 2024), 'Zimbabwe'), 'suspended by FIFA'), absentWhy(C(A, 2022), 'Kenya') === '' ? 1 : 0,
              QUAL_EARLY[A+'|2006'] === Date.UTC(2003, 9, 1) ? 1 : 0, QUAL_EARLY[A+'|2010'] === Date.UTC(2007, 10, 1) ? 1 : 0,
              wcViaCont(E(2010), {tournament:'South Pacific Games', cat:'games', ts:Date.UTC(2007, 7, 27)}, 'men') ? 1 : 0, !wcViaCont(E(2014), {tournament:'South Pacific Games', cat:'games', ts:Date.UTC(2011, 7, 27)}, 'men') ? 1 : 0, !wcViaCont(E(2010), {tournament:'South Pacific Games', cat:'games', ts:Date.UTC(2007, 7, 27)}, 'women') ? 1 : 0,
              has(absentWhy(E(2022), 'Samoa'), 'withdrew before'), has(absentWhy(E(2022), 'Tonga'), 'tsunami'), has(absentWhy(E(2022), 'Vanuatu'), 'COVID-19')].join('');
            state.gender = 'women'; return out; })()`);
          ok(mr === '1'.repeat(25), 'more reasons for a missed tournament: Central Asia, late joiners, bans, the two African associate members, and the qualifying routes of 2003, 2007 and the South Pacific Games ' + mr); }
        /* The Women's World Cup hub (20 Nov 2026): a single match read from the data gives its winner, a level one waits
           for its shoot-out, and a match not yet played gives nothing. */
        { const mw = model.run(`(() => { state.gender = 'women'; const c = getRatings(), ms = state.matches.women, n0 = ms.length, T = [...new Set(ms.flatMap(m => [m.home, m.away]))].slice(0, 4);
            const mk = (d, home, away, hs, as) => ({ts:Date.parse(d + 'T00:00:00Z'), home, away, hs, as, tournament:'FIFA World Cup qualification', cat:'wcq'}), from = Date.UTC(2030, 11, 1), to = Date.UTC(2031, 1, 1);
            ms.push(mk('2031-01-01', T[0], T[1], 1, 2), mk('2031-01-02', T[2], T[3], 1, 1));
            if (!state.shootouts.women) state.shootouts.women = new Map();
            const a = matchWinner(c, T[0], T[1], from, to), b0 = matchWinner(c, T[2], T[3], from, to); state.shootouts.women.set('2031-01-02|' + T[2] + '|' + T[3], T[3]);
            const b1 = matchWinner(c, T[3], T[2], from, to), none = matchWinner(c, T[0], T[2], from, to);
            ms.length = n0; state.shootouts.women.delete('2031-01-02|' + T[2] + '|' + T[3]);
            return {teams:T.length, a:!!a && a.key === c.resolve(T[1]) && a.score.join() === '1,2', b0:!!b0 && b0.key === null, b1:!!b1 && b1.key === c.resolve(T[3]) && b1.pens === true && b1.score.join() === '1,1', none:none === null, back:ms.length === n0}; })()`);
          ok(mw.teams === 4 && mw.a && mw.b0 && mw.b1 && mw.none && mw.back, 'world cup hub: a single match from the data gives its winner, waits for a shoot-out when level, and gives nothing before it is played ' + JSON.stringify(mw)); }
        { const ELA = editionList(model, 'women', true); let nA = 0; const badA = [], filesA = {};
          for (const e of ELA){ const R = editionFile(model, 'women', e.id, true); nA += R.n; if (R.bad.length) badA.push(e.id + ': ' + R.bad[0]); filesA[e.id] = JSON.parse(JSON.stringify(R.file)); }
          const one = ELA.map(e => filesA[e.id]).sort((a, b) => b.rows.length - a.rows.length)[0];
          model.run(`__eaf = ${JSON.stringify(JSON.stringify(one))}`);
          const ea = model.run(`(() => { state.gender = 'women'; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames; state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy;
            state.asOf = state.bounds.women.max; state.cache = {key:null};
            const F = JSON.parse(__eaf), e = getEditions().byId.get(F.id), run = () => { state.edCache = null; return editionRun(e); }, out = {wy:F.windowYears};
            state.useTableFiles = true; state.windowYears = 0; state.edFiles = {[edKey('women', e)]:F}; out.key = edKey('women', e).startsWith('all|'); out.on = run().fromFile === true;
            state.windowYears = DEFAULTS.windowYears; state.edFiles = {[edKey('women', e)]:F}; out.wrongWindow = !run().fromFile;
            state.useTableFiles = false; state.edFiles = {}; state.edCache = null; return out; })()`);
          ok(ELA.length === EL.length && nA > 50 && badA.length === 0 && ea.wy === 0 && ea.key && ea.on && ea.wrongWindow,
            'edition pages, all time: every edition read back from its all-time file equals the page\'s, and a file is only read under the setting it was made for (' + nA + ' values) ' + JSON.stringify(ea) + (badA.length ? ' (' + badA[0] + ')' : '')); }
        const big = EL.map(e => files[e.id]).sort((a, b) => b.rows.length - a.rows.length)[0];
        model.run(`__ef = ${JSON.stringify(JSON.stringify(big))}`);
        const eg = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames;
          state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds.women.max; state.cache = {key:null};
          const F = JSON.parse(__ef), e = getEditions().byId.get(F.id), out = {rows:F.rows.length}, run = () => { state.edCache = null; return editionRun(e); };
          state.edFiles = {['women|' + e.id]:F}; out.off = !run().fromFile;
          state.useTableFiles = true; const D = run(); out.on = D.fromFile === true && D.rows.length === e.matches.length && D.rows.every((r, i) => r.m === e.matches[i] || e.matches.includes(r.m));
          state.edFiles = {['women|' + e.id]:{...F, print:F.print + 1}}; out.stale = !run().fromFile;
          state.edFiles = {['women|' + e.id]:{...F, id:F.id + 'x'}}; out.other = !run().fromFile;
          state.edFiles = {['women|' + e.id]:F}; state.maxBand = 300; out.banded = run().fromFile === true; state.maxBand = 175; out.setting = !run().fromFile; state.maxBand = DEFAULTS.maxBand;   // a listed band limit reads the file; an unlisted one does not
          state.windowYears = 0; out.allTime = !run().fromFile; state.windowYears = DEFAULTS.windowYears;
          state.useTableFiles = false; state.edFiles = {}; state.edCache = null;
          return out; })()`);
        ok(eg.rows > 0 && eg.off && eg.on && eg.stale && eg.other && eg.setting && eg.banded && eg.allTime,
          'edition pages: the file is read at the site\'s settings and under any listed band limit when it fits; another run of matches, another edition or an unlisted band limit is worked out on the page ' + JSON.stringify(eg)); }
      /* Stage 3, Records and the all-time history on team pages: the lists drawn from the file equal the ones drawn from
         the replay, for all time, each spacing of the peaks and every year; a team's all-time figures read back equal. */
      { const {recordsFile, histFile} = await import('./precompute.mjs');
        const RF = recordsFile(model, 'women'), HF = histFile(model, 'women');
        ok(RF.n >= 6 && RF.bad.length === 0 && RF.file.rows.length > 0 && RF.file.rows.length <= RF.rows && RF.file.yearEnd.length > 0,
          'records: the page drawn from the file equals the page drawn from the replay (' + RF.n + ' views)' + (RF.bad.length ? ' (' + RF.bad[0] + ')' : ''));
        ok(HF.n > 20 && HF.bad.length === 0 && Object.keys(HF.file.teams).length > 0,
          'team history, all time: best ranks, peak, upsets and every match line read back from the file equal the page\'s (' + HF.n + ' values)' + (HF.bad.length ? ' (' + HF.bad[0] + ')' : ''));
        model.run(`__rf = ${JSON.stringify(JSON.stringify(RF.file))}; __hf = ${JSON.stringify(JSON.stringify(HF.file))}`);
        const rh = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames;
          state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds.women.max; state.cache = {key:null};
          const RF = JSON.parse(__rf), HF = JSON.parse(__hf), out = {};
          const rec = () => { state.recCache = {}; return recordsData('women'); }, his = () => { state.histAllCache = {}; return histAll('women'); };
          state.recFiles = {women:RF}; state.histFiles = {women:HF}; out.off = !rec().fromFile && !his().fromFile;
          state.useTableFiles = true; out.on = rec().fromFile === true && his().fromFile === true;
          state.recFiles = {women:{...RF, print:RF.print + 1}}; out.staleRec = !rec().fromFile && state.recFiles.women === null;
          state.histFiles = {women:{...HF, print:HF.print + 1}}; out.staleHist = !his().fromFile && state.histFiles.women === null;
          state.histFiles = {women:HF}; state.asOf = state.matches.women[state.matches.women.length - 2].ts - 86400000; out.past = his().fromFile === true;
          state.histFiles = {women:{...HF, asOf:state.asOf - 86400000}}; out.early = !his().fromFile; state.histFiles = {women:HF};   // a file that stops before the date in view
          state.asOf = state.bounds.women.max; state.maxBand = 300; out.band = !his().fromFile; state.maxBand = DEFAULTS.maxBand;
          const bent = JSON.parse(__rf); bent.peak[0][2] += 50; const key = 'women|' + state.historicalNames + '|' + HOME_VER, sp = state.params;
          const draw = X => { state.recCache = {[key]:X}; state.params = {}; viewRecords(); return document.getElementById('app').innerHTML; };
          out.bent = draw(recordsFromFile('women', RF)) !== draw(recordsFromFile('women', bent)); state.params = sp;
          state.useTableFiles = false; state.recFiles = {}; state.histFiles = {}; state.recCache = {}; state.histAllCache = {};
          return out; })()`);
        ok(rh.off && rh.on && rh.staleRec && rh.staleHist && rh.past && rh.early && rh.band && rh.bent,
          'records and all-time history: read from their files when these fit (the history for a past date too); another match list, a file that stops before the date, or a changed setting is worked out on the page, and a changed figure shows ' + JSON.stringify(rh)); }
      /* Stage 4: today's forecasts from the build's file. With today's table and the forecast file in hand, the page
         forecasts every listed fixture and other pairings, gives the stakes and the goals figures, and never runs the
         rating engine; a file from another match list, a past date or a changed setting is not used. */
      { const {fcFile} = await import('./precompute.mjs');
        const names = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames; state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy;
          state.asOf = state.bounds.women.max; state.cache = {key:null}; return {teams:getRatings().all.map(r => r.team), date:fmtDate(state.asOf + 86400000)}; })()`);
        const fxs = [{home:names.teams[0], away:names.teams[1], date:names.date, tournament:'Friendly', country:names.teams[0], neutral:false},
          {home:names.teams[1], away:names.teams[2] || names.teams[0], date:names.date, tournament:'FIFA World Cup qualification', neutral:true}];
        const FC = fcFile(model, 'women', fxs);
        ok(FC.n > 20 && FC.bad.length === 0 && FC.file.lm.length >= names.teams.length && FC.withStakes === 2 && Object.values(FC.file.stakes).every(s => s.length === 5),
          'forecasts: with the forecast file the page gives the same chances, scores, stakes and goals figures without running the rating engine (' + FC.n + ' values)' + (FC.bad.length ? ' (' + FC.bad[0] + ')' : ''));
        model.run(`__fcf = ${JSON.stringify(JSON.stringify(FC.file))}`);
        const fo = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.historicalNames = DEFAULTS.historicalNames; state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy;
          state.asOf = state.bounds.women.max; const F = JSON.parse(__fcf), ts = state.asOf, out = {};
          out.off = fcFileFor('women', ts) === null;
          state.useTableFiles = true; state.fcFiles = {women:F}; out.on = fcFileFor('women', ts) === F;
          out.past = fcFileFor('women', ts - 86400000) === null;
          state.historicalNames = !DEFAULTS.historicalNames; out.names = fcFileFor('women', ts) === F; state.historicalNames = DEFAULTS.historicalNames;   // period names off still reads the file (13 Nov 2026)
          state.fcFiles = {women:{...F, _ok:undefined, print:F.print + 1}}; out.stale = fcFileFor('women', ts) === null;   // _ok: the page remembers a file's fit, so the copy starts afresh
          state.useTableFiles = false; state.fcFiles = {}; gmCache = {};
          return out; })()`);
        ok(fo.off && fo.on && fo.past && fo.names && fo.stale, 'forecasts: the forecast file is used for today only, with period names on or off, and only when it fits the match list ' + JSON.stringify(fo)); }
      /* Stage 4, the era comparer: every year's closing table from one file gives the same sides, last five results and
         chances across eras, without the rating engine; a file from another match list is not used. */
      { const {yearEndsFile} = await import('./precompute.mjs');
        const YE = yearEndsFile(model, 'women');
        ok(YE.years > 0 && YE.rows > 0 && YE.n > 20 && YE.bad.length === 0, 'era comparer: every year\'s closing table read from the file equals the page\'s, and no engine runs (' + YE.n + ' values)' + (YE.bad.length ? ' (' + YE.bad[0] + ')' : ''));
        model.run(`__yef = ${JSON.stringify(JSON.stringify(YE.file))}`);
        const ye = model.run(`(() => { state.gender = 'women'; state.asOf = state.bounds.women.max; const F = JSON.parse(__yef), y = F.years[F.years.length - 1][0], out = {};
          const get = () => { dreamCache.clear(); return dreamTeams(y); };
          state.yeFiles = {women:F}; out.off = !get().fromFile;
          state.useTableFiles = true; out.on = get().fromFile === true;
          state.yeFiles = {women:{...JSON.parse(__yef), print:F.print + 1}}; out.stale = !get().fromFile;
          state.useTableFiles = false; state.yeFiles = {}; dreamCache.clear(); return out; })()`);
        ok(ye.off && ye.on && ye.stale, 'era comparer: the file is read in the published copy only, and only when it fits the match list ' + JSON.stringify(ye)); }
      /* Stage 4, a team's page on a past date: the goals figures from that year's file, and the chart from the long
         series (the first day of each quarter), the matches' files (the team's match days) and the day's table (the
         date itself), all equal to the page's own and with no run of the rating engine. */
      /* Groundwork for taking the engine off the page (13 Nov 2026): with period names off the published copy still
         reads the files and shows today's names; the Predictor's "what this result would do" comes from its own file
         for listed fixtures; a past date under "all time" reads the all-time year files, today's all-time table file
         (each match's ratings) and the all-time series. */
      { const {dayCheck: dcA, tableFile: tfA, stakesFile, seriesDecadeFile: sdA, seriesAllCheck} = await import('./precompute.mjs');
        const clone = x => JSON.parse(JSON.stringify(x));
        const nm = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy;
          state.asOf = state.bounds.women.max; state.useTableFiles = false; state.tableFiles = {};
          const names = c => c.all.map(r => r.key + '=' + r.team).sort().join('|'), hist = c => [...c.history].map(([k, h]) => k + ':' + h.map(e => e.name + '>' + e.oppName).join(',')).sort().join('|');
          state.historicalNames = false; state.cache = {key:null}; const a = getRatings(), an = names(a), ah = hist(a);
          state.historicalNames = true; state.cache = {key:null}; const tf = JSON.parse(JSON.stringify(tableToFile(getRatings())));
          state.useTableFiles = true; state.tableFiles = {women:tf}; state.historicalNames = false; state.cache = {key:null};
          let runs = 0; const cr = computeRatings; computeRatings = function(){ runs++; return cr.apply(this, arguments); };
          let b; try { b = getRatings(); } finally { computeRatings = cr; }
          const out = {fromFile:!!b.fromFile, runs, same:names(b) === an, hist:hist(b) === ah, teams:b.all.length, first:fmtDate(state.bounds.women.min).slice(0, 4), top:b.all.slice(0, 3).map(r => r.team), next:fmtDate(state.asOf + 86400000)};
          state.useTableFiles = false; state.tableFiles = {}; state.historicalNames = true; state.cache = {key:null}; return out; })()`);
        ok(nm.fromFile && nm.runs === 0 && nm.same && nm.hist && nm.teams > 2, 'period names off: today\'s table is still read from its file, with the same names as the page works out and no engine run');
        const fxs = [{home:nm.top[0], away:nm.top[1], date:nm.next, tournament:'Friendly', country:nm.top[0], neutral:false}, {home:nm.top[1], away:nm.top[2], date:nm.next, tournament:'FIFA World Cup qualification', neutral:true}];
        const SF = stakesFile(model, 'women', fxs), ids = Object.keys(SF.file.win);
        ok(SF.bad.length === 0 && SF.entries >= 24 && ids.length === Object.keys(SF.file.all).length && Object.values(SF.file.win).every(s => s.length === 5 && s.every(x => x.length === 2))
          && ids.some(k => /\|1\|/.test(k)) && ids.some(k => /\|0\|/.test(k)),
          'predictor: what a result would do to both ratings is read from the stakes file for every listed pairing, in each venue and kind of match, under both windows, with no engine run (' + SF.n + ' values)' + (SF.bad.length ? ' (' + SF.bad[0] + ')' : ''));
        ok(Object.keys(SF.file.xwin).length === ids.length && Object.keys(SF.file.xall).length === ids.length && Object.values(SF.file.xwin).every(s => s.length === 6 && s.every(x => x.length === 2)),
          'predictor: the likeliest scores\' effect on both ratings is in the stakes file for every goal difference up to five, and the published copy reads it back equal to the engine (checked with the stakes above)');
        const TA = clone(tfA(model, 'women', true)), A2 = clone(A), prevA = [Y - 1, Y - 2].map(y => clone(dayTables(model, 'women', y, true))), midA = Math.max(0, A2.days.length - 2);
        const ac = dcA(model, 'women', A2, midA, 0, prevA, null, TA), ar = dcA(model, 'women', A2, midA, 0, prevA, {maxBand:150, rankBy:'lower'}, TA);
        ok(A2.window === 'all' && ac.n > 50 && ac.bad.length === 0 && ar.bad.length === 0 && dcA(model, 'women', A2, midA, 0, prevA, null, null).bad[0] === 'the page did not use the file',
          'all time on a past date: the table rebuilt from the all-time year file equals the page\'s own, each match\'s ratings included (from today\'s all-time table file), also when ranked again; without that file the page works it out (' + ac.n + ' values)' + (ac.bad.length ? ' (' + ac.bad[0] + ')' : ar.bad.length ? ' (' + ar.bad[0] + ')' : ''));
        const filesA = {}, rfilesA = {}; let sbadA = [];
        for (let dec = Math.floor(+nm.first / 10) * 10; dec <= Y - 1; dec += 10){ const R = sdA(model, 'women', dec, true); if (!R.file.stamps.length) continue; filesA[dec] = clone(R.file); rfilesA[dec] = clone(R.ranks); sbadA = sbadA.concat(R.bad); }
        const daysA = {[Y]:A2, [Y - 1]:prevA[0], [Y - 2]:prevA[1]}, dateA = (Y - 1) + '-09-20', sa = seriesAllCheck(model, 'women', [dateA], filesA, rfilesA, daysA, TA);
        const bentA = clone(filesA); for (const F of Object.values(bentA)) for (const P of F.pts) for (const row of P) row[1] += 3;
        ok(sbadA.length === 0 && Object.values(filesA).every(F => F.all === true) && sa.pts > 0 && sa.altPts > 0 && sa.bad.length === 0 && seriesAllCheck(model, 'women', [dateA], bentA, rfilesA, daysA, TA).bad.length > 0,
          'all time on a past date: the chart read from the all-time series and year files equals one pass of the model, under every band limit (' + sa.pts + ' points, ' + sa.altPts + ' under the other limits, ' + sa.edge + ' on a rounding edge); a changed figure shows' + (sbadA.length ? ' (' + sbadA[0] + ')' : sa.bad.length ? ' (' + sa.bad[0] + ')' : ''));
      }
      /* The rank after each match under "all time": a file a team, equal to the page's own under every band limit and
         rank order, and read back with no piece of the engine. */
      { const {rankAllFiles} = await import('./precompute.mjs');
        const RA = rankAllFiles(model, 'women'), tk = Object.keys(RA.teams);
        ok(RA.bad.length === 0 && RA.n > 20 && tk.length > 2 && tk.every(k => RA.teams[k].length > 0 && RA.teams[k].every(r => r.length === 49 && r.slice(1).every(v => v >= 1))),
          'all time: a team\'s rank after each of its matches, read from its own file, equals the page\'s under every band limit and rank order (' + RA.n + ' ranks)' + (RA.bad.length ? ' (' + RA.bad[0] + ')' : '')); }
      { const {goalsYears, goalsCheck, seriesDecadeFile, seriesCheck, seriesCount} = await import('./precompute.mjs');
        const GY = goalsYears(model, 'women'), gc = goalsCheck(model, 'women', GY, [Y - 2, Y - 1, Y].filter(y => GY[y]));
        ok(GY[Y] && GY[Y].v === 1 && GY[Y].year === Y && gc.n > 0 && gc.bad.length === 0,
          'past dates: the goals figures read from a year\'s file equal the page\'s own on dates across the year (' + gc.n + ' values)' + (gc.bad.length ? ' (' + gc.bad[0] + ')' : ''));
        const date = (Y - 1) + '-09-20', files = {}, ledgers = {[Y - 1]:matchLedger(model, 'women', Y - 1), [Y - 2]:matchLedger(model, 'women', Y - 2), [Y - 3]:matchLedger(model, 'women', Y - 3)};
        const days = {[Y]:D, [Y - 1]:dayTables(model, 'women', Y - 1, false), [Y - 2]:dayTables(model, 'women', Y - 2, false)};
        let made = 0, sbad = []; const rfiles = {};
        for (let dec = Math.floor((Y - 13) / 10) * 10; dec <= Y - 1; dec += 10){ const R = seriesDecadeFile(model, 'women', dec); if (!R.file.stamps.length) continue;   // a decade before the archive begins
          files[dec] = JSON.parse(JSON.stringify(R.file)); rfiles[dec] = JSON.parse(JSON.stringify(R.ranks)); made += R.n; sbad = sbad.concat(R.bad); }
        const last = Math.floor((Y - 1) / 10) * 10;
        ok(made > 0 && sbad.length === 0 && files[last].v === 1 && files[last].stamps.length === seriesCount(model, 'women', last) && files[last].pts.length === files[last].stamps.length && files[last].pts[0][0].length === 5
          && files[last].stamps.every(t => { const d = new Date(t); return d.getUTCDate() === 1 && d.getUTCMonth() % 3 === 0; }),
          'past charts: the long series holds every team on the first day of each quarter, equal to the page\'s own (' + made + ' values)' + (sbad.length ? ' (' + sbad[0] + ')' : ''));
        const rledgers = Object.fromEntries(Object.entries(ledgers).map(([y, L]) => [y, {v:1, year:+y, rows:L.ranks}]));
        const sc = seriesCheck(model, 'women', [date], files, ledgers, days, {rfiles, rledgers});
        const bentRF = JSON.parse(JSON.stringify(rfiles)); for (const F of Object.values(bentRF)) for (const P of F.pts) for (const row of P) for (let k = 1; k < row.length; k++) if (row[k]) row[k] += 2;
        ok(sc.altPts > 0 && sc.bad.length === 0 && seriesCheck(model, 'women', [date], files, ledgers, days, {rfiles:bentRF, rledgers}).bad.length > 0,
          'past charts: under every other band limit the ranks read from the ranks files equal the page\'s own (' + sc.altPts + ' ranks), and a changed one shows' + (sc.bad.length ? ' (' + sc.bad[0] + ')' : ''));
        ok(sc.pts > 0 && sc.bad.length === 0, 'past charts: every team\'s chart for a past date, read from the files, has the same points, figures and ranks as the page\'s own, with no run of the engine (' + sc.pts + ' points, ' + sc.edge + ' on a rounding edge)' + (sc.bad.length ? ' (' + sc.bad[0] + ')' : ''));
        const bentS = JSON.parse(JSON.stringify(files)); for (const row of bentS[last].pts[0]) row[1] += 3;
        const bentL = JSON.parse(JSON.stringify(ledgers)); for (const F of Object.values(bentL)) for (const r of F.rows){ r[20] += 3; r[24] += 3; }
        ok(seriesCheck(model, 'women', [date], bentS, ledgers, days).bad.length > 0 && seriesCheck(model, 'women', [date], files, bentL, days).bad.length > 0,
          'past charts: a changed figure in the long series or in a match day\'s closing figures shows');
        model.run(`__pc = ${JSON.stringify(JSON.stringify({files, ledgers, days, date}))}`);
        const pc = model.run(`(() => { state.gender = 'women'; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.confs = new Set(); state.historicalNames = DEFAULTS.historicalNames;
          state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy; const X = JSON.parse(__pc), ao = Date.parse(X.date + 'T00:00:00Z'), out = {}, route = state.route;
          const set = (S) => { state.seriesFiles = {}; for (const [k, F] of Object.entries(S)) state.seriesFiles['women|' + k] = JSON.parse(JSON.stringify(F)); };
          state.asOf = ao; state.cache = {key:null}; state.dayCache = null; pubCache.key = null; state.route = 'team';
          const engine = getRatings().all.filter(r => !r.island && r.band <= 250).length;
          for (const [y, F] of Object.entries(X.ledgers)) state.ledgerFiles['women|' + y] = ledgerIndex(F);
          for (const [y, F] of Object.entries(X.days)) state.dayFiles['women|' + y] = F;
          set(X.files); out.off = snapsPast(snapKey()) === null;
          state.useTableFiles = true; state.cache = {key:null};
          let runs = 0; const rw = runWindow; runWindow = function(){ runs++; return rw.apply(this, arguments); };
          try {
            const S = snapsPast(snapKey()); out.on = !!S && S.fromFile === true && S.past === true && S.stamps[S.stamps.length - 1] === ao && S.stamps.length === pastStamps(ao).length + 1 && S.stamps.length > 1;
            out.band = Math.abs(bandCount(250) - engine) <= 1 && bandCount(0) >= engine;   // the table keeps a band to one decimal place: a team exactly on the limit can fall either side
            out.noRun = runs === 0;
            const dec = Object.keys(X.files).sort().pop(), stale = JSON.parse(JSON.stringify(X.files)); stale[dec].print += 1; set(stale); out.stale = snapsPast(snapKey()) === null;
            const short = JSON.parse(JSON.stringify(X.files)); delete short[dec]; set(short); out.missing = snapsPast(snapKey()) === null;
            set(X.files); state.maxBand = 300; out.setting = !(snapFileOk() && siteSettings()); state.maxBand = DEFAULTS.maxBand;
          } finally { runWindow = rw; }
          state.useTableFiles = false; state.ledgerFiles = {}; state.dayFiles = {}; state.seriesFiles = {}; state.dayCache = null; state.route = route;
          state.asOf = state.bounds.women.max; state.cache = {key:null}; pubCache.key = null;
          return out; })()`);
        ok(pc.off && pc.on && pc.band && pc.noRun && pc.stale && pc.missing && pc.setting,
          'past charts: the files are read in the published copy only, need every decade the window reaches and the same match list, and the count of teams inside a band limit comes from the table in view ' + JSON.stringify(pc)); 
        /* Best rank and peak rating to the day (Seb, 13 Nov 2026): from the match-day tables alone, the best rank a
           team held on any day of the twelve years ending on any date, under every band limit and in each order, and
           its highest rating. The lists equal a plain scan of the team's own daily series; on a date in view the
           page's own table can never beat them; a worsened file is caught; the page reads a file only when it fits. */
        { const {bestSeries, bestCheck} = await import('./precompute.mjs');
          const BD = model.run('state.bounds.women'), y0 = new Date(BD.min).getUTCFullYear(), dfs = {};
          for (let y = y0; y <= Y; y++) dfs[y] = y === Y ? D : JSON.parse(JSON.stringify(dayTables(model, 'women', y, false)));
          const BS = bestSeries(y => dfs[y] || null, {first:y0, last:Y, lastDay:Math.round(BD.max / 86400000), bands:model.run('BAND_OPTIONS'), cut:model.run('BAND_Z*RD_MAX')});
          const print = model.run('matchListPrint(state.matches.women)'), bfiles = Object.fromEntries([...BS.teams].map(([key, v]) => [key, {v:1, g:'women', key, asOf:BD.max, print, bands:model.run('BAND_OPTIONS'), ...v}]));
          const today = new Date(BD.max).toISOString().slice(0, 10), bc = bestCheck(model, 'women', [today, date], bfiles, dfs);
          const worse = JSON.parse(JSON.stringify(bfiles)); for (const F of Object.values(worse)){ for (const L of F.r) for (const x of L) if (x[1]) x[1] += 7; for (const x of F.pk) if (x[1] !== null) x[1] -= 50; }
          const names = model.run(`${JSON.stringify(Object.keys(bfiles))}.map(bestFileName)`);
          ok(BS.teams.size > 0 && BS.n > 0 && BS.bad.length === 0 && bc.n > 0 && bc.bad.length === 0 && bestCheck(model, 'women', [today], worse, dfs).bad.length > 0
            && new Set(names).size === names.length && names.every(x => /^[A-Za-z0-9-]+$/.test(x)),
            'best to the day: a team\'s best rank and peak rating over every day of the window, from the match-day tables, equal a plain scan (' + BS.n + ' answers) and agree with the page\'s table for the day under all twelve settings (' + bc.n + ' compared, ' + bc.held + ' exactly); a worsened file is caught' + (BS.bad.length ? ' (' + BS.bad[0] + ')' : bc.bad.length ? ' (' + bc.bad[0] + ')' : '')); }
      }
    }
  }
  const asked = [];
  const fake = async (url) => { asked.push(url);
    if (url.includes('/page/summary/')) return {ok:true, json:async () => url.includes('Spain') ? {thumbnail:{source:'https://upload.wikimedia.org/x/Spain_crest.svg.png'}} : {}};
    return {ok:true, arrayBuffer:async () => new Uint8Array([137, 80, 78, 71]).buffer}; };
  const r1 = await fillWikiImages(root, model, {fetchImpl:fake, pause:0, limit:50});
  const map = JSON.parse(fs.readFileSync(path.join(root, 'badges', 'wiki.json'), 'utf8'));
  ok(r1.asked > 0 && map['Spain national football team'] && map['Spain national football team'].file === fileFor('Spain national football team') + '.png', 'Wikipedia image saved under the article title');
  ok(Object.values(map).some(e => e.file === ''), 'articles without an image remembered as empty');
  const n = asked.length; await fillWikiImages(root, model, {fetchImpl:fake, pause:0, limit:50});
  ok(asked.length - n <= Math.max(0, r1.wanted - r1.asked), 'saved and recently checked titles are not asked again');
  const {buildIndex} = await import('./badges.mjs');
  ok(buildIndex(path.join(root, 'badges')).wiki['Spain national football team'], 'badge index lists the saved Wikipedia images');
}
// --- unit: upset alerts
{
  const {findUpsets, alertText} = await import('./upset-alerts.mjs');
  const now = Date.parse('2026-11-28T23:00:00Z');
  const es = [{id:'w|2026-11-28|Jamaica|Haiti', g:'women', date:'2026-11-28', home:'Jamaica', away:'Haiti', tournament:'Friendly', p:[0.62, 0.22, 0.16], result:[1, 2]},
    {id:'m|2026-11-28|Spain|Malta', g:'men', date:'2026-11-28', home:'Spain', away:'Malta', tournament:'Friendly', p:[0.9, 0.07, 0.03], result:[3, 0]},
    {id:'m|2026-11-28|C|D', g:'men', date:'2026-11-28', home:'C', away:'D', tournament:'Friendly', p:[0.85, 0.1, 0.05], result:[1, 1]},
    {id:'m|2026-11-20|A|B', g:'men', date:'2026-11-20', home:'A', away:'B', tournament:'Friendly', p:[0.9, 0.07, 0.03], result:[0, 1]}];
  const u = findUpsets(es, [], now);
  ok(u.length === 1 && u[0].e.home === 'Jamaica', 'upset alerts: only a recent win by a side under 20% (no draws, no old matches)');
  ok(findUpsets(es, ['w|2026-11-28|Jamaica|Haiti'], now).length === 0, 'upset alerts: an upset already posted is not posted again');
  ok(/Haiti a 16% chance/.test(alertText(u[0]).text), 'upset alerts: the text gives the winner\'s chance');
  { const {isResting} = await import('./lib/resting.mjs'), A = alertText(u[0]);
    ok(isResting('matchday') ? /#\/record\?v=live/.test(A.link) && !/matchday/.test(A.text) : /#\/matchday\?/.test(A.link),
      'upset alerts: while Matchday rests, the link goes to the forecast record'); }
}
/* Kick-off times on social posts: Toronto and UK time, with the weekday where a zone is on another day. */
{
  const {koText, BUILD:SB} = await import('./social.mjs');
  { /* The accuracy post only claims a lead where there is one. */
    const base = {type:'record', g:'men', since:2019, to:2026, n:7322, dec:5638, years:8, live:null};
    const level = SB.record({...base, hit:[79.07, 78.99, 75.98], score:[23.2, 21.4, 17.2], ahead:[0, 8, 8], split:[null, {n:316, us:106, them:102, draw:108}, {n:965, us:442, them:268, draw:255}]});
    ok(/level with World Elo and ahead of the FIFA method/.test(level.caption) && level.slides.length === 3 && !/Formline and World Elo: 316/.test(level.alts.join(' ')) && /Formline and FIFA method: 965/.test(level.alts.join(' ')),
      'social posts: the accuracy post says "level" for a lead under a point and leaves out a split that is not a clear win');
    const behind = SB.record({...base, hit:[76.0, 79.0, 75.5], score:[19, 21, 17], ahead:[0, 2, 6], split:[null, {n:300, us:90, them:120, draw:90}, {n:60, us:20, them:22, draw:18}]});
    ok(/behind World Elo and level with the FIFA method/.test(behind.caption) && behind.slides.length === 2 && /2 of the 8 years/.test(behind.alts[1]), 'social posts: the accuracy post says so when Formline is behind, and shows no split slide');
  }
  { /* The window recap brings in World Elo and the FIFA method only when Formline picked at least as many winners as both. */
    const w = {type:'windowRecord', mode:'final', g:'men', from:'2026-11-12', to:'2026-11-17', n:158, hits:104, tally:{n:158, dec:120, won:104, draws:38, close:12},
      byG:{men:{n:121, hits:79, dec:92, won:79, draws:29, close:9}, women:{n:37, hits:25, dec:28, won:25, draws:9, close:3}}, strong:{n:41, hits:37}, ups:[]};
    const up = SB.windowRecord({...w, cmp:{n:118, us:96, elo:93, fifa:88}}), down = SB.windowRecord({...w, mode:'mid', cmp:{n:118, us:90, elo:93, fifa:88}}), few = SB.windowRecord({...w, cmp:{n:12, us:11, elo:9, fifa:8}});
    ok(up.slides.length === 2 && /Formline 96, World Elo 93, FIFA method 88/.test(up.caption) && /12–17 November: Formline picked the winner in 104 of the 120 matches that had one \(87%\); 38 draws, 12 of which it had as toss-ups\./.test(up.caption) && /Men's: 79 of 92 winners picked/.test(up.caption) && /Draws it had as a toss-up<\/span><span><b>12<\/b> of 38/.test(up.slides[0]),
      'social posts: the window recap gives the winners picked, the draws apart and, when Formline led, the comparison');
    ok(down.slides.length === 1 && !/World Elo/.test(down.caption + down.xText) && /so far/.test(down.caption) && few.slides.length === 1, 'social posts: the window recap leaves the comparison out when Formline trailed either, or on too few matches');
  }
  { /* The day's roundup adds its "good day" slide only on a good day when Formline picked at least as many winners as both. */
    const row = (i, hit) => ({g:'men', home:'Home ' + i, away:'Away ' + i, hs:hit ? 2 : 0, as:hit ? 0 : 1, comp:'Friendly', hf:null, af:null, p:[60, 25, 15], call:0, o:hit ? 0 : 2, hit, top:i});
    const day = (hits, n, cmp) => SB.roundup({type:'roundup', g:'men', day:'2026-11-12', dayTxt:'Thursday 12 November', n, hits, tally:{n, dec:n, won:hits, draws:0, close:0}, list:Array.from({length:n}, (_, i) => ({...row(i, i < hits), v:i < hits ? 'right' : 'wrong'})), ups:[], big:null, win:{n, hits, dec:n, won:hits, draws:0, close:0}, cmp});
    const best = day(10, 12, {n:12, us:10, elo:9, fifa:8}), poor = day(6, 12, {n:12, us:6, elo:5, fifa:4}), behind = day(10, 12, {n:12, us:10, elo:11, fifa:8}), none = day(10, 12, null);
    ok(best.slides.length === poor.slides.length + 1 && /Formline 10, World Elo 9, FIFA method 8/.test(best.caption) && /Formline picked <em>10 of 12<\/em> winners yesterday/.test(best.slides[0]), 'social posts: a good day that beat World Elo and the FIFA method says so');
    ok(!/World Elo/.test(poor.caption + behind.caption + none.caption) && behind.slides.length === poor.slides.length && none.slides.length === poor.slides.length, 'social posts: no comparison on a poor day, or when Formline trailed, or without the figures');
  }
  { /* Draws: the day is summed up by the winners picked; a draw in a toss-up is marked as called close, any other draw as wrong. */
    const mk = (i, p, hs, as, v) => ({g:'men', home:'Home ' + i, away:'Away ' + i, hs, as, comp:'Friendly', hf:null, af:null, p, call:p.indexOf(Math.max(...p)), o:hs > as ? 0 : hs < as ? 2 : 1, hit:v === 'right', v, top:i});
    const list = [mk(0, [60, 25, 15], 2, 0, 'right'), mk(1, [55, 26, 19], 1, 0, 'right'), mk(2, [70, 19, 11], 3, 1, 'right'), mk(3, [20, 27, 53], 0, 2, 'right'), mk(4, [48, 28, 24], 2, 1, 'right'),
      mk(5, [39, 31, 30], 1, 1, 'close'), mk(6, [59, 25, 16], 1, 1, 'wrong'), mk(7, [62, 22, 16], 0, 1, 'wrong')];
    const post = SB.roundup({type:'roundup', g:'men', day:'2026-11-12', dayTxt:'Thursday 12 November', n:8, hits:5, tally:{n:8, dec:6, won:5, draws:2, close:1}, list, ups:[], big:null, win:{n:8, hits:5, dec:6, won:5, draws:2, close:1}, cmp:null});
    ok(/Formline picked the winner in 5 of the 6 matches that had one; 2 draws, 1 of which it had as a toss-up\./.test(post.caption) && (post.caption.match(/🟡/g) || []).length === 1 && (post.caption.match(/❌/g) || []).length === 2
      && /Formline picked <em>5 of 6<\/em> winners/.test(post.slides[0]) && /&asymp;/.test(post.slides[0]) && /5 of 6 winners picked/.test(post.title),
      'social posts: a day with draws counts winners picked, and marks a toss-up draw as called close');
    const {callVerdict:cv, callCounts:cc, drawsLine:dl} = await import('./pages.mjs');
    const page = model => model.run(`[callVerdict([0.39, 0.31, 0.30], 1), callVerdict([0.45, 0.30, 0.25], 1), callVerdict([0.45, 0.30, 0.25], 0), callVerdict([0.34, 0.31, 0.35], 0), JSON.stringify(callCounts([{p:[0.39, 0.31, 0.30], outcome:1}, {p:[0.6, 0.25, 0.15], outcome:1}, {p:[0.6, 0.25, 0.15], outcome:0}, {p:[0.6, 0.25, 0.15], outcome:2}]))]`);
    const {loadModel:lm} = await import('./lib/model.mjs'), got = page(lm(path.join(HERE, '..', 'index.html')));
    ok(got.slice(0, 4).join() === 'close,wrong,right,wrong' && got[4] === JSON.stringify({n:4, decided:2, won:1, draws:2, close:1})
      && [cv([0.39, 0.31, 0.30], 1), cv([0.45, 0.30, 0.25], 1), cv([0.45, 0.30, 0.25], 0), cv([0.34, 0.31, 0.35], 0)].join() === 'close,wrong,right,wrong'
      && JSON.stringify(cc([{p:[0.39, 0.31, 0.30], outcome:1}, {p:[0.6, 0.25, 0.15], outcome:1}, {p:[0.6, 0.25, 0.15], outcome:0}, {p:[0.6, 0.25, 0.15], outcome:2}])) === got[4]
      && dl({draws:5, close:2}) === '5 draws, 2 of which Formline had as toss-ups' && dl({draws:1, close:1}) === '1 draw, which Formline had as a toss-up' && dl({draws:0, close:0}) === 'no draws',
      'draws: a drawn toss-up is called close, any other draw is wrong, and the site and the static pages agree');
  }
  { /* Women's windows (20 Nov 2026): a day of one game says whose matches they are, a mixed day marks each row, competition
       names are short enough for a row, and with one post a day yesterday's results ride along as the last slide. */
    const {gameOf, slideComp} = await import('./social.mjs');
    const r = (g, i, comp) => ({g, home:'Home ' + i, away:'Away ' + i, hf:null, af:null, p:[60, 25, 15], call:0, kickoff:'2026-11-27T19:00:00+00:00', comp, top:i});
    const day = (gs, extra) => SB.today({type:'today', day:'2026-11-27', dayTxt:'Friday 27 November', n:5, list:gs.map((g, i) => r(g, i, i ? 'Friendly' : g === 'women' ? "FIFA Women's World Cup qualification" : 'FIFA World Cup qualification')), ...extra});
    const W = day(['women', 'women', 'women', 'women', 'women']), M = day(['men', 'men', 'men', 'men', 'men']), X = day(['women', 'men', 'women', 'men', 'men']);
    ok(gameOf([{g:'women'}, {g:'women'}]) === "Women's" && gameOf([{g:'men'}]) === "Men's" && gameOf([{g:'women'}, {g:'men'}]) === '' && gameOf([]) === ''
      && slideComp("FIFA Women's World Cup qualification", "Women's") === 'World Cup qualifying' && slideComp("FIFA Women's World Cup qualification", '') === "Women's World Cup qualifying"
      && slideComp("UEFA Women's Nations League", "Women's") === 'UEFA Nations League' && slideComp('FIFA World Cup qualification', "Men's") === 'World Cup qualifying' && slideComp('Friendly', '') === 'Friendly',
      'social posts: whose matches a day covers, and competition names short enough for a row');
    ok(/Women's matchday · Friday 27 November · 5 matches/.test(W.slides[0]) && /World Cup qualifying/.test(W.slides[0]) && !/FIFA/.test(W.slides[0]) && /^Women's international football today/.test(W.caption) && /biggest women's matches/.test(W.xText) && /^Women's international matches today/.test(W.alts[0])
      && /Men's matchday · Friday/.test(M.slides[0]) && /^Men's international football today/.test(M.caption) && !/women/i.test(M.caption.split('#')[0]),
      'social posts: a women\'s day says so on the slide, in the caption, in the X post and in the alt text; a men\'s day likewise');
    ok(/>Matchday · Friday 27 November/.test(X.slides[0]) && /Women · /.test(X.slides[0]) && /Men · /.test(X.slides[0]) && /Women's World Cup qualifying/.test(X.slides[0]) && /Home 0 v Away 0 \(women\)/.test(X.caption) && !/Home 1 v Away 1 \(women\)/.test(X.caption) && /^International football today/.test(X.caption),
      'social posts: a day with both games marks each row and each caption line instead');
    const res = (i, hit) => ({g:'women', home:'Home ' + i, away:'Away ' + i, hs:hit ? 2 : 0, as:hit ? 0 : 1, comp:'Friendly', hf:null, af:null, p:[60, 25, 15], call:0, o:hit ? 0 : 2, hit, v:hit ? 'right' : 'wrong', top:i});
    const yd = {type:'roundup', g:'women', day:'2026-11-26', dayTxt:'Thursday 26 November', n:5, hits:4, tally:{n:5, dec:5, won:4, draws:0, close:0}, list:[0, 1, 2, 3, 4].map(i => res(i, i < 4)), ups:[], big:null, win:{n:5, hits:4, dec:5, won:4, draws:0, close:0}, cmp:null};
    const WY = day(['women', 'women', 'women', 'women', 'women'], {yday:yd}), RY = SB.roundup(yd);
    ok(WY.slides.length === W.slides.length + 1 && WY.slides[WY.slides.length - 1] === RY.slides[0] && /Women's results · Thursday 26 November/.test(RY.slides[0]) && /^Women's international football results/.test(RY.caption)
      && /Yesterday, Thursday 26 November: Formline picked the winner in 4 of the 5 matches that had one; no draws\. The results are on the last slide\./.test(WY.caption) && WY.alts.length === W.alts.length + 1 && !/Yesterday/.test(W.caption),
      'social posts: with one post a day, yesterday\'s results are the last slide of today\'s matches and a line in the caption');
  }
  /* A window that is one game's asks the day's post for that game first (21 Nov 2026): the collectors that pick a match,
     a meeting, a tournament or the movers can be kept to one game, and the window says whose it is. */
  { const src = fs.readFileSync(path.join(HERE, 'social', 'collect.js'), 'utf8'), post = fs.readFileSync(path.join(HERE, 'social.mjs'), 'utf8');
    const gamesOf = new Function(src.match(/const gamesOf = [^\n]+/)[0] + ' return gamesOf;')();
    ok(gamesOf('women').join() === 'women' && gamesOf('men').join() === 'men' && gamesOf().join() === 'men,women' && gamesOf('x').join() === 'men,women'
      && ['match', 'spotlight', 'tieIn', 'rivalry', 'tournament', 'rankings'].every(t => new RegExp('S\\.' + t + ' = async \\(\\{[^}]*\\bonly\\b').test(src))
      && /by\.women >= 0\.8 \* n \? 'women'/.test(src) && /only:win\.g/.test(post) && /d1\.g === win\.g/.test(post),
      'social posts: in a window that is one game\'s, a thin day looks for a post about that game first'); }
  /* 22 Nov 2026, after the Copa América 1979 post said "in Chile" and "a 8% chance": the past-tournament post takes only
     editions settled by one final and names a host only where there was one; "an" before 8, 11, 18 and the eighties;
     two legs and a third match are "1st leg", "2nd leg", "play-off" on the page. */
  { const src = fs.readFileSync(path.join(HERE, 'social', 'collect.js'), 'utf8'), post = fs.readFileSync(path.join(HERE, 'social.mjs'), 'utf8'), pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const {aPct} = await import('./social.mjs');
    ok(aPct(8) === 'an 8%' && aPct(11) === 'an 11%' && aPct(18) === 'an 18%' && aPct(80) === 'an 80%' && aPct(85) === 'an 85%' && aPct(7) === 'a 7%' && aPct(12) === 'a 12%' && aPct(81) === 'an 81%' && aPct(28) === 'a 28%' && aPct(1) === 'a 1%'
      && !/had (just )?a \$\{/.test(post) && !/'given a '/.test(post), 'social posts: "an 8% chance", "a 12% chance"');
    ok(/fins\.length === 1 && st\.get\(fins\[0\]\) === 'Final' \? fins\[0\] : null; if \(!fin\) continue;/.test(src) && /k > 4 \|\| \(k > 1 && k\*2 > e\.teams\.size\) \? ''/.test(src) && /n < 0\.9\*all/.test(src)
      && /j === 0 \? ', 1st leg' : j === 1 \? ', 2nd leg' : ', play-off'/.test(pg) && /, play-off\$\/, ' \(play-off\)'/.test(post),
      'social posts: a past tournament is posted only if one final settled it, and it has a host only where there was one; a third match after two legs is the play-off'); }
  /* A coming match's day is the day in Toronto, where a kick-off time is known (22 Nov 2026): USA v El Salvador at 01:30
     UTC on Saturday 28 November is "Friday 27 November, 8:30 PM ET / 1:30 AM UK (Sat)", not "Saturday ..., 8:30 PM ET (Fri)". */
  { const src = fs.readFileSync(path.join(HERE, 'social', 'collect.js'), 'utf8'), post = fs.readFileSync(path.join(HERE, 'social.mjs'), 'utf8');
    const dayTxt = new Function(src.match(/const dayTxt = [^\n]+/)[0] + ' return dayTxt;')();
    const fxDayTxt = new Function('dayTxt', src.match(/const fxDayTxt = [^\n]+\n[^\n]+/)[0] + ' return fxDayTxt;')(dayTxt);
    const torDay = new Function(post.match(/const torDay = [^\n]+/)[0] + ' return torDay;')();
    ok(fxDayTxt({kickoff:'2026-11-28T01:30:00+00:00', date:'2026-11-28'}) === 'Friday 27 November' && fxDayTxt({kickoff:'', date:'2026-11-28'}) === 'Saturday 28 November'
      && fxDayTxt({kickoff:'2026-11-14T19:45:00+00:00', date:'2026-11-14'}) === 'Saturday 14 November' && torDay('2026-11-28T01:30:00+00:00') === '2026-11-27'
      && koText('2026-11-28T01:30:00+00:00', torDay('2026-11-28T01:30:00+00:00')) === '8:30 PM ET · 1:30 AM UK (Sat)'
      && (src.match(/day:fxDayTxt\(/g) || []).length === 5 && !/day:dayTxt\(Date\.parse\(/.test(src) && !/utcDay/.test(post),
      'social posts: a coming match is named by its day in Toronto, and the UK time says when it falls on the next day'); }
  /* The Victory Internationals of 1945–46 (22 Nov 2026): the nine the archive holds are left out, each with its reason, and
     Scotland's two with Belgium and Switzerland, full internationals for both sides, are not touched. */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const rows = [...pg.matchAll(/\{date:'(194[56]-\d\d-\d\d)', home:'([^']+)', away:'([^']+)', score:'(\d+-\d+)', drop:'((?:[^'\\]|\\.)*)'\}/g)].map(m => m.slice(1));
    const key = rows.map(r => r.slice(0, 4).join('|')).sort().join(';');
    ok(rows.length === 9 && key === ['1945-05-26|England|France|2-2', '1945-07-21|Switzerland|England|3-1', '1945-09-15|Northern Ireland|England|0-1', '1945-10-20|England|Wales|0-1', '1946-01-19|England|Belgium|2-0',
        '1946-04-13|Scotland|England|1-0', '1946-04-24|England|Scotland|2-2', '1946-05-11|England|Switzerland|4-1', '1946-05-19|France|England|2-1'].sort().join(';')
      && rows.every(r => /Victory International|Bolton Disaster Fund/.test(r[4]) && /RSSSF/.test(r[4])) && !/date:'1946-01-23'|date:'1946-05-15'/.test(pg),
      'the Victory Internationals of 1945–46: nine left out with their reason; Scotland\'s two full internationals stay'); }
  /* The rival pairs checked against outside lists (22 Nov 2026): six archive rows that only one association counts are
     left out with their reason, the three La Manga rows of 2000 are gone from the hand-added list, and the thirteen
     matches found in two records are in it, each naming its records. */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const drop = (d, h, a, sc) => new RegExp("\\{date:'" + d + "', home:'" + h + "', away:'" + a + "', score:'" + sc + "', drop:'[^\\n]*RSSSF").test(pg);
    const set = (d, h, a, sc, what) => new RegExp("\\{date:'" + d + "', home:'" + h + "', away:'" + a + "', score:'" + sc + "', set:\\{" + what + "\\}, note:'[^\\n]*RSSSF").test(pg);
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1970-09-13,Norway,Sweden,2,4,Nordic Championship,', '1983-05-19,Denmark,Norway,2,2,Olympic Games qualification,', '1983-08-17,Norway,Denmark,1,1,Olympic Games qualification,',
      '1971-08-20,Malaysia,Singapore,4,2,Merdeka Tournament,', "1978-05-05,Malaysia,Singapore,3,2,King's Cup,", '1965-02-27,Kenya,Uganda,3,0,African Cup of Nations qualification,',
      '1965-03-13,Uganda,Kenya,3,1,African Cup of Nations qualification,', '1972-10-08,Uganda,Kenya,2,0,Friendly,', '1981-07-25,Kenya,Uganda,0,0,Friendly,', '1986-12-12,Kenya,Uganda,3,0,Friendly,',
      '1991-06-27,Uganda,Kenya,0,0,Friendly,', '1996-05-05,Kenya,Uganda,2,1,Friendly,', '1996-05-07,Kenya,Uganda,1,0,Friendly,'];
    ok(drop('2018-01-11', 'Denmark', 'Sweden', '0-1') && drop('1981-02-28', 'Norway', 'Sweden', '2-4') && drop('1950-06-25', 'Denmark', 'Norway', '1-4') && drop('1957-07-12', 'Denmark', 'Norway', '1-3')
      && drop('1983-09-03', 'Malaysia', 'Singapore', '0-0') && drop('1983-09-10', 'Singapore', 'Malaysia', '0-1')
      && set('1971-08-23', 'Singapore', 'Malaysia', '2-4', 'hs:2, as:2') && !/'1971-10-30', home:'Malaysia'/.test(pg) && /\{date:'1982-11-10', home:'Singapore', away:'Malaysia', score:'3-1', drop:/.test(pg) && set('1984-08-18', 'Singapore', 'Malaysia', '1-1', 'hs:0, as:0')
      && set('1932-08-25', 'Uganda', 'Kenya', '13-1', 'ts:Date\\.UTC\\(1932, 11, 14\\)') && set('1935-05-11', 'Kenya', 'Uganda', '1-3', 'ts:Date\\.UTC\\(1936, 2, 28\\)')
      && set('1938-10-10', 'Kenya', 'Uganda', '1-3', 'ts:Date\\.UTC\\(1938, 2, 26\\)') && set('1939-11-28', 'Uganda', 'Kenya', '5-2', 'ts:Date\\.UTC\\(1939, 2, 25\\)')
      && set('1944-11-07', 'Kenya', 'Uganda', '2-1', 'ts:Date\\.UTC\\(1944, 2, 25\\)') && set('1965-09-28', 'Uganda', 'Kenya', '2-2', 'hs:2, as:3') && set('1966-11-30', 'Uganda', 'Kenya', '1-2', 'ts:Date\\.UTC\\(1966, 9, 8\\)')
      && !mf.some(l => /^2000-0[12]-\d\d,(Sweden|Norway|Finland),Denmark,/.test(l))
      && added.every(a => { const r = row(a); return r.length === 1 && /RSSSF/.test(r[0]) && /World Football Elo Ratings|Wikipedia/.test(r[0]); }),
      'rival pairs checked against outside lists: one-sided matches left out, wrong dates and a score put right, and thirteen missing matches added with two records each'); }
  /* The country-by-country check of older matches (begun 22 Nov 2026): Kenya and Uganda. Each added row names Elo and
     RSSSF's list for the country; the row two days after an archive match of the same two teams is marked separate;
     matches RSSSF marks as doubtful are not in the list. */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1963-11-10,Ethiopia,Kenya,7,1,Olympic Games qualification,', '1965-02-14,Kenya,Ethiopia,3,2,African Cup of Nations qualification,', '1965-04-04,Ethiopia,Kenya,2,1,', '1965-04-11,Sudan,Kenya,4,2,',
      '1965-04-25,Kenya,Sudan,1,1,', '1967-12-19,Kenya,Zambia,3,4,', '1974-10-26,Tanzania,Kenya,0,0,CECAFA Cup,', '1976-07-02,Kenya,Mauritius,4,3,', '1987-06-27,Egypt,Kenya,4,0,Olympic Games qualification,',
      '1987-11-15,Zambia,Uganda,5,0,Olympic Games qualification,', '1996-11-14,Uganda,Rwanda,3,2,', '1997-01-05,Kenya,Malawi,0,0,', '1999-04-04,Uganda,Kenya,0,0,', '2003-05-28,Uganda,Tanzania,3,1,'];
    ok(added.every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /RSSSF \((Kenya|Uganda) international matches\)/.test(r[0]); })
      && /,TRUE$/.test(row('1967-12-19,Kenya,Zambia,3,4,')[0] || '')
      && !['1965-04-12,Sudan,Kenya', '1973-12-15,Kenya,Lesotho', '1991-11-11,Tanzania,Kenya', '2008-07-06,Malawi,Kenya', '1972-10-29,Uganda,Libya'].some(a => row(a).length),
      'older matches, Kenya and Uganda: added rows name both records, the second Jamhuri match is marked separate, and doubtful matches stay out'); }
  /* The same check for Tanzania, Ethiopia, Zambia and Malawi: rows name Elo and an RSSSF list, annulled qualifiers say
     so, asterisked and Southern Rhodesian matches stay out, and two archive dates are moved. */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1956-01-29,Ethiopia,Egypt,1,4,Olympic Games qualification,', '1973-07-07,Tanzania,Ethiopia,3,0,', '1974-10-30,Tanzania,Zambia,1,0,CECAFA Cup,', '1976-03-28,Zambia,Sudan,2,2,Olympic Games qualification,',
      '1983-10-02,Zimbabwe,Ethiopia,3,2,', '1988-01-31,Ghana,Zambia,1,0,', '1996-12-21,Zimbabwe,Zambia,2,2,', '2003-03-26,Ethiopia,Benin,3,0,', '2010-12-04,Tanzania,Burundi,2,0,CECAFA Cup,', '2013-07-06,Malawi,Mozambique,0,1,'];
    const annulled = ['1992-08-15,Tanzania,Ghana,2,2,', '1992-08-30,Liberia,Tanzania,1,1,', '1995-01-22,Lesotho,Malawi,0,2,', '2000-09-02,Uganda,Guinea,3,1,', '2008-05-31,Morocco,Ethiopia,3,0,', '2008-06-08,Ethiopia,Rwanda,1,2,', '2008-06-13,Mauritania,Ethiopia,0,1,', '2008-06-22,Ethiopia,Mauritania,6,1,'];
    ok(added.concat(annulled).every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /RSSSF \(/.test(r[0]); })
      && annulled.every(a => /annulled/.test(row(a)[0]))
      && !['1967-03-25,Malawi,Zimbabwe', '1969-05-04,Zimbabwe,Malawi', '1964-07-20,Zambia,Malawi', '1975-06-07,Tanzania,Congo', '1974-12-08,Ethiopia,China', '1976-03-02,Malawi,Lesotho'].some(a => row(a).length)
      && /\{date:'1976-02-08', home:'Malawi', away:'Lesotho', score:'4-1', set:\{ts:Date\.UTC\(1976, 1, 28\)\}/.test(pg) && /\{date:'1989-12-01', home:'Botswana', away:'Zambia', score:'2-1', set:\{ts:Date\.UTC\(1989, 9, 1\)\}/.test(pg),
      'older matches, Tanzania, Ethiopia, Zambia and Malawi: added rows name both records, annulled qualifiers say so, doubtful matches stay out, two dates moved'); }
  /* The same check for Mozambique, Eswatini, Lesotho and Congo: rows name Elo and an RSSSF list, annulled qualifiers
     say so, the CEMAC Cup and asterisked matches stay out, and two Congo matches move from 1964 to 1965. */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1961-12-27,Congo,Niger,10,0,', '1976-07-11,Cameroon,Congo,3,2,Central African Games,', '1975-07-23,Cameroon,Congo,3,1,UDEAC Cup,', '1983-03-06,Mozambique,Lesotho,3,0,Olympic Games qualification,',
      '1985-07-07,Guinea-Bissau,Mozambique,3,3,', '1987-06-21,Zimbabwe,Eswatini,6,1,Olympic Games qualification,', '1988-07-31,Botswana,Eswatini,2,1,', '2001-01-06,Namibia,Lesotho,1,0,', '2012-02-22,Namibia,Mozambique,3,0,'];
    const annulled = ['1992-08-30,Congo,Chad,2,0,', '1994-09-04,Congo,Gambia,1,1,', '1995-04-09,Gambia,Congo,1,1,', '1994-09-04,Zimbabwe,Lesotho,5,0,', '1994-11-13,Lesotho,Cameroon,2,0,', '1995-01-08,DR Congo,Lesotho,3,0,',
      '1995-04-09,Lesotho,Zimbabwe,0,2,', '1995-06-04,Cameroon,Lesotho,4,1,', '1999-01-24,Ghana,Mozambique,1,0,'];
    ok(added.concat(annulled).every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /RSSSF \(/.test(r[0]); })
      && annulled.every(a => /annulled/.test(row(a)[0]))
      && !mf.some(l => /^200[3-7]-\d\d-\d\d,(Congo|Gabon|Chad|Equatorial Guinea),(Congo|Gabon|Chad|Equatorial Guinea|Central African Republic),\d+,\d+,(Friendly|CEMAC)/.test(l) && /RSSSF \(Congo/.test(l))
      && !['1981-04-19,Zimbabwe,Mozambique', '1977-12-30,Cameroon,Congo', '2013-03-13,Mozambique,Eswatini', '1988-09-30,Botswana,Zimbabwe'].some(a => row(a).length)
      && /\{date:'1964-02-14', home:'Congo', away:'Cameroon', score:'4-4', set:\{ts:Date\.UTC\(1965, 1, 14\)\}/.test(pg) && /\{date:'1964-03-28', home:'Congo', away:'Chad', score:'11-0', set:\{ts:Date\.UTC\(1965, 2, 28\)\}/.test(pg),
      'older matches, Mozambique, Eswatini, Lesotho and Congo: added rows name both records, annulled qualifiers say so, the CEMAC Cup and doubtful matches stay out, two dates moved'); }
  /* The same check for Ghana, Cameroon, Gabon, Chad, the Central African Republic and DR Congo (25 Nov 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1963-02-24,Ghana,Nigeria,5,0,', '1982-08-17,Ghana,South Korea,1,0,Merdeka Tournament,', '1987-11-14,Cameroon,Ghana,2,2,Olympic Games qualification,', '1965-04-16,Cameroon,Chad,9,0,All-African Games qualification,',
      '1976-07-07,Gabon,Cameroon,0,0,Central African Games,', '1992-07-19,Cameroon,Egypt,0,1,', '1964-07-12,Gabon,Chad,2,1,', '2011-02-08,Equatorial Guinea,Chad,2,0,', '1961-12-26,Central African Republic,Burkina Faso,1,1,',
      '1965-04-16,DR Congo,Central African Republic,8,2,', '1990-06-29,Angola,DR Congo,0,2,'];
    const annulled = ['1992-08-30,Ghana,Burkina Faso,3,0,', '1994-11-12,Gambia,Ghana,1,2,', '1998-10-04,Cameroon,Ghana,1,3,'];
    ok(added.concat(annulled).every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /RSSSF \(/.test(r[0]); })
      && annulled.every(a => /annulled/.test(row(a)[0]))
      && !['1968-10-02,Bulgaria,Ghana', '1978-05-29,China,Ghana', '1954-05-31,Ghana,Tunisia', '1973-04-22,Ivory Coast,Central African Republic', '2003-05-30,Cameroon,Iran'].some(a => row(a).length)
      && mf.filter(l => /^200[3-7]-\d\d-\d\d,[^,]+,[^,]+,\d+,\d+,CEMAC Cup,/.test(l)).length === 24 && mf.filter(l => /,CEMAC Cup,/.test(l)).every(l => /FIFA match data/.test(l) && !/^[^,]+,(Cameroon,|[^,]+,Cameroon,)/.test(l))
      && mf.some(l => l.startsWith('2006-03-14,Chad,Gabon,2,2,CEMAC Cup,Bata,Equatorial Guinea,TRUE,Gabon,')) && mf.some(l => l.startsWith('2007-03-16,Gabon,Congo,0,1,CEMAC Cup,'))
      && /'CEMAC Cup\|2006':\[\['Equatorial Guinea'\], \['Cameroon amateur team'\], \['Gabon'\]\]/.test(pg)
      && /\{date:'1965-04-14', home:'Ghana', away:'DR Congo', score:'4-1', set:\{ts:Date\.UTC\(1965, 0, 3\)\}/.test(pg) && /\{date:'1971-10-27', home:'Ghana', away:'Togo', score:'0-1', set:\{ts:Date\.UTC\(1971, 5, 27\)\}/.test(pg)
      && /\{date:'1967-01-22', home:'DR Congo', away:'Congo', score:'4-1', set:\{ts:Date\.UTC\(1966, 6, 3\)\}/.test(pg),
      'older matches, Ghana, Cameroon, Gabon, Chad, Central African Republic and DR Congo: added rows name both records, annulled qualifiers say so, doubtful matches stay out, three dates moved; the CEMAC Cup comes from FIFA\u2019s record, without Cameroon\u2019s amateur side'); }

  /* The same check for West and North Africa (26 Nov 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1964-12-29,Nigeria,Burkina Faso,6,1,All-African Games qualification,', '1972-10-01,Benin,Burkina Faso,3,2,All-African Games qualification,,Dahomey,', '1975-06-12,Mali,Senegal,3,1,Friendly,,Guinea-Bissau,TRUE,',
      '1977-03-31,Ivory Coast,Burkina Faso,2,0,African Cup of Nations qualification,', '1983-07-09,Nigeria,Togo,2,1,Olympic Games qualification,', '1987-06-28,Liberia,Nigeria,2,1,Olympic Games qualification,',
      '1997-10-03,Kuwait,Mali,8,1,', '1961-09-06,Egypt,Libya,2,1,Pan Arab Games,,Morocco,TRUE,', '1964-04-25,Morocco,Uruguay,0,1,', '1979-09-23,Algeria,Tunisia,1,1,Mediterranean Games,,Yugoslavia,TRUE,',
      '1988-01-30,Nigeria,Algeria,2,0,Olympic Games qualification,', '1996-05-26,Oman,Algeria,0,1,', '1996-05-28,Oman,Algeria,0,1,', '1999-01-22,Algeria,Tunisia,0,1,African Cup of Nations qualification,'];
    const annulled = ['1992-08-16,Burkina Faso,Liberia,1,1,', '1992-08-16,Senegal,Togo,2,0,', '1993-04-23,Algeria,Togo,4,0,', '1994-11-13,Guinea-Bissau,Senegal,1,4,', '1995-01-07,Sierra Leone,Gambia,2,0,', '1996-10-06,Sudan,Zimbabwe,0,3,',
      '1998-10-03,Morocco,Sierra Leone,3,0,', '1998-10-04,Burkina Faso,Nigeria,0,0,', '1999-01-23,Nigeria,Burundi,2,0,', '1999-02-28,Senegal,Nigeria,1,1,', '2000-06-18,Guinea,Zimbabwe,3,0,', '2000-07-09,Burkina Faso,Guinea,2,3,'];
    const abandoned = ['1961-12-10,Tunisia,Nigeria,2,2,', '1978-03-16,Nigeria,Tunisia,1,1,African Cup of Nations,,Ghana,TRUE,'];
    ok(added.concat(annulled, abandoned).every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /RSSSF \(/.test(r[0]); })
      && annulled.every(a => /annulled/.test(row(a)[0])) && abandoned.every(a => /shown as abandoned and not rated/.test(row(a)[0]))
      && /\{date:'1961-12-10', home:'Tunisia', away:'Nigeria', score:'2-2', awarded:\[2, 0\], ab:1/.test(pg) && /\{date:'1978-03-16', home:'Nigeria', away:'Tunisia', score:'1-1', awarded:\[2, 0\], ab:1/.test(pg)
      && !['1987-01-30,Liberia,Nigeria', '1987-02-08,Nigeria,Togo', '1991-06-27,Nigeria,Burkina Faso', '2010-01-06,Nigeria,Zambia', '1965-09-02,Libya,Oman', '1958-05-03,Tunisia,Algeria',
        '1979-12-24,Algeria,Morocco', '1975-06-14,Guinea-Bissau,Senegal', '2010-12-05,Ivory Coast,Sudan'].some(a => row(a).length)
      && /\{date:'1967-08-16', home:'Togo', away:'Ivory Coast', score:'0-2', set:\{ts:Date\.UTC\(1967, 3, 9\)\}/.test(pg) && /\{date:'1967-11-15', home:'Burkina Faso', away:'Mali', score:'0-1', set:\{ts:Date\.UTC\(1967, 1, 12\)\}/.test(pg)
      && /\{date:'1967-09-27', home:'Mali', away:'Burkina Faso', score:'4-0', set:\{ts:Date\.UTC\(1967, 1, 26\)\}/.test(pg),
      'older matches, West and North Africa: added rows name both records, annulled qualifiers say so, the two abandoned Nigeria v Tunisia matches are marked, doubtful matches and under-20 sides stay out, three dates moved'); }

  /* The same check for the rest of Africa (26 Nov 2026, evening). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1961-09-08,Egypt,Lebanon,4,0,Pan Arab Games,', '1976-07-01,Burundi,Rwanda,6,2,Central African Games,', '1981-06-23,Angola,Madagascar,0,0,', '1987-10-04,Zimbabwe,Nigeria,0,0,Olympic Games qualification,',
      '1987-10-17,Nigeria,Zimbabwe,2,0,Olympic Games qualification,', '1992-07-11,Malawi,Zimbabwe,1,0,', '2009-12-20,Réunion,Mauritius,2,0,', '2014-09-10,Namibia,Eswatini,1,1,'];
    ok(added.concat(['1993-02-28,Egypt,Zimbabwe,2,1,']).every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /(RSSSF|Wikipedia) \(/.test(r[0]); })
      && /annulled the result/.test(row('1993-02-28,Egypt,Zimbabwe,2,1,')[0])
      && !['1910-06-29,South Africa,England', '1966-09-25,Mozambique,Angola', '1950-07-01,Mauritius,Réunion', '1985-11-14,Egypt,Kuwait', '1969-07-21,Russia,Egypt', '1981-04-19,Zimbabwe,Mozambique',
        '1951-10-21,Egypt,Greece', '1986-07-13,Mauritius,Réunion', '2007-11-27,South Africa,Lesotho', '1964-02-19,Egypt,German DR'].some(a => row(a).length)
      && /\{date:'1978-05-15', home:'Mauritius', away:'Seychelles', score:'2-0', set:\{ts:Date\.UTC\(1978, 8, 20\)\}/.test(pg),
      'older matches, the rest of Africa: added rows name both records, the 1993 Egypt v Zimbabwe qualifier says it was annulled, FA tours, colonial sides and club opponents stay out, one date moved'); }

  /* The same check for the Caribbean (27 Nov 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1949-08-07,Guatemala,Aruba,2,1,', '1950-03-02,Curaçao,Nicaragua,11,1,Central American and Caribbean Games,', '1955-06-19,Curaçao,Aruba,1,2,', '1959-08-28,Haiti,Cuba,8,2,Pan American Games,',
      '1960-02-15,Cuba,Suriname,0,2,CCCF Championship,', '1964-03-20,Suriname,Panama,6,1,Olympic Games qualification,', '1987-02-22,Guyana,Bahamas,3,0,Olympic Games qualification,', '1992-04-10,Suriname,Guyana,4,0,',
      '2006-10-07,Trinidad and Tobago,Saint Vincent and the Grenadines,5,0,', '1930-09-07,Suriname,Guyana,1,4,', '1938-09-16,Suriname,Guyana,2,1,'];
    const separate = ['1964-09-03,Guyana,Trinidad and Tobago,1,4,', '2008-02-22,Guyana,Cuba,2,1,'];
    ok(added.concat(separate, ['1950-02-27,Costa Rica,Curaçao,1,0,']).every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /RSSSF \(/.test(r[0]); })
      && separate.every(a => /,TRUE$/.test(row(a)[0]))
      && /\{date:'1950-02-27', home:'Costa Rica', away:'Curaçao', score:'1-0', ab:1/.test(pg)
      && /\{date:'1921-01-28', home:'Suriname', away:'Guyana', score:'1-2', set:\{ts:Date\.UTC\(1921, 7, 28\)\}/.test(pg)
      && !['1927-08-28,Suriname,Guyana', '1947-08-31,Suriname,Curaçao', '1948-08-31,Suriname,Curaçao', '1941-08-31,Suriname,Guyana', '1969-08-09,Curaçao,Bonaire', '1983-11-25,Cuba,Trinidad and Tobago',
        '1967-11-03,Curaçao,Trinidad and Tobago', '1976-11-07,Suriname,Trinidad and Tobago', '2008-06-04,Trinidad and Tobago,Guyana'].some(a => row(a).length),
      'older matches, the Caribbean: added rows name both records, two same-pair matches a day or two apart are kept apart, Costa Rica v Curaçao 1950 is marked abandoned, the 1921 match moves to August, rival-federation and club sides, Bonaire\'s island matches and the Olympic matches the national lists leave out stay out'); }

  /* The same check for South and East Asia, first part (27 Nov 2026). */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1952-03-09,Sri Lanka,India,0,3,', '1953-10-23,India,Pakistan,1,0,', '1954-12-26,India,Pakistan,3,1,', '1963-11-01,Pakistan,Iran,1,0,Olympic Games qualification,', '1949-01-01,Hong Kong,South Korea,2,5,', '1949-01-09,Hong Kong,South Korea,2,4,'];
    ok(added.every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /RSSSF \(/.test(r[0]); })
      && !['1981-01-25,Japan,Poland', '1976-06-10,Myanmar,South Korea', '1976-06-14,South Korea,Myanmar', '1962-05-26,Indonesia,South Korea', '2006-04-01,India,Afghanistan', '1955-12-14,Bangladesh,Pakistan', '1956-07-23,Lithuania,China'].some(a => row(a).length),
      'older matches, South and East Asia: added rows name both records; matches the national lists leave out (Japan v Poland 1981, South Korea in Jakarta 1976), youth sides, East Pakistan and Soviet republic sides stay out'); }

  /* The same check for West and Central Asia, third part (1 Dec 2026). */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1957-10-22,Jordan,Saudi Arabia,1,0,Pan Arab Games,', '1977-04-08,Syria,Jordan,0,1,', '1985-08-05,Saudi Arabia,Yemen,2,0,Pan Arab Games,', '1985-08-11,Yemen,United Arab Emirates,2,1,Pan Arab Games,',
      '1992-01-29,United Arab Emirates,Switzerland,0,2,', '1992-05-24,Kuwait,Bahrain,2,0,AFC Asian Cup qualification,', '1992-05-27,United Arab Emirates,Kuwait,3,2,AFC Asian Cup qualification,',
      '1992-05-30,United Arab Emirates,Bahrain,3,1,AFC Asian Cup qualification,', '1997-03-30,United Arab Emirates,Syria,0,2,'];
    const two = row('1985-08-08,Saudi Arabia,United Arab Emirates,1,0,Pan Arab Games,');
    ok(added.every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /RSSSF \(/.test(r[0]); })
      && two.length === 1 && /Saudi Arabia international matches; United Arab Emirates international matches/.test(two[0])
      && !['1976-07-22,Poland,Iran', '1976-07-25,Russia,Iran', '1981-12-27,United Arab Emirates,Tunisia', '1964-08-02,Russia,Iran', '1999-08-20,Palestine,Qatar', '1997-07-17,United Arab Emirates,Mauritania',
        '2006-04-04,Kyrgyzstan,Macau', '1988-07-09,Egypt,Saudi Arabia', '1934-03-16,Egypt,Palestine'].some(a => row(a).length)
      && /\{date:'1957-10-18', home:'Syria', away:'Jordan', score:'6-1', set:\{hs:4, as:0, country:'Lebanon', neutral:true\}/.test(fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8')),
      'older matches, West and Central Asia: Syria v Jordan 1957 reads 4-0 in Beirut, added rows name both records (Saudi Arabia v UAE 1985 names both national lists); Olympic, youth, B and Soviet republic sides, the abandoned Kyrgyzstan v Macau match stay out'); }
  /* Date unconfirmed (Seb, 8 Dec 2026): same score, records one or two days apart, added with a note */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n'), html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(mf.filter(l => l.startsWith('1957-10-22,Lebanon,Syria,1,1,') || l.startsWith('1998-12-24,Morocco,Bulgaria,4,1,') || l.startsWith('1957-10-24,Saudi Arabia,Syria,3,1,') || l.startsWith('1964-03-26,Morocco,Nigeria,2,1,')).length === 4
      && /\{date:'1957-10-24', home:'Saudi Arabia', away:'Syria', score:'3-1', dateNote:'20, 22 or 24 October 1957/.test(html) && /\{date:'1964-03-26', home:'Morocco', away:'Nigeria', score:'2-1', dateNote:'24, 26 or 28 March 1964/.test(html)
      && /\{date:'1957-10-22', home:'Lebanon', away:'Syria', score:'1-1', dateNote:'20 or 22 October 1957/.test(html) && /\{date:'1998-12-24', home:'Morocco', away:'Bulgaria', score:'4-1', dateNote:'22, 23 or 24 December 1998/.test(html),
      'date unconfirmed: Lebanon 1-1 Syria and Saudi Arabia 3-1 Syria (1957), Morocco 2-1 Nigeria (1964) and Morocco 4-1 Bulgaria (1998) are in, each with the days the records give'); }
  /* Women's lists cross-checked (9 Dec 2026): duplicates out, a walkover, and France's 1971 matches counted but marked */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(['1971-08-18', '1971-08-21', '1971-08-28'].every(d => new RegExp("\\{date:'" + d + "', [^\\n]*countNote:'counted here[^\\n]*FFF").test(html))
      && ['1956-09-23', '1957-07-28', '1957-10-13', '1957-11-03'].every(d => new RegExp("\\{date:'" + d + "', [^\\n]*countNote:'counted here as one of the first").test(html))
      && /m\.countNote \? '<details class="dis-line"><summary>Counted, though unofficial<\/summary>/.test(html) && /if \(c\.countNote\) m\.countNote = c\.countNote;/.test(html)
      && /\{date:'1982-03-17', home:'Netherlands', away:'France', score:'2-1', drop:/.test(html) && /\{date:'1982-03-27', home:'Netherlands', away:'France', score:'2-1', when:'17 or 27 March 1982', disputed:/.test(html)
      && /\{date:'1992-09-12', home:'CIS', away:'Netherlands', score:'1-4', drop:/.test(html) && /\{date:'1992-09-10', home:'CIS', away:'Netherlands', score:'0-2', set:\{home:'Russia', country:'Russia'\}/.test(html)
      && /\{date:'2017-10-20', home:'Sweden', away:'Denmark', score:'3-0', awarded:\[3, 0\], walkover:1,/.test(html) && /\{date:'2024-07-05', home:'France', away:'Uzbekistan', score:'5-0', drop:/.test(html),
      'women\'s lists cross-checked: France\'s three 1971 matches counted with a note, the 1982 and 1992 duplicates out, Sweden v Denmark 2017 a walkover, France v Uzbekistan 2024 out'); }
  /* US women 2026 against US Soccer's line-up page (9 Dec 2026): four evening matches back to the local date */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(["{date:'2026-01-28', home:'United States', away:'Chile', score:'5-0', set:{ts:Date.UTC(2026, 0, 27)}}", "{date:'2026-04-15', home:'United States', away:'Japan', score:'0-1', set:{ts:Date.UTC(2026, 3, 14)}}",
        "{date:'2026-04-18', home:'United States', away:'Japan', score:'3-0', set:{ts:Date.UTC(2026, 3, 17)}}", "{date:'2026-06-10', home:'Brazil', away:'United States', score:'0-1', set:{ts:Date.UTC(2026, 5, 9)}}"].every(x => html.split(x).length === 2)
      && html.split("{date:'2026-12-02', home:'United States', away:'Jamaica'").length === 2,
      'US women 2026: Chile, the two later Japan matches and Brazil in Fortaleza on the local date, each once; Jamaica semi-final moved once'); }
  /* The Americas in 2026 (9 Dec 2026): three evening matches back a day, Panama 0-1 Jamaica added, a training match out, Kingston */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), mw = fs.readFileSync(path.join(HERE, 'store', 'manual-women.csv'), 'utf8').split('\n');
    ok(html.split("{date:'2026-02-28', home:'Costa Rica', away:'Brazil', score:'2-5', set:{ts:Date.UTC(2026, 1, 27)}}").length === 2
      && html.split("{date:'2026-06-06', home:'El Salvador', away:'Costa Rica', score:'1-1', set:{ts:Date.UTC(2026, 5, 5)}}").length === 2
      && html.split("{date:'2026-06-09', home:'Panama', away:'Jamaica', score:'0-0', set:{ts:Date.UTC(2026, 5, 8)}}").length === 2
      && /\{date:'2026-03-04', home:'Peru', away:'El Salvador', score:'0-4', drop:'a training match/.test(html)
      && html.split("set:{city:'Kingston'}").length === 3
      && mw.filter(l => l.startsWith('2026-06-05,Panama,Jamaica,0,1,Friendly,Panama City,Panama,')).length === 1,
      'the Americas 2026: Costa Rica v Brazil, El Salvador v Costa Rica and Panama v Jamaica on the local day, Panama 0-1 Jamaica added once, Peru v El Salvador (training) out, Jamaica at Kingston'); }
  /* Mexico, Costa Rica and Panama 2025 on the local day (9 Dec 2026) */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(["{date:'2025-04-09', home:'Mexico', away:'Jamaica', score:'4-0', set:{ts:Date.UTC(2025, 3, 8)}}", "{date:'2025-05-31', home:'Mexico', away:'Uruguay', score:'2-2', set:{ts:Date.UTC(2025, 4, 30)}}",
        "{date:'2025-06-04', home:'Mexico', away:'Uruguay', score:'1-0', set:{ts:Date.UTC(2025, 5, 3)}}", "{date:'2025-06-28', home:'Mexico', away:'Colombia', score:'0-0', set:{ts:Date.UTC(2025, 5, 27)}}",
        "{date:'2025-07-02', home:'Mexico', away:'Colombia', score:'1-0', set:{city:'Zacatepec'}}", "{date:'2025-12-03', home:'Costa Rica', away:'Mexico', score:'0-2', set:{ts:Date.UTC(2025, 11, 2)}}",
        "{date:'2025-04-09', home:'Costa Rica', away:'Ecuador', score:'3-3', set:{ts:Date.UTC(2025, 3, 8)}}", "{date:'2025-05-30', home:'Panama', away:'Bolivia', score:'2-0', set:{ts:Date.UTC(2025, 4, 29)}}",
        "{date:'2025-06-03', home:'Panama', away:'Bolivia', score:'5-1', set:{ts:Date.UTC(2025, 5, 2)}}", "{date:'2025-05-31', home:'Brazil', away:'Japan', score:'3-1', set:{ts:Date.UTC(2025, 4, 30)}}"].every(x => html.split(x).length === 2),
      'Mexico, Costa Rica, Panama and Brazil 2025: nine evening matches on the local day, each once, and Mexico v Colombia at Zacatepec'); }
  /* Lithuania v Belarus 2024 awarded; second teams FIFA counts stay in (Seb, 9 Dec 2026) */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(!/s second team: /.test(html)
      && html.includes("{date:'2024-05-31', home:'Lithuania', away:'Belarus', score:'0-3', awarded:[0, 3], walkover:1") && html.includes("{date:'2024-06-04', home:'Belarus', away:'Lithuania', score:'3-0', awarded:[3, 0], walkover:1")
      && fs.readFileSync(path.join(HERE, 'store', 'manual-women.csv'), 'utf8').split('\n').filter(l => l.startsWith('2024-06-04,Belarus,Lithuania,3,0,')).length === 1,
      'Lithuania v Belarus 2024 awarded; no match dropped as a second team (FIFA counts them)'); }
  /* Same match in twice (9 Dec 2026): the later copies out, no same-day pair left */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(["{date:'2014-12-11', home:'China', away:'United States', score:'1-1', drop:'the same match twice", "{date:'2012-12-18', home:'Brazil', away:'Denmark', score:'2-2', drop:'the same match twice",
        "{date:'2014-12-15', home:'Brazil', away:'United States', score:'3-2', drop:'the same match twice", "{date:'2014-12-19', home:'United States', away:'Argentina', score:'7-0', drop:'the same match twice",
        "{date:'2014-12-22', home:'Brazil', away:'United States', score:'0-0', drop:'the same match twice", "{date:'2024-04-10', home:'Mexico', away:'Australia', score:'0-2', drop:'the same match twice",
        "{date:'2025-02-23', home:'Costa Rica', away:'New Zealand', score:'1-1', drop:'the same match twice", "{date:'2026-10-01', home:'Argentina', away:'Bolivia', score:'4-0', drop:'the same match twice", "{date:'2021-11-14', home:'Nicaragua', away:'Cuba', score:'2-0', drop:'the same match twice",
        "{date:'2025-02-26', home:'Costa Rica', away:'New Zealand', score:'0-1', set:{ts:Date.UTC(2025, 1, 25)}}", "{date:'2025-10-24', home:'Mexico', away:'New Zealand', score:'1-0', set:{ts:Date.UTC(2025, 9, 23)}}"].every(x => html.split(x).length === 2),
      'same match twice: the later copies of the 2014 Bras\u00edlia matches, Brazil v Denmark 2012, Mexico v Australia 2024, Costa Rica v New Zealand 2025 and the men\u2019s Argentina v Bolivia 2026 are out; two New Zealand matches on the local day'); }
  /* Men's pairs a day apart (9 Dec 2026): Japan v China 1930 and the Shanghai semi-finals once each; Iraq's Jakarta side out */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(["{date:'1930-05-29', home:'Japan', away:'China', score:'3-3', drop:'the same match twice", "{date:'1930-05-30', home:'Japan', away:'China', score:'3-3', set:{ts:Date.UTC(1930, 4, 29)}, dateNote:'29 or 30 May 1930",
        "{date:'2000-09-02', home:'China', away:'Thailand', score:'3-1', drop:'the same match twice", "{date:'2000-09-02', home:'Iraq', away:'Uzbekistan', score:'2-0', drop:'the same match twice",
        "{date:'2000-08-28', home:'Iraq', away:'Taiwan', score:'3-0', drop:'not Iraq", "{date:'2000-08-30', home:'Myanmar', away:'Iraq', score:'0-1', drop:'not Iraq",
        "{date:'2000-09-01', home:'Indonesia', away:'Iraq', score:'0-0', drop:'not Iraq", "{date:'2000-09-03', home:'Indonesia', away:'Iraq', score:'3-0', drop:'not Iraq"].every(x => html.split(x).length === 2)
      && !html.includes("{date:'2000-08-28', home:'Indonesia', away:'Myanmar'") && !html.includes("{date:'2000-09-01', home:'Taiwan', away:'Myanmar'")
      && html.includes("LEAGUE_SHARE['Far Eastern Championship Games'] = Date.UTC(1935, 0, 1);"),
      'men\u2019s pairs a day apart: Japan v China 1930 on 29 May (date unconfirmed) and the 1930 title shared, the 2000 Shanghai semi-finals once, Iraq\u2019s 2000 Jakarta matches out, Myanmar\u2019s kept (FIFA\u2019s count adds only, Seb 9 Dec)'); }
  /* Age-limited sides out, senior sides only (Seb, 9 Dec 2026): 42 men's matches from RSSSF's match details, 1987-2004 */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const K = [['1987-09-12','Myanmar','Malaysia','2-2'], ['1987-09-14','Myanmar','Singapore','0-0'], ['1987-09-17','Indonesia','Myanmar','4-1'], ['1987-09-19','Thailand','Myanmar','4-0'], ['1988-06-17','Bahrain','South Korea','2-0'], ['1988-06-19','South Korea','Yemen DPR','1-1'], ['1988-06-22','Indonesia','South Korea','0-4'], ['1992-09-08','Egypt','Jordan','1-1'], ['1992-09-12','Egypt','Kuwait','1-0'], ['1992-09-15','Syria','Egypt','0-0'], ['1992-09-17','Egypt','Saudi Arabia','3-2'], ['1993-03-27','China','United Arab Emirates','0-0'], ['1993-03-30','United Arab Emirates','China','2-1'], ['1995-01-31','South Korea','Colombia','1-0'], ['1995-02-04','South Korea','Serbia','0-1'], ['1996-03-27','Brazil','Ghana','8-2'], ['1998-09-23','Algeria','Lebanon','0-0'], ['1998-09-24','Kuwait','Egypt','4-1'], ['1998-12-01','Nepal','Japan','0-5'], ['1998-12-03','Japan','India','1-0'], ['1998-12-07','Japan','South Korea','0-2'], ['1998-12-11','Japan','United Arab Emirates','0-1'], ['1999-06-02','Canada','Guatemala','2-0'], ['1999-06-04','Canada','Iran','0-1'], ['1999-06-04','Ecuador','Guatemala','3-1'], ['1999-06-06','Canada','Ecuador','1-2'], ['1999-06-06','Guatemala','Iran','2-2'], ['1999-08-16','Lebanon','Saudi Arabia','2-1'], ['1999-08-17','Libya','Bahrain','4-0'], ['1999-08-19','Iraq','Bahrain','2-0'], ['2000-02-02','Slovakia','Georgia','0-2'], ['2000-02-04','Slovakia','Latvia','3-1'], ['2000-02-06','Moldova','Slovakia','2-0'], ['2002-05-11','China','Thailand','3-1'], ['2002-08-30','Jordan','Iran','1-0'], ['2002-09-03','Iran','Lebanon','2-0'], ['2002-09-05','Iraq','Iran','0-0'], ['2002-09-07','Syria','Iran','2-2'], ['2004-01-28','El Salvador','Panama','1-1'], ['2004-03-02','Trinidad and Tobago','Guyana','1-0'], ['2004-10-20','Ecuador','Jordan','0-3'], ['2004-10-22','Nigeria','Ecuador','2-2']];
    ok(K.length === 42 && K.every(([d, h, a, s]) => { const i = html.indexOf("{date:'"+d+"', home:'"+h+"', away:'"+a+"', score:'"+s+"', drop:'");
          return i > 0 && html.indexOf("{date:'"+d+"', home:'"+h+"', away:'"+a+"'") === i && /under-(19|21|23)s? sides?|Olympic side/.test(html.slice(i, i + 200)); })
      && html.includes("'Arab Cup|1992', 'Maple Cup|1999',") && html.includes("'Maple Cup|1999':[['Ecuador'], [], []]")
      && html.includes("const M = edMedals(e) || (piecesSet(e) ? gamesBooks(e) : null);")
      && !html.includes("{date:'1988-12-04', home:'Japan', away:'Iran'"),
      'age-limited sides out (42 men\u2019s matches, 1987\u20132004), the 1992 Arab Cup names no champion, Ecuador keeps the 1999 Maple Cup; Japan 1988 held'); }
  /* Two matches on one day (9 Dec 2026): Anguilla v Saint Kitts moved to the Pelican Cup, North Korea U-23 out, Botswana v China 1977 not counted */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(html.includes("{date:'2025-05-25', home:'Anguilla', away:'Saint Kitts and Nevis', score:'2-4', drop:'Saint Kitts and Nevis\\u2019s second side at the 2025 Pelican Cup")
      && html.includes("{date:'2007-06-24', home:'Singapore', away:'North Korea', score:'2-1', drop:'North Korea")
      && html.includes("{date:'1977-02-27', home:'Botswana', away:'China', score:'0-2', disputed:") && !html.includes('Date.UTC(1977, 6, 27)')
      && html.split("(the 1988 Arab Cup in Amman)'}").length === 3 && !html.includes("{date:'1988-07-14', home:'Syria', away:'Kuwait'")
      && !html.includes("{date:'1988-07-19', home:'Jordan', away:'Iraq'") && !html.includes("{date:'1988-07-13', home:'Egypt', away:'Tunisia'")
      && html.includes("'Arab Cup|1988':[['Iraq'], ['Syria'], ['Egypt']]"),
      'two matches on one day: Anguilla v Saint Kitts (Pelican Cup 2025, a second side, 27 Dec) out, North Korea U-23 2007 out, Botswana v China 1977 not counted; the 1988 Arab Cup\u2019s XI and university sides out (2; Kuwait\u2019s Olympic side counts, FIFA lists it as A), the all-senior matches FIFA misses kept, Iraq champions from the books'); }
  /* B, XI, league and age-limited sides, 1987-2004 (9 Dec 2026): FIFA's count adds only (Seb) */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const K = [['1987-02-21','North Korea','Russia','1-0'], ['1987-02-25','Cape Verde','Senegal','0-2'], ['1987-03-02','Senegal','Sierra Leone','0-0'], ['1987-01-14','India','China','1-1'], ['1988-02-23','United Arab Emirates','Egypt','1-2'], ['1988-02-26','United Arab Emirates','Egypt','1-1'], ['1988-01-21','Malaysia','South Korea','0-0'], ['1989-06-26','South Korea','Czechoslovakia','0-0'], ['1989-02-12','Hong Kong','China','0-0'], ['1989-12-14','Kenya','Malawi','0-1'], ['1991-01-11','Russia','Zambia','4-0'], ['1991-01-24','India','Russia','1-3'], ['1993-06-29','Costa Rica','Mexico','0-2'], ['1994-10-01','Saudi Arabia','Uzbekistan','1-4'], ['1994-10-05','Thailand','Saudi Arabia','2-4'], ['1994-10-07','Malaysia','Saudi Arabia','1-2'], ['1994-10-09','Hong Kong','Saudi Arabia','1-2'], ['1994-10-11','China','Saudi Arabia','2-0'], ['1995-02-22','Thailand','Japan','3-2'], ['1995-03-08','Iraq','Uzbekistan','3-1'], ['1995-03-14','India','Uzbekistan','1-0'], ['1995-03-16','Thailand','Uzbekistan','0-1'], ['1997-04-03','China','Ghana','0-0'], ['1997-04-08','India','Ghana','2-2'], ['1997-07-13','Kuwait','Mauritania','3-1'], ['1997-07-16','Syria','Kuwait','2-1'], ['1997-07-26','Lebanon','Kuwait','3-1'], ['1997-03-30','United Arab Emirates','Syria','0-2'], ['1998-10-27','Cyprus','Kuwait','5-3'], ['2001-01-11','Romania','Jordan','0-1'], ['2001-01-14','Romania','Hong Kong','4-2'], ['2001-01-16','Bangladesh','Serbia','1-4'], ['2001-01-23','Serbia','Japan','1-0'], ['2001-01-14','Serbia','Bosnia and Herzegovina','1-1'], ['2001-01-25','Bosnia and Herzegovina','Serbia','0-2'], ['2001-06-21','Slovakia','Bosnia and Herzegovina','0-1'], ['2001-06-23','Malaysia','Slovakia','0-2'], ['2001-06-25','Bahrain','Slovakia','2-0'], ['2002-09-17','Paraguay','South Africa','2-0'], ['2003-01-28','Oman','Norway','1-2'], ['2003-10-22','India','Rwanda','3-1'], ['2003-10-31','Rwanda','Zimbabwe','2-2'], ['2003-08-31','Haiti','China','4-3'], ['2004-02-19','Belarus','Romania','0-2']];
    ok(K.length === 44 && K.every(([d, h, a, s]) => html.split("{date:'"+d+"', home:'"+h+"', away:'"+a+"', score:'"+s+"', drop:'").length === 2)
      && ["King\\'s Cup|1987", 'Nehru Cup|1991', 'Millennium Cup|2001', 'Cyprus International Tournament|2004'].every(e => html.includes("'" + e + "':'some sides were XI or B teams"))
      && !html.includes("{date:'2000-08-28', home:'Indonesia', away:'Myanmar'"),
      'B, XI, league and age-limited sides out (44 men\u2019s matches, 1987\u20132004; Chile\u2019s 2001 Millennium Cup matches stay), their tournaments name no champion; all-senior matches FIFA misses stay'); }
  /* A team in two matches on one day, 1950-1999 (9 Dec 2026) */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(["{date:'1965-04-18', home:'Ethiopia', away:'Uganda', score:'2-0', drop:", "{date:'1995-03-25', home:'Nepal', away:'Bangladesh', score:'0-2', set:{ts:Date.UTC(1995, 2, 27)}",
        "{date:'1975-06-19', home:'Hong Kong', away:'Brunei', score:'3-0', set:{ts:Date.UTC(1975, 5, 17)}, dateNote:", "{date:'1966-11-30', home:'China', away:'North Vietnam', score:'2-0', set:{ts:Date.UTC(1966, 10, 28)}, dateNote:",
        "{date:'1966-08-17', home:'Singapore', away:'Taiwan', score:'4-1', set:{ts:Date.UTC(1966, 7, 18)}, dateNote:"].every(x => html.split(x).length === 2)
      && html.includes("'Merdeka Tournament|1966-08-13':{medals:[['Vietnam Republic'], ['Myanmar'], ['India']], why:"),
      'two matches on one day, 1950-99: Ethiopia v Uganda 1965 once, Nepal v Bangladesh 1995 on 27 March, three dates unconfirmed, South Vietnam 1966 Merdeka champions'); }
  /* Same-day clashes, more (9 Dec 2026): Malaysia v Morocco 1980 on 24 Oct, Peru v Japan 1967 x2 out */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(html.includes("{date:'1980-10-15', home:'Malaysia', away:'Morocco', score:'2-0', set:{ts:Date.UTC(1980, 9, 24)}")
      && html.includes("{date:'1967-07-28', home:'Peru', away:'Japan', score:'1-0', drop:") && html.includes("{date:'1967-07-30', home:'Peru', away:'Japan', score:'0-0', drop:")
      && !html.includes("{date:'1967-07-28', home:'Peru', away:'Uruguay'"),
      'same-day clashes: Malaysia v Morocco 1980 on 24 October, Peru v Japan 1967 out (the JFA does not count them), Peru v Uruguay kept'); }
  /* The 1961 African Friendship Games and GANEFO 1966 get their winners (9 Dec 2026) */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(html.includes("'African Friendship Games|1961':[['France amateur team'], ['Ivory Coast'], ['Benin']]")
      && html.includes("'GaNEFo|1966':[['North Korea'], ['China'], ['North Vietnam']]")
      && html.includes("{date:'1966-12-03', home:'Cambodia', away:'Palestine', score:'4-0', set:{ts:Date.UTC(1966, 11, 5), city:'Phnom Penh', tournament:'GaNEFo'}")
      && html.split("set:{city:'Abidjan', tournament:'African Friendship Games'}").length === 4,
      'games: 1961 Friendship Games won by the French amateurs, GANEFO 1966 by North Korea, Cambodia v Palestine and three Abidjan group matches filed under their Games'); }
  /* Canada's men against Canada Soccer's own national team database (8 Dec 2026): unofficial matches out, two dates moved, Chile 1984 in */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n'), html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const drops = [['1885-11-28','United States','0-1'],['1886-11-25','United States','3-2'],['1888-09-19','Scotland','4-0'],['1919-06-25','United States','5-4'],['1919-06-26','Belgium','5-2'],['1919-06-28','Czechoslovakia','3-2'],
      ['1972-09-02','Guatemala','2-2'],['1973-09-30','Malta','0-0'],['1983-12-08','Belize','0-2'],['1985-03-08','Saint Vincent and the Grenadines','1-2']]
      .every(([d, h, sc]) => new RegExp("\\{date:'" + d + "', home:'" + h + "', away:'Canada', score:'" + sc + "', drop:'[^\\n]*Canada Soccer").test(html))
      && [['1921-07-09','Scotland','0-1'],['2019-06-10','Trinidad and Tobago','2-0']]
      .every(([d, a, sc]) => new RegExp("\\{date:'" + d + "', home:'Canada', away:'" + a + "', score:'" + sc + "', drop:'[^\\n]*Canada Soccer").test(html));
    ok(drops && /\{date:'1957-07-03', home:'Mexico', away:'Canada', score:'2-0', set:\{ts:Date\.UTC\(1957, 6, 4\)\}, note:'[^\n]*RSSSF/.test(html)
      && /\{date:'1984-10-31', home:'Cyprus', away:'Canada', score:'0-0', set:\{ts:Date\.UTC\(1984, 9, 30\)\}, note:'[^\n]*RSSSF/.test(html)
      && mf.filter(l => /^1984-07-25,Canada,Chile,0,0,Friendly,Edmonton,Canada,FALSE,,"Canada Soccer[^\n]*RSSSF[^\n]*Chile's results page/.test(l)).length === 1
      && !mf.some(l => /^1995-01-24,Canada,Denmark,/.test(l)) && mf.filter(l => /^2013-01-26,Canada,Denmark,0,4,/.test(l) && /FIFA match data/.test(l)).length === 1,
      'Canada against Canada Soccer\'s own database: twelve unofficial matches out (six FIFA counts are back), Mexico 1957 and Cyprus 1984 moved, Canada 0-0 Chile 1984 added with three records, Denmark\'s league XI win of 1995 stays out and that of 2013 counts, as FIFA lists it'); }
  /* The Netherlands' men against the KNVB's own match list (8 Dec 2026): eleven matches the Dutch do not count taken out */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const out = [['1929-06-04','Netherlands','Scotland','0-2'],['1938-06-26','Netherlands','Indonesia','9-2'],['1952-07-03','Netherlands','Curaçao','3-3'],['1952-08-10','Netherlands','Egypt','1-1'],
      ['1954-07-25','Curaçao','Netherlands','2-0'],['1954-07-27','Aruba','Netherlands','2-2'],['1954-07-29','Curaçao','Netherlands','2-1'],['1954-08-01','Suriname','Netherlands','3-4'],['1954-08-05','Suriname','Netherlands','0-2'],
      ['1958-11-12','Netherlands','South Africa','9-3'],['1987-04-15','Netherlands','Czechoslovakia','1-0']];
    ok(out.every(([d, h, a, sc]) => new RegExp("\\{date:'" + d + "', home:'" + h + "', away:'" + a + "', score:'" + sc + "', drop:'[^\\n]*KNVB[^\\n]*RSSSF").test(html)),
      'Netherlands against the KNVB\'s own list: eleven matches the Dutch do not count are taken out, each naming the KNVB list and RSSSF'); }
  /* France's men against the FFF's own match list (8 Dec 2026): thirteen out, two dates moved, Denmark 9-0 France 1908 in */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const out = [['1919-06-24','France','Romania','4-0'],['1919-06-26','France','Greece','11-0'],['1919-06-28','France','Italy','2-0'],['1919-06-29','France','Czechoslovakia','2-3'],['1922-06-11','Norway','France','7-0'],['1930-08-01','Brazil','France','3-2'],
      ['1963-04-12','France','Gambia','5-1'],['1963-04-14','France','Gabon','3-0'],['1963-04-16','France','Burkina Faso','1-0'],['1963-04-18','Senegal','France','2-0'],['1963-04-20','France','Madagascar','4-1'],['1969-02-12','France','Hungary','2-2'],['1977-02-02','France','Romania','2-0']];
    ok(out.every(([d, h, a, sc]) => new RegExp("\\{date:'" + d + "', home:'" + h + "', away:'" + a + "', score:'" + sc + "', drop:'[^\\n]*FFF[^\\n]*RSSSF").test(html))
      && /\{date:'1939-05-20', home:'France', away:'Wales', score:'2-1', set:\{ts:Date\.UTC\(1939, 4, 21\)\}/.test(html) && /\{date:'1985-11-06', home:'France', away:'Yugoslavia', score:'2-0', set:\{ts:Date\.UTC\(1985, 10, 16\)\}/.test(html)
      && mf.filter(l => /^1908-10-19,Denmark,France,9,0,Olympic Games,London,England,TRUE,,"The FFF[^\n]*Danish FA[^\n]*RSSSF/.test(l)).length === 1,
      'France against the FFF\'s own list: thirteen matches France does not count out, Wales 1939 and Yugoslavia 1985 moved, Denmark 9-0 France 1908 added with three records'); }
  /* Sweden's men against the Swedish FA's own list (8 Dec 2026): four matches Sweden does not count taken out */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok([['1914-06-19', 'Sweden', 'Hungary', '1-5'], ['1923-05-24', 'Sweden', 'England', '1-3'], ['1962-11-22', 'Malaysia', 'Sweden', '0-1'], ['1962-11-27', 'Indonesia', 'Sweden', '0-3']].every(([d, h, a, sc]) => new RegExp("\\{date:'" + d + "', home:'" + h + "', away:'" + a + "', score:'" + sc + "', drop:'[^\\n]*Swedish FA[^\\n]*RSSSF").test(html)),
      'Sweden\'s men against the Swedish FA\'s own list (8 Dec 2026): four matches Sweden does not count taken out'); }
  /* Hungary's men against the Hungarian FA's own list (8 Dec 2026): seventeen out, Greece 1978 moved */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok([['1928-09-23', 'Czechoslovakia', 'Hungary', '6-1'], ['1934-08-10', 'Estonia', 'Hungary', '2-2'], ['1938-06-22', 'Estonia', 'Hungary', '2-3'], ['1965-11-21', 'Brazil', 'Hungary', '5-3'], ['1967-03-22', 'Algeria', 'Hungary', '0-1'], ['1967-12-06', 'Mexico', 'Hungary', '2-1'], ['1967-12-08', 'Mexico', 'Hungary', '0-2'], ['1967-12-13', 'Chile', 'Hungary', '4-5'], ['1969-02-09', 'Morocco', 'Hungary', '1-4'], ['1976-02-03', 'Mexico', 'Hungary', '4-1'], ['1976-02-09', 'El Salvador', 'Hungary', '1-2'], ['1978-05-16', 'Hungary', 'Tunisia', '2-2'], ['1982-12-12', 'Aruba', 'Hungary', '0-9'], ['1983-01-21', 'Egypt', 'Hungary', '1-0'], ['1983-01-23', 'Egypt', 'Hungary', '0-2'], ['1991-01-14', 'Hungary', 'Russia', '1-1'], ['1991-01-23', 'Hungary', 'Zambia', '4-1']].every(([d, h, a, sc]) => new RegExp("\\{date:'" + d + "', home:'" + h + "', away:'" + a + "', score:'" + sc + "', drop:'[^\\n]*Hungarian FA[^\\n]*RSSSF").test(html))
      && /\{date:'1978-10-28', home:'Greece', away:'Hungary', score:'4-1', set:\{ts:Date\.UTC\(1978, 9, 29\)\}/.test(html),
      'Hungary\'s men against the Hungarian FA\'s own list (8 Dec 2026): seventeen out, Greece 1978 moved'); }
  /* Turkey's men against the TFF's own list (8 Dec 2026): twelve out, three dates moved */
  { const html = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok([['1947-10-26', 'Iran', 'Turkey', '1-3'], ['1948-10-28', 'Iran', 'Turkey', '1-1'], ['1950-10-28', 'Turkey', 'Egypt', '3-1'], ['1950-12-08', 'Egypt', 'Turkey', '3-0'], ['1952-02-29', 'Greece', 'Turkey', '3-1'], ['1952-05-16', 'Turkey', 'Greece', '0-1'], ['1965-05-22', 'Iran', 'Turkey', '1-2'], ['1965-05-24', 'Iran', 'Turkey', '2-1'], ['1970-09-09', 'Pakistan', 'Turkey', '1-3'], ['1970-09-11', 'Iran', 'Turkey', '1-1'], ['1983-08-24', 'Turkey', 'Libya', '0-0'], ['2014-05-21', 'Kosovo', 'Turkey', '1-6']].every(([d, h, a, sc]) => new RegExp("\\{date:'" + d + "', home:'" + h + "', away:'" + a + "', score:'" + sc + "', drop:'[^\\n]*TFF[^\\n]*RSSSF").test(html))
      && /\{date:'1957-04-06', home:'Egypt', away:'Turkey', score:'0-4', set:\{ts:Date\.UTC\(1957, 3, 5\)\}/.test(html)
      && /\{date:'1990-05-26', home:'Turkey', away:'Republic of Ireland', score:'0-0', set:\{ts:Date\.UTC\(1990, 4, 27\)\}/.test(html)
      && /\{date:'1995-06-18', home:'Paraguay', away:'Turkey', score:'0-0', set:\{ts:Date\.UTC\(1995, 5, 17\)\}/.test(html),
      'Turkey\'s men against the TFF\'s own list (8 Dec 2026): twelve out, three dates moved'); }

  /* The same check for Europe (1 Dec 2026). */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1921-10-09,Spain,Belgium,2,0,', '1924-06-14,Republic of Ireland,United States,3,1,', '1933-06-06,Romania,Greece,1,0,Balkan Cup,', '1936-04-24,Czechoslovakia,Spain,1,0,',
      '1937-09-08,Yugoslavia,Romania,2,1,', '1971-03-02,Israel,Sweden,2,1,', '1972-09-10,Poland,Hungary,2,1,Olympic Games,', '1975-05-07,Hungary,Bulgaria,2,0,Olympic Games qualification,',
      '1975-06-07,Bulgaria,Hungary,4,0,Olympic Games qualification,', '1975-06-18,Norway,Finland,1,1,Olympic Games qualification,', '1975-07-07,Iceland,Norway,1,1,Olympic Games qualification,',
      '1975-07-17,Norway,Iceland,3,2,Olympic Games qualification,', '1984-09-06,Portugal,Bulgaria,1,0,', '2002-10-12,Georgia,Russia,0,0,UEFA Euro qualification,'];
    const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(added.every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]); })
      && !['1986-05-21,France,Guatemala', '1986-05-25,Italy,Guatemala', '1996-05-22,Brazil,Croatia', '1988-07-31,Sweden,Brazil', '1986-05-20,Paraguay,Denmark', '1971-01-20,Cyprus,Greece',
        '1902-04-05,Scotland,England', '1986-05-23,Northern Ireland,Scotland', '1949-07-23,Israel,Cyprus', '1920-08-24,France,Greece'].some(a => row(a).length)
      && /\{date:'2002-10-12', home:'Georgia', away:'Russia', score:'0-0', ab:1,/.test(pg),
      'older matches, Europe: added rows each name World Football Elo Ratings and a second record, Georgia v Russia 2002 is shown as abandoned; unofficial, Olympic-side and one-list matches stay out'); }

  /* The same check for the Americas, first part (1 Dec 2026). */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1948-03-01,Costa Rica,Panama,7,0,CCCF Championship,', '1951-03-05,Costa Rica,Venezuela,3,1,Pan American Games,', '1960-03-19,Costa Rica,Mexico,0,3,Pan American Championship,',
      '1961-03-14,Costa Rica,Guatemala,4,2,CCCF Championship,', '1980-07-01,Venezuela,Costa Rica,2,0,', '1980-07-05,Venezuela,Costa Rica,1,1,', '1991-05-14,Costa Rica,Uruguay,0,1,',
      '1996-10-02,Venezuela,Costa Rica,2,0,', '2014-09-03,El Salvador,Guatemala,1,2,UNCAF Cup,', '2014-09-10,Panama,Nicaragua,2,0,UNCAF Cup,', '2014-09-13,El Salvador,Panama,0,1,UNCAF Cup,'];
    ok(added.every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /RSSSF \(/.test(r[0]); })
      && !['1922-11-19,Argentina,Uruguay', '1956-12-05,Brazil,Argentina', '1967-06-01,Russia,Mexico', '2010-06-09,Chile,New Zealand', '1975-11-30,Costa Rica,Guatemala',
        '1987-05-23,Canada,United States', '1995-09-27,Brazil,Romania', '1971-04-21,Haiti,Mexico', '1962-06-19,Uruguay,Czechoslovakia'].some(a => row(a).length),
      'older matches, the Americas: added rows name both records; dissident, selection and Olympic sides and one-list matches stay out'); }

  /* The same check for the Caribbean islands, the second part of the Americas (1 Dec 2026). */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1950-02-01,Antigua and Barbuda,Montserrat,2,0,Leeward Islands Tournament,', '1952-02-08,Montserrat,Saint Kitts and Nevis,3,2,', '1973-12-16,Venezuela,Dominican Republic,1,0,',
      '1979-07-12,Puerto Rico,Costa Rica,0,4,Pan American Games,', '1988-11-20,Antigua and Barbuda,Saint Lucia,2,0,', '1992-03-06,Grenada,Saint Vincent and the Grenadines,0,0,CFU Caribbean Cup qualification,',
      '2001-03-18,Grenada,Saint Vincent and the Grenadines,2,0,Windward Islands Tournament,', '2008-09-15,Martinique,Saint Vincent and the Grenadines,3,0,', '2014-10-10,Guadeloupe,Martinique,1,2,'];
    ok(mf.filter(l => /^\d{4}-\d{2}-\d{2},/.test(l)).length >= 2700 && added.every(a => { const r = row(a); return r.length === 1 && /World Football Elo Ratings/.test(r[0]) && /RSSSF \(/.test(r[0]); })
      && !['1987-04-18,Bermuda,Canada', '1965-07-17,Jamaica,Bahamas', '1975-03-16,Jamaica,Dominican Republic', '2002-01-19,Dominica,British Virgin Islands', '1968-10-27,Dominica,Sint Maarten',
        '2004-12-11,Anguilla,Sint Eustatius', '2001-05-06,Saint Kitts and Nevis,Puerto Rico'].some(a => row(a).length),
      'older matches, the Caribbean islands: added rows name both records; undated, one-list and Olympic-qualifier matches stay out'); }

  /* Hand-added 1976 Olympic matches rechecked against the national lists (1 Dec 2026). */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    ok(!row('1976-07-23,Russia,North Korea').length && !row('1976-07-19,Guatemala,Israel').length
      && row('1976-07-25,Poland,North Korea,5,0,Olympic Games,Montreal,').length === 1 && /official for the Polish FA/.test(row('1976-07-25,Poland,North Korea')[0]),
      'older matches: the Soviet Union v North Korea and Guatemala v Israel of the 1976 Olympics are out; Poland v North Korea stays, with both records named'); }

  /* Leftovers of the country-by-country check (1 Dec 2026): four matches in, the 1960 abandoned qualifier marked and
     awarded, and the matches one national list leaves out stay out. */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const added = ['1959-04-03,Taiwan,Hong Kong,7,4,AFC Asian Cup qualification,Manila,Philippines,TRUE,', '1960-04-30,South Korea,Taiwan,0,1,Olympic Games qualification,Taipei,',
      '1967-08-01,Taiwan,Philippines,9,0,AFC Asian Cup qualification,', '1974-11-10,Taiwan,Thailand,3,2,Vietnam Independence Cup,Saigon,Vietnam Republic,TRUE,'];
    ok(added.every(a => row(a).length === 1 && /RSSSF \(/.test(row(a)[0]))
      && /\{date:'1960-04-30', home:'South Korea', away:'Taiwan', score:'0-1', ab:1, awarded:\[0, 2\],/.test(pg)
      && !['1967-07-29,Taiwan,Japan', '1978-02-07,Hong Kong,China', '1974-11-02,Indonesia,Cambodia', '1974-01-10,Indonesia,Cambodia'].some(a => row(a).length)
      && !mf.some(l => l.split(',')[5] === 'Arab Games'),
      'older matches, leftovers: four matches in with their records named, the 1960 Olympic qualifier abandoned and awarded, one-list matches out'); }

  /* Reasons for the sides that played no qualifier for the Asian Cups of 2000, 2004 and 2007 (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const i = pg.indexOf("'men|AFC Asian Cup|2007':{"), blk = pg.slice(i, pg.indexOf("'men|African Cup of Nations|2002'", i));
    const names = ['North Korea', 'Maldives', 'Myanmar', 'Turkmenistan', 'Northern Mariana Islands', 'Afghanistan', 'Bhutan', 'Brunei', 'Cambodia', 'Guam', 'Kyrgyzstan', 'Macau', 'Nepal',
      'Philippines', 'Tajikistan', 'Laos', 'Mongolia', 'Timor-Leste'];
    ok(i > 0 && names.every(n => blk.includes("'"+n+"'") || blk.includes(n+':')) && /'men\|AFC Asian Cup\|2000':\{Afghanistan:/.test(pg)
      && /'men\|AFC Asian Cup\|2004':\{Cambodia:'did not enter', Philippines:'did not enter'/.test(pg) && /const NMI_NOT_AFC = 'not yet a member of the Asian confederation: it became an associate member in July 2009/.test(pg),
      'Asian Cups of 2000, 2004 and 2007: every side that played no qualifier has a reason'); }

  /* African sides that withdrew, were excluded or were disqualified during qualifying (1 Dec 2026): merged into the editions' lines,
     not overwriting the reasons already there. */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const i = pg.indexOf('const ANN = n =>'), blk = pg.slice(i, pg.indexOf('EDITION_ABSENT[k] = {...(EDITION_ABSENT[k] || {}), ...v};', i));
    ok(i > 0 && /'men\|African Cup of Nations\|2010':WC10_OUT/.test(blk) && /12 September 2008/.test(blk) && /25 March 2008/.test(blk)
      && /'men\|African Cup of Nations\|1996':\{Lesotho:ANN\('six matches'\)/.test(blk) && /Sierra Leone':'disqualified on 30 November 2018/.test(blk)
      && /'men\|African Cup of Nations\|1996':\{Nigeria:'qualified as holders/.test(pg) && /'men\|FIFA World Cup\|1994':\{Serbia:/.test(pg),
      'African qualifying: withdrawals and exclusions with annulled results have a reason, added to the editions\' existing lines'); }

  /* More reasons (1 Dec 2026): Papua New Guinea 2007-08, Saint Lucia 2022, Morocco 1974, and the African Cups of 2008, 2012 and 2013. */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/'men\|FIFA World Cup\|2010':\{\.\.\.WC10_OUT, 'Papua New Guinea':PNG_2007\}/.test(pg) && /'men\|Oceania Nations Cup\|2008':\{'Papua New Guinea':PNG_2007, Kiribati:'did not take part/.test(pg) && /Tuvalu:'not yet a member of the Oceania confederation: it became an associate member on 15 November 2006'/.test(pg)
      && /'men\|FIFA World Cup\|2022':\{'Saint Lucia':'withdrew in March 2021/.test(pg) && /'men\|African Cup of Nations\|1974':\{Morocco:'did not enter: Morocco boycotted it/.test(pg)
      && /'men\|African Cup of Nations\|2013':\{\.\.\.DNE\(\['Comoros', 'Djibouti', 'Eritrea', 'Mauritania', 'Mauritius', 'Somalia'\]\)/.test(pg) && /'Guinea-Bissau':'entry rejected by the African confederation over unpaid debts'/.test(pg),
      'reasons: Papua New Guinea 2010, Saint Lucia 2022, Morocco 1974 and the African Cups of 2008, 2012 and 2013'); }

  /* Held African matches settled by a third record (1 Dec 2026). */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    const added = ['1972-10-29,Niger,Burkina Faso,1,2,All-African Games qualification,Lomé,Togo,TRUE,', '1979-12-21,Algeria,Morocco,3,0,Olympic Games qualification,',
      '1987-10-04,Tunisia,Egypt,0,0,Olympic Games qualification,Tunis,', '1987-11-13,Egypt,Tunisia,0,1,Olympic Games qualification,Cairo,', '2001-07-07,Gambia,Burkina Faso,1,0,WAFU Nations Cup qualification,'];
    ok(added.every(a => row(a).length === 1) && mf.filter(l => /^1964-03-2\d,(Morocco,Nigeria|Nigeria,Morocco),/.test(l)).length === 1 && /'WAFU Zone B Cup','WAFU Nations Cup',/.test(fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8')),
      'held African matches settled by a third record are in; Morocco v Nigeria 1964 is in once, date unconfirmed (Seb, 8 Dec)'); }

  /* Ethiopia v Sudan, May 2011: the archive's 29 May moved to the 28th, as four records have it (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/\{date:'2011-05-29', home:'Ethiopia', away:'Sudan', score:'1-2', set:\{ts:Date\.UTC\(2011, 4, 28\)\}/.test(pg), 'Ethiopia v Sudan 2011 is dated 28 May'); }

  /* Held Asian matches settled by a third record (1 Dec 2026). */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    ok(row('1964-11-18,Iraq,Jordan,3,1,Arab Cup,Kuwait City,').length === 1 && row('1971-06-20,Lebanon,Iraq,1,0,Olympic Games qualification,Beirut,').length === 1
      && /,TRUE$/.test(row('2005-01-30,Saudi Arabia,Turkmenistan,1,2,')[0] || '') && !row('2003-08-14,Syria,Lebanon').length && !row('1963-12-21,Myanmar,German DR').length,
      'held Asian matches settled by a third record are in; the Saudi Arabia v Turkmenistan rematch is marked separate'); }

  /* More held matches settled by a third record: UAE v Bulgaria 1988 and three Caribbean ones (1 Dec 2026). */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    ok(['1988-01-26,United Arab Emirates,Bulgaria,1,3,Friendly,Dubai,', '1960-02-17,Costa Rica,Suriname,3,1,CCCF Championship,Havana,Cuba,TRUE,',
      '1987-05-31,Guyana,Dominican Republic,4,0,Olympic Games qualification,Georgetown,', '1992-06-17,Martinique,Suriname,4,1,CFU Caribbean Cup,'].every(a => row(a).length === 1)
      && !row('1971-09-21,Russia,India').length, 'UAE v Bulgaria 1988 and three Caribbean held matches are in; the second Soviet Union v India of 1971 stays out'); }

  /* The archive's Suriname 2-1 Guyana of 1923 was against a Georgetown club, and Suriname's list does not count it (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/\{date:'1923-08-27', home:'Suriname', away:'Guyana', score:'2-1', drop:'/.test(pg), 'Suriname v Guyana 1923 (a club opponent) is taken out'); }

  /* Reasons for the European Championships of 1960-1992, the Oceania Nations Cup and Copa America 1967 (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/'men\|UEFA Euro\|1960':\{\.\.\.DNE\(/.test(pg) && /\['England','Germany','Italy','Netherlands'\]\.map\(t => \[t, 'did not enter: it had voted against creating the tournament in 1957'\]\)/.test(pg)
      && /'men\|UEFA Euro\|1964':DNE\(\['Cyprus','Finland','Germany','Scotland'\]\)/.test(pg)
      && /'men\|UEFA Euro\|1988':\{'Faroe Islands':FRO_UEFA, Liechtenstein:LIE_EURO, 'San Marino':/.test(pg)
      && /FRO_UEFA = 'not yet a UEFA member: it joined on 18 April 1990'/.test(pg)
      && /'men\|Oceania Nations Cup\|2024':\{Kiribati:OFC_ASSOC, Tuvalu:OFC_ASSOC, 'American Samoa':'did not enter', 'New Caledonia':'entered, then withdrew on 5 June 2024/.test(pg)
      && /'men\|Copa América\|1967':\{Brazil:'withdrew', Peru:'withdrew'\}/.test(pg) && /Niger:ANN\(\), Madagascar/.test(pg),
      'European Championship 1960-1992, Oceania Nations Cup and Copa America 1967 absences carry reasons'); }

  /* Gold Cup absences, 1991-2019 (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/'men\|Gold Cup\|1998':\{\.\.\.GC_DNE\(\['Bahamas','Guadeloupe','Montserrat','Saint Martin'\]\), 'Puerto Rico':'withdrew from its qualifying group', Canada:'qualified, then withdrew; Jamaica took its place'\}/.test(pg)
      && /GC_BON = 'not yet a member of CONCACAF: it became an associate member on 19 April 2013'/.test(pg)
      && /'men\|Gold Cup\|2019':\{Guatemala:'could not enter qualifying/.test(pg) && !/'men\|Gold Cup\|2000':\{[^}]*'Saint Martin'/.test(pg),
      'Gold Cup absences 1991-2019 carry reasons; Saint Martin 2000 is left without one'); }

  /* CONCACAF Championship absences, 1965-1989 (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/'men\|CONCACAF Championship\|1965':\{\.\.\.GC_DNE\(/.test(pg) && /'Cuba':'excluded: Guatemala, the host, said it would not issue visas to the Cubans/.test(pg)
      && /'men\|CONCACAF Championship\|1969':\{[^}]*'Haiti':'qualified, beating the United States/.test(pg) && !/'men\|CONCACAF Championship\|1969':\{[^}]*'Cuba'/.test(pg)
      && /'men\|CONCACAF Championship\|1977':\{[^}]*'Honduras':'withdrew before the qualifying matches were played'/.test(pg),
      'CONCACAF Championship absences 1965-1989 carry reasons; Cuba 1969 is left without one'); }

  /* Same-day duplicates and wrong opponents found by a scan (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const row = start => mf.filter(l => l.startsWith(start));
    ok(['1949-01-16\', home:\'Vietnam\'', '1954-05-01\', home:\'Taiwan\', away:\'Vietnam\'', '1954-05-03\', home:\'Philippines\', away:\'Vietnam\'',
        '1967-04-02\', home:\'Togo\', away:\'Niger\'', '1996-12-21\', home:\'Zimbabwe\', away:\'Tanzania\'', '2023-06-13\', home:\'Curaçao\', away:\'Costa Rica\'']
        .every(k => new RegExp("\\{date:'"+k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')+"[^}]*drop:'").test(pg))
      && /men: \{'South Yemen':'Yemen DPR'\}/.test(pg)
      && !row('1981-08-22,Iraq,Guinea').length && !row('1981-08-24,Iraq,Guinea').length && !row('2012-06-27,Iraq,Egypt').length && !row('2012-06-30,Egypt,Lebanon').length
      && !row('1982-11-21,South Korea,Yemen DPR').length && row('1967-04-02,Togo,Nigeria,1,0,African Cup of Nations qualification,Lomé,').length === 1
      && row('1954-05-01,Taiwan,Vietnam Republic,3,2,Asian Games,Manila,').length === 1,
      'same-day duplicates and wrong opponents are fixed'); }

  /* Asian Cup absences, 1956-2024 (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/AC_TPE = 'expelled from the Asian confederation in 1974; it played in Oceania until it rejoined in 1989'/.test(pg)
      && /'men\|AFC Asian Cup\|1984':AC\(\[[^\]]*\], \[\], \{'North Korea':'banned for two years/.test(pg)
      && /'men\|AFC Asian Cup\|2019':\{Indonesia:'excluded from qualifying: FIFA suspended its association on 30 May 2015/.test(pg)
      && /Iraq:'withdrew on 6 April 1988, in protest/.test(pg) && !/'men\|AFC Asian Cup\|1992':AC\([^)]*'Kuwait'/.test(pg),
      'Asian Cup absences 1956-2024 carry reasons; Kuwait and Bahrain 1992 played (the Al Ain group) and need none'); }

  /* African Cup of Nations absences, 1962-2025-26 (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/const AFX = \(last, L, rest\) => /.test(pg) && /'Zimbabwe':1980\};/.test(pg)
      && /'men\|African Cup of Nations\|1962':AFX\(1961, \[[^\]]*'Guinea'[^\]]*\]\)/.test(pg)
      && /'men\|African Cup of Nations\|2008':\{Djibouti:'withdrew from qualifying in August 2006, before playing'\}/.test(pg)
      && /'men\|African Cup of Nations\|2024':\{Eritrea:'withdrew from qualifying on 2 March 2022, before playing'\}/.test(pg)
      && !/'men\|African Cup of Nations\|1974':AFX\([^)]*'Somalia'/.test(pg) && /'men\|African Cup of Nations\|1980':AFX\(1979, \[[^\]]*'Mali'/.test(pg),
      'African Cup of Nations absences 1962-2025-26 carry reasons; Zanzibar 1962-63 is left without one, Somalia 1974 played, Mali 1980 did not enter'); }

  /* Antigua and Barbuda and Montserrat in the early CONCACAF Championships (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/const CC_NY = y => 'not yet a member of CONCACAF: it joined in '\+y;/.test(pg) && /Montserrat:CC_NY\(1996\)/.test(pg) && /\+y < 1972 \? \{'Antigua and Barbuda':CC_NY\(1972\)\}/.test(pg),
      'Antigua and Barbuda (to 1971) and Montserrat (to 1989) were not yet CONCACAF members'); }

  /* Women's European and CONCACAF championships (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/'women\|UEFA Euro\|1995':\{\.\.\.DNE\(\['Austria', 'Northern Ireland', 'Republic of Ireland'\]\), Serbia:'not admitted to qualifying/.test(pg)
      && /'women\|UEFA Euro\|2017':\{[^}]*Kosovo:'not yet a UEFA member when qualifying began \(it joined on 3 May 2016\)'\}/.test(pg)
      && /'women\|OFC Nations Cup\|2018':\{Kiribati:OFC_ASSOC\}/.test(pg)
      && /'women\|CONCACAF Championship\|2014':\{[^}]*Anguilla:'withdrew from qualifying in May 2014, before playing'/.test(pg)
      && !/'women\|CONCACAF Championship\|2014':\{[^}]*'Aruba'/.test(pg),
      'women: Euro 1984-2025 and CONCACAF 2000-2024 absences carry reasons; the 2014 Caribbean Cup first-round sides played and need none'); }

  /* Held matches settled by a third record (1 Dec 2026, evening): India v Ceylon 1963 and Afghanistan v Iran 1941 are
     hand-added; Tunisia's Tripoli Fair matches with Kuwait, Iraq and Libya are gone, as Tunisia's list counts none of them. */
  { const mf = fs.readFileSync(path.join(HERE, 'store', 'manual-men.csv'), 'utf8').split('\n');
    const has = start => mf.some(l => l.startsWith(start));
    ok(has('1963-12-22,Sri Lanka,India,3,5,Olympic Games qualification,Colombo,') && has('1963-12-29,India,Sri Lanka,7,0,Olympic Games qualification,Bangalore,')
      && has('1941-08-24,Afghanistan,Iran,0,0,Friendly,Kabul,') && has('1982-05-21,Morocco,Kuwait,3,3,Friendly,Rabat,') && !has('1965-03-19,Tunisia,Kuwait,') && !has('1966-03-11,Iraq,Tunisia,') && !has('1966-03-14,Libya,Tunisia,'),
      'hand-added: India v Ceylon 1963, Afghanistan v Iran 1941 and Morocco v Kuwait 1982 in; Tunisia\'s Tripoli Fair matches of 1965-66 out'); }
  /* Same-day duplicates settled (1 Dec 2026): Bohemia and Moravia v Austria 1939, the Tripoli Fair matches of 1965-66
     and the Uzbekistan XI in India, 2001. */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const has = (d, h, a, sc, what) => new RegExp("\\{date:'"+d+"', home:'"+h+"', away:'"+a+"', score:'"+sc+"', "+what).test(pg);
    ok(has('1939-11-12', 'Czechoslovakia', 'Austria', '4-4', 'drop:') && has('1965-03-14', 'Morocco', 'Tunisia', '0-0', 'drop:')
      && has('1966-03-18', 'Morocco', 'Tunisia', '1-0', 'drop:') && has('2001-01-17', 'Chile', 'Uzbekistan', '2-0', 'drop:')
      && has('2001-01-12', 'Uzbekistan', 'Bahrain', '5-0', 'drop:') && has('1966-03-11', 'Libya', 'Morocco', '4-0', 'set:\\{ts:Date\\.UTC\\(1966, 2, 12\\)\\}')
      && has('1966-03-18', 'Iraq', 'Morocco', '0-1', 'set:\\{ts:Date\\.UTC\\(1966, 2, 15\\)\\}') && has('1966-03-14', 'Libya', 'Iraq', '0-2', 'set:\\{ts:Date\\.UTC\\(1966, 2, 18\\)\\}')
      && !/\{date:'2001-01-15', home:'Chile', away:'Bahrain'/.test(pg),
      'archive fixes: Bohemia-Moravia v Austria 1939, Morocco v Tunisia at Tripoli 1965 and 1966 and the Uzbekistan XI of 2001 out; Libya v Morocco 1966 on 12 March; Chile v Bahrain stays'); }

  /* Women's archive before 2014 checked against Wikipedia (1 Dec 2026): four archive rows on a wrong date that duplicate
     hand-added matches are dropped. */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(['2004-05-12\', home:\'Eritrea\', away:\'Tanzania\', score:\'1-1\', drop:', '2005-05-06\', home:\'Thailand\', away:\'India\', score:\'3-2\', drop:',
        '2005-05-06\', home:\'Uzbekistan\', away:\'Myanmar\', score:\'1-2\', drop:', '2018-05-07\', home:\'Burkina Faso\', away:\'Gambia\', score:\'2-1\', drop:'].every(x => pg.includes("{date:'" + x)),
      'women: four archive rows on a wrong date that duplicate hand-added matches are dropped'); }

  /* The 644 women's matches the first pass left unconfirmed, checked against Wikipedia and RSSSF (1 Dec 2026): five
     archive rows out (four duplicates on a wrong date and a United States v Italy match no record has), five dates moved
     and one city corrected. */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const has = (d, h, a, sc, rest) => new RegExp("\\{date:'" + d + "', home:'" + h + "', away:'" + a + "', score:'" + sc + "', " + rest).test(pg);
    ok(has('1983-08-19', 'Belgium', 'Denmark', '2-2', 'drop:') && has('2010-11-03', 'Morocco', 'Senegal', '0-1', 'drop:') && has('2010-11-03', 'Sierra Leone', 'Guinea', '1-1', 'drop:')
      && has('2010-11-03', 'Tanzania', 'Ethiopia', '1-1', 'drop:') && has('2007-01-19', 'United States', 'Italy', '2-1', 'drop:')
      && has('1994-04-19', 'Hungary', 'Norway', '0-4', 'set:\\{ts:Date\\.UTC\\(1994, 5, 4\\)\\}') && has('1994-06-04', 'Norway', 'Finland', '4-0', 'set:\\{ts:Date\\.UTC\\(1994, 8, 4\\)\\}')
      && has('2003-11-20', 'Norway', 'Belgium', '6-0', 'set:\\{ts:Date\\.UTC\\(2003, 4, 11\\)\\}') && has('2004-02-20', 'Belgium', 'Spain', '2-0', 'set:\\{ts:Date\\.UTC\\(2004, 4, 2\\)\\}')
      && has('2004-12-20', 'Sweden', 'Serbia', '5-1', 'set:\\{ts:Date\\.UTC\\(2004, 4, 12\\)\\}') && has('2008-07-02', 'Norway', 'United States', '0-4', "set:\\{city:'Fredrikstad'\\}") && has('2018-04-09', 'Equatorial Guinea', 'Kenya', '2-0', 'drop:'),
      'women: second check of the unconfirmed matches before 2014: five out, five dates moved, Fredrikstad for Norway v United States 2008'); }

  /* Women's 2014 Caribbean Cup first round: 21 matches added from RSSSF and CONCACAF.com (1 Dec 2026). */
  { const wf = fs.readFileSync(path.join(HERE, 'store', 'manual-women.csv'), 'utf8').split('\n');
    const cc = wf.filter(l => /^2014-0[56]-\d\d,.*,CONCACAF Championship qualification,/.test(l) && /RSSSF \(Women's Caribbean Cup 2014/.test(l));
    ok(cc.length === 21 && cc.some(l => l.startsWith('2014-06-20,Saint Lucia,Jamaica,0,14,'))
      && cc.some(l => l.startsWith('2014-05-27,Turks and Caicos,Cayman Islands,0,3,CONCACAF Championship qualification,Providenciales,Turks and Caicos Islands,FALSE,'))
      && cc.some(l => l.startsWith('2014-06-03,Haiti,Cuba,1,0,CONCACAF Championship qualification,Mirebalais,Haiti,FALSE,')),
      'women: the 21 first-round matches of the 2014 Caribbean Cup are in, each with RSSSF and CONCACAF.com'); }

  /* Women's FIFA pass, the Caribbean (26 Dec 2026): the 2000 CFU women's cup, the 2018 CFU Challenge Series groups
     and Bermuda v Belize 2026, each on FIFA's record with a second record for the local day; Group A of the 2018
     Caribbean qualifiers moved to 5 May. */
  { const wf = fs.readFileSync(path.join(HERE, 'store', 'manual-women.csv'), 'utf8').split('\n'), pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const cfu = wf.filter(l => /^2000-\d\d-\d\d,.*,CFU Women's Caribbean Cup,/.test(l) && /checked 2026-12-26/.test(l));
    const cs = wf.filter(l => /^2018-04-\d\d,.*,CFU Women's Challenge Series,/.test(l) && /checked 2026-12-26/.test(l));
    ok(cfu.length === 17 && cs.length === 12
      && cfu.some(l => l.startsWith('2000-11-18,Saint Lucia,Haiti,1,3,CFU Women\'s Caribbean Cup,Gros Islet,Saint Lucia,FALSE,'))
      && cs.some(l => l.startsWith('2018-04-20,United States Virgin Islands,Haiti,0,14,CFU Women\'s Challenge Series,Port-au-Prince,Haiti,TRUE,'))
      && wf.filter(l => l.startsWith('2026-06-04,Bermuda,Belize,4,0,Friendly,Hamilton,Bermuda,FALSE,')).length === 1 && /,TRUE$/.test(wf.find(l => l.startsWith('2026-06-04,Bermuda,Belize,')))
      && /\{date:'2018-05-10', home:'Puerto Rico', away:'Anguilla', score:'10-0', set:\{ts:Date\.UTC\(2018, 4, 5\)\}\}/.test(pg)
      && /\{date:'2018-05-10', home:'Dominican Republic', away:'Cuba', score:'1-5', set:\{ts:Date\.UTC\(2018, 4, 5\)\}\}/.test(pg)
      && /"CFU Women's Caribbean Cup","CFU Women's Challenge Series"/.test(pg),
      'women: the 2000 CFU cup (17), the 2018 Challenge Series (12) and Bermuda 4-0 Belize are in; Group A 2018 on 5 May');
    const fr = wf.filter(l => /,Friendly,/.test(l) && /checked 2026-12-26/.test(l));
    ok(fr.length === 13 && fr.some(l => l.startsWith('2019-11-30,Belize,Guatemala,0,2,Friendly,Belmopan,Belize,FALSE,'))
      && fr.some(l => l.startsWith('2019-05-19,Jamaica,Panama,3,1,Friendly,Kingston,Jamaica,FALSE,')),
      'women: 12 Caribbean and Central American friendlies from FIFA\'s record, each on its local day from a second record');
    /* Mexico's friendlies from FIFA's record (27 Dec 2026), each on its local day from a second record */
    const mx = wf.filter(l => /,Mexico,|^[^,]*,Mexico,/.test(l) && /checked 2026-12-27/.test(l) && !/local day not yet confirmed/.test(l) && !/^2005-10-19,Mexico,Australia,/.test(l));
    ok(mx.length === 10 && mx.some(l => l.startsWith('2017-06-10,Mexico,Venezuela,3,0,Friendly,Monterrey,Mexico,FALSE,'))
      && mx.some(l => l.startsWith('2007-06-05,Mexico,Panama,3,1,Friendly,Mexico City,Mexico,FALSE,')) && mx.some(l => l.startsWith('2011-05-18,Mexico,Costa Rica,3,0,Friendly,Cozumel,Mexico,FALSE,')),
      'women: 10 of Mexico\'s friendlies from FIFA\'s record (2007-2017), each on its local day from a second record');
    /* FIFA's "A" matches in the Americas with no second record of the local day: in on FIFA's day, marked Date unconfirmed (Seb, 27 Dec 2026: "Add, marked") */
    const utc = [...pg.matchAll(/\{date:'(\d{4}-\d\d-\d\d)', home:'([^']+)', away:'([^']+)', score:'(\d+)-(\d+)', dateNote:'[^']*a day it counts in UTC[^']*'\}/g)];
    const rowFor = x => wf.some(l => l.startsWith(x[1] + ',' + x[2] + ',' + x[3] + ',' + x[4] + ',' + x[5] + ',') && /checked 2026-12-27/.test(l));
    ok(utc.length === 77 && utc.every(rowFor) && wf.some(l => l.startsWith('2009-04-16,Cuba,Venezuela,0,6,Friendly,,Cuba,FALSE,'))
      && utc.some(x => x[1] === '2016-06-24' && x[2] === 'Nicaragua') && utc.some(x => x[1] === '1999-06-12' && x[2] === 'Nigeria')
      && !wf.some(l => /^2019-09-27,Guatemala,Belize,9,0,/.test(l)) && !wf.some(l => /^2015-01-11,Barbados,Dominica,/.test(l)),
      'women: 77 of FIFA\'s "A" matches in the Americas are in on FIFA\'s day and marked Date unconfirmed (FIFA counts days in UTC); those where the score is in doubt stay out'); }
  /* Three women's days set right (27 Dec 2026): Senegal 1-0 Burkina Faso to 13 April 2026; Northern Ireland 0-6 Netherlands and Ethiopia 1-3 Tanzania to the days most records give, marked */
  { const {loadModel} = await import('./lib/model.mjs');
    const mm = loadModel(path.join(HERE, '..', 'index.html'));
    mm.load('women', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'women.json'), 'utf8')));
    const r = mm.run(`(() => { const d = (h, a, y) => state.matches.women.filter(m => m.home === h && m.away === a && fmtDate(m.ts).startsWith(y)).map(m => fmtDate(m.ts) + (m.dateNote ? '*' : ''));
      return {sen:d('Senegal', 'Burkina Faso', '2026-04'), nir:d('Northern Ireland', 'Netherlands', '1990'), eth:d('Ethiopia', 'Tanzania', '2010')}; })()`);
    ok(r.sen.join() === '2026-04-13,2026-04-16' && r.nir.join() === '1990-03-17*' && r.eth.join() === '2010-03-07*',
      'women: Senegal 1-0 Burkina Faso on 13 April 2026; Northern Ireland 0-6 Netherlands (17 Mar 1990) and Ethiopia 1-3 Tanzania (7 Mar 2010) on the days most records give, marked Date unconfirmed ' + JSON.stringify(r)); }
  /* RSSSF's Northern Ireland list with the opponent's results page (27 Dec 2026); Scotland 3-2 Iceland, 20 Sep 1981, which FIFA's record names as Ireland */
  { const wf6 = fs.readFileSync(path.join(HERE, 'store', 'manual-women.csv'), 'utf8').split('\n').filter(l => /RSSSF's Northern Ireland women's list/.test(l) && /checked 2026-12-27/.test(l));
    const pg6 = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    const {loadModel} = await import('./lib/model.mjs');
    const m6 = loadModel(path.join(HERE, '..', 'index.html'));
    m6.load('women', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'women.json'), 'utf8')));
    const r6 = m6.run(`(() => state.matches.women.filter(m => fmtDate(m.ts) === '1981-09-20' && m.home === 'Scotland').map(m => m.away + '|' + m.city + '|' + m.hs + '-' + m.as))()`);
    ok(wf6.length === 6 && wf6.some(l => l.startsWith('1978-05-13,Northern Ireland,Republic of Ireland,1,1,Friendly,Larne,')) && wf6.some(l => l.startsWith('1990-04-21,Scotland,Northern Ireland,4,1,Friendly,Stranraer,'))
      && /\{date:'1979-06-03', home:'Northern Ireland', away:'Scotland', score:'0-3', dateNote:'2 or 3 June 1979/.test(pg6) && r6.join() === 'Iceland|Kilmarnock|3-2',
      'women: 6 from RSSSF\'s Northern Ireland list with the opponent\'s results page, and Scotland 3-2 Iceland (1981), not Ireland as FIFA\'s record had it ' + r6.join()); }
  /* Second sides and double entries (27 Dec 2026): a team's second side, on a day its senior team played elsewhere, is out; a row in twice is in once */
  { const {loadModel} = await import('./lib/model.mjs');
    const mw = loadModel(path.join(HERE, '..', 'index.html')); mw.load('women', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'women.json'), 'utf8')));
    const mm = loadModel(path.join(HERE, '..', 'index.html')); mm.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8')));
    const q = `(() => { const n = (h, a, d) => state.matches[state.gender].filter(m => m.home === h && m.away === a && fmtDate(m.ts) === d).length; return [n('Venezuela','Haiti','2023-07-01'), n('Paraguay','Jamaica','2023-10-25'), n('South Africa','Eswatini','2024-10-25'), n('Denmark','South Africa','2024-10-25'), n('South Africa','Ghana','2011-09-11'), n('South Africa','Tanzania','2011-09-08'), n('Belgium','Spain','2004-05-02'), n('Norway','Finland','1994-09-04'), n('Panama','Jamaica','2023-10-25')].join(); })()`;
    const rw = mw.run(`state.gender = 'women', ${q}`), rm = mm.run(`(() => { state.gender = 'men'; return state.matches.men.filter(m => m.home === 'Canada' && m.away === 'Chile' && fmtDate(m.ts) === '1984-07-25').length; })()`);
    ok(rw === '0,0,0,1,0,1,1,1,1' && rm === 1,
      'second sides on a day their senior team played elsewhere are out (Haiti 2023, Jamaica 2023, South Africa 2024 and 2011), and rows in twice are in once (Belgium-Spain 2004, Norway-Finland 1994, Canada-Chile 1984) ' + rw + ' / ' + rm); }
  /* Venues put right from the next-day scan (27 Dec 2026) */
  { const {loadModel} = await import('./lib/model.mjs');
    const mv = loadModel(path.join(HERE, '..', 'index.html')); mv.load('women', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'women.json'), 'utf8')));
    const rv = mv.run(`(() => { const f = (h, a, d) => { const x = state.matches.women.find(m => m.home === h && m.away === a && fmtDate(m.ts) === d); return x ? [x.city, x.country, x.neutral, x.tournament, x.dateNote ? 'note' : ''].join('/') : 'none'; };
      return [f('France','Soviet Union','1990-04-20'), f('France','Hungary','1995-09-08'), f('Wales','Scotland','1976-05-21'), f('China','France','1990-04-21')].join(' | '); })()`);
    ok(rv === 'Shumen/Bulgaria/true/Varna Tournament/note | Jesolo/Italy/true/Friendly/ | St Albans/England/true/Pony Home Championship/ | Varna/Bulgaria/true/Varna Tournament/',
      'venues put right: France 7-1 Soviet Union at Shumen on 20 Apr 1990 (Varna Tournament), France 2-0 Hungary at Jesolo (1995), Wales 2-3 Scotland at St Albans (1976) ' + rv); }
  /* Mexico 0-2 Australia, El Paso, on the local day (27 Dec 2026) */
  { const ma = fs.readFileSync(path.join(HERE, 'store', 'manual-women.csv'), 'utf8').split('\n').filter(l => /^2005-10-(19|20),Mexico,Australia,/.test(l));
    ok(ma.length === 1 && ma[0].startsWith('2005-10-19,Mexico,Australia,0,2,Friendly,El Paso,United States,TRUE,,') && /FIFA match data/.test(ma[0]),
      'Mexico 0-2 Australia (FIFA "A" match) is in once, on 19 Oct 2005 in El Paso, the local day from Australia\'s results page'); }
  /* The Sao Paulo state team at the 2006 Peace Queen Cup is not Brazil (27 Dec 2026) */
  { const {loadModel} = await import('./lib/model.mjs');
    const mp = loadModel(path.join(HERE, '..', 'index.html')); mp.load('women', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'women.json'), 'utf8')));
    const rp = mp.run(`(() => { state.gender = 'women'; const f = t => state.matches.women.filter(m => m.tournament === 'Peace Queen Cup' && fmtDate(m.ts).startsWith('2006') && (m.home === t || m.away === t)).length; return [f('Brazil'), f('Italy'), f('Canada')].join(); })()`);
    ok(rp === '0,2,3', 'the 2006 Peace Queen Cup has no Brazil match (the Sao Paulo state team played), Italy and Canada keep theirs ' + rp); }
  /* The line (Seb, 27 Dec 2026) */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/<p class="hm-kicker">The ranking without the politics<\/p><h1>/.test(pg) && /<meta name="description" content="The ranking without the politics\. /.test(pg),
      'the home page and the page description carry the line: the ranking without the politics'); }
  /* Men's second sides at the 2025 COSAFA Cup, the 2026 Mukuru Four Nations and the 2025 Pelican Cup (27 Dec 2026) */
  { const {loadModel} = await import('./lib/model.mjs');
    const mm2 = loadModel(path.join(HERE, '..', 'index.html')); mm2.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8')));
    const r2 = mm2.run(`(() => { state.gender = 'men'; const M = state.matches.men; const f = (t, re, y) => M.filter(x => re.test(x.tournament) && fmtDate(x.ts).startsWith(y) && (x.home === t || x.away === t)).length;
      return [f('South Africa', /COSAFA/, '2025'), f('Comoros', /COSAFA/, '2025'), f('Zambia', /Mukuru/, '2026'), f('Saint Kitts and Nevis', /Pelican/, '2025'), f('Angola', /COSAFA/, '2025'), f('South Africa', /Friendly/, '2025-06-10')].join(); })()`);
    ok(r2 === '0,0,0,0,4,1', 'men: second sides out of the 2025 COSAFA Cup, the 2026 Mukuru Four Nations and the 2025 Pelican Cup; the other sides keep theirs and the senior friendly stays ' + r2); }

  /* The X version carries no link; the links go in a reply (27 Dec 2026) */
  { const q = fs.readFileSync(path.join(HERE, 'social-queue.mjs'), 'utf8'), tp = fs.readFileSync(path.join(HERE, '..', 'today', 'index.html'), 'utf8');
    const m = tp.match(/function xSplit\(t\)\{[\s\S]*?\n[^\n]*\}; \}/);
    const xSplit = m ? new Function(m[0] + '; return xSplit;')() : null;
    const r = xSplit && xSplit('⚔️ A v B\n\nEvery result: https://formlinedata.com/h2h/a-b/\n\nhttps://formlinedata.com/');
    ok(r && r.post === '⚔️ A v B\n\nEvery result: 👇' && r.links.join() === 'https://formlinedata.com/h2h/a-b/,https://formlinedata.com/'
      && /Then reply to your own post with/.test(q) && /const xPost = /.test(q) && /xlBtn/.test(tp),
      'the X version carries no link (a link-only line goes, an inline link becomes a pointer); the links are given for a reply, in the review issue and on the Today page'); }
  /* Unofficial sides' flags, first those already in flags/ (27 Dec 2026) */
  { const {loadModel} = await import('./lib/model.mjs');
    const mu = loadModel(path.join(HERE, '..', 'index.html')); mu.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8')));
    const ru = mu.run(`(() => ['Greenland','Monaco','Vatican City','Isle of Man','Jersey','Western Sahara','Palau','Zanzibar Island'].map(t => (flagOf(t, Infinity) || {}).file).join())()`);
    const files = ru.split(',');
    ok(ru === 'gl,mc,va,im,je,eh,pw,zanzibar' && files.every(f => fs.existsSync(path.join(HERE, '..', 'flags', 'h48', f + '.webp'))),
      'unofficial sides show their flags where the file is already there ' + ru); }
  /* Unofficial sides' flags from Wikimedia Commons (27 Dec 2026) */
  { const {loadModel} = await import('./lib/model.mjs');
    const mu = loadModel(path.join(HERE, '..', 'index.html')); mu.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8')));
    const ru = mu.run(`(() => ['Northern Cyprus','Iraqi Kurdistan','Catalonia','Kernow','Silesia','Western Australia','Chechnya','Chagos Islands','Barawa'].map(t => (flagOf(t, Infinity) || {}).file || '-').join())()`);
    const files = ru.split(',').filter(f => f !== '-');
    const cred = fs.readFileSync(path.join(HERE, '..', 'flags', 'credits.txt'), 'utf8');
    ok(ru === 'northern-cyprus,kurdistan,catalonia,cornwall,upper-silesia,western-australia,ichkeria,-,-' &&
      files.every(f => ['h16','h32','h48','h240'].every(h => fs.existsSync(path.join(HERE, '..', 'flags', h, f + '.webp')))) &&
      /Northern Cyprus: "Flag of the Turkish Republic of Northern Cyprus.svg"/.test(cred),
      'unofficial sides show the Commons flags, credited, and none where no flag clearly belongs ' + ru); }
  /* Unofficial sides' crests: the right Wikipedia article, and none where the article leads with a photo (27 Dec 2026) */
  { const {loadModel} = await import('./lib/model.mjs');
    const mu = loadModel(path.join(HERE, '..', 'index.html')); mu.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8')));
    const ru = mu.run(`(() => ['Frøya','Quebec','Northern Cyprus','Brittany','Găgăuzia','Kurdistan'].map(t => badgeTitle(t, 'men') || '-').join('|'))()`);
    ok(ru === 'Frøya official football team|Quebec official soccer team|Northern Cyprus national football team|-|-|-',
      'unofficial sides\u2019 crests come from the right Wikipedia article, and none where it leads with a photo ' + ru); }
  /* Unofficial sides: the bodies they belong to, where a confederation's logo would be (27 Dec 2026) */
  { const {loadModel} = await import('./lib/model.mjs');
    const mu = loadModel(path.join(HERE, '..', 'index.html')); mu.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8')));
    const now = Date.UTC(2026, 11, 27), y2010 = Date.UTC(2010, 5, 1);
    const ru = mu.run(`(() => [['Northern Cyprus', ${now}], ['Gozo', ${now}], ['Monaco', ${now}], ['Jersey', ${now}], ['Padania', ${y2010}], ['Catalonia', ${now}]]
      .map(([t, ts]) => bodiesOf(t, ts, true).map(o => o.b.key + (o.former ? '*' : '')).join('+') || '-').join(','))()`);
    const eras = fs.readFileSync(path.join(HERE, '..', 'badges', 'eras.csv'), 'utf8');
    const files = ['conf-conifa-conf-2013', 'conf-wufa-conf-undated', 'conf-iiga-conf-undated', 'conf-nf-board-conf-2003'];
    ok(ru === 'conifa,conifa+iiga,conifa*,iiga,nf-board,-' && files.every(f => eras.includes(f + '.webp') && fs.existsSync(path.join(HERE, '..', 'badges', 'eras', f + '.webp'))),
      'unofficial sides show the bodies they belong to (ConIFA, WUFA, the Island Games, the N.F.-Board) with their logos ' + ru); }
  /* The nightly image cache asks for the unofficial sides' articles too (their matches are kept apart in .unoff) */
  { const {loadModel} = await import('./lib/model.mjs'); const {wantedTitles} = await import('./wiki-images.mjs');
    const mu = loadModel(path.join(HERE, '..', 'index.html'));
    for (const g of ['men', 'women']) mu.load(g, JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', g + '.json'), 'utf8')));
    const W = new Set(wantedTitles(mu));
    ok(W.has('Northern Cyprus national football team') && W.has('Fr\u00f8ya official football team') && !W.has('Brittany national football team') && W.has('England national football team'),
      'the nightly image cache asks for the unofficial sides\u2019 Wikipedia articles, and not for the ones switched off'); }
  /* Unofficial sides' bodies' logos from Wikipedia (1 Jan 2027, Seb: "as much info as we can on them"): Greenland's KAK and the rest */
  { const {loadModel} = await import('./lib/model.mjs'); const {wantedTitles} = await import('./wiki-images.mjs');
    const mu = loadModel(path.join(HERE, '..', 'index.html'));
    for (const g of ['men', 'women']) mu.load(g, JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', g + '.json'), 'utf8')));
    const ru = mu.run(`(() => ['Greenland','Åland','Åland Islands','Isle of Man','Kurdistan','Corsica','Great Britain','England','Donetsk PR'].map(t => (assocWikiTitle(t) || '-') + '/' + (badgeTitle(t, 'men') || '-')).join('|'))()`);
    const W = new Set(wantedTitles(mu));
    ok(ru.startsWith('Football Association of Greenland/-|\u00c5lands Fotbollf\u00f6rbund/') && ru.includes('|Isle of Man Football Association/')
      && ru.includes('|Kurdistan Football Association/-|-/Corsica national football team|-/Great Britain Olympic football team|-/England national football team|-/Donetsk People\'s Republic national football team')
      && W.has('Football Association of Greenland') && W.has('Jersey Football Association') && W.has('Prince Edward Island Soccer Association')
      && mu.run(`['Greenland','Padania','Galicia','Catalonia'].map(t => badgeTitle(t, 'men') || '-').join('|')`) === '-|-|-|Catalonia national football team',
      'unofficial sides: the body that picks each side, with its logo from Wikipedia (none for Corsica or Great Britain), also cached nightly; no flag shown as a shirt crest ' + ru); }
  /* ... and from ConIFA's member pages or another language's Wikipedia where English Wikipedia has none (1 Jan 2027) */
  { const {loadModel} = await import('./lib/model.mjs'); const {fillWikiImages} = await import('./wiki-images.mjs');
    const mu = loadModel(path.join(HERE, '..', 'index.html'));
    for (const g of ['men', 'women']) mu.load(g, JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', g + '.json'), 'utf8')));
    const ru = mu.run(`['Padania','Tamil Eelam','Guernsey','Corsica','Greenland','Froya','Sealand'].map(t => (assocWikiTitle(t) || assocImgUrl(t) || '-').replace(/^https:\\/\\/(www\\.conifa\\.org|upload\\.wikimedia\\.org\\/wikipedia\\/\\w+).*$/, '$1')).join('|')`);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'formline-ext-')), asked = [];
    const fake = async url => { asked.push(url); if (url.includes('/page/summary/')) return {ok:true, json:async () => ({})}; return {ok:true, arrayBuffer:async () => new Uint8Array([137, 80, 78, 71]).buffer}; };
    await fillWikiImages(tmp, mu, {fetchImpl:fake, pause:0, limit:5000});
    const map = JSON.parse(fs.readFileSync(path.join(tmp, 'badges', 'wiki.json'), 'utf8')), pad = 'https://www.conifa.org/en/wp-content/uploads/2021/05/members-padania-logo.png';
    ok(ru === 'www.conifa.org|www.conifa.org|upload.wikimedia.org/wikipedia/ro|upload.wikimedia.org/wikipedia/tr|Football Association of Greenland|upload.wikimedia.org/wikipedia/ro|-'
      && asked.includes(pad) && !asked.some(u => u.includes('/page/summary/https')) && /^ext-[0-9a-f]{12}\.png$/.test(map[pad].file) && fs.existsSync(path.join(tmp, 'badges', 'wiki', map[pad].file)),
      'unofficial sides: logos from ConIFA and other Wikipedias where English Wikipedia has none, saved nightly by their address ' + ru); }
  /* Plain pages for the unofficial sides (28 Dec 2026): every side with a match, its bodies and their logos */
  { const {loadModel} = await import('./lib/model.mjs');
    const mu = loadModel(path.join(HERE, '..', 'index.html'));
    mu.load('men', JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'men.json'), 'utf8'))); mu.table('men');
    const B = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'badges', 'index.json'), 'utf8'));
    const U = mu.unofficial('men', B), by = new Map(U.map(r => [r.team, r])), gz = by.get('Gozo'), cat = by.get('Catalonia');
    ok(U.length > 80 && gz && gz.bodies.map(b => b.key).join() === 'conifa,iiga' && gz.bodies.every(b => b.logo) && gz.geoName === 'UEFA'
      && cat && cat.mpAll > cat.mp && !by.has('England') && U.every(r => r.last.length && Number.isFinite(r.rating)),
      'the unofficial sides\u2019 plain pages have every side with a match, its bodies with their logos and its last results ' + U.length); }
  /* Women's Asian Cup and African championships (1 Dec 2026). */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8');
    ok(/'women\|AFC Asian Cup\|2022':\{[^}]*Pakistan:'could not enter: FIFA had suspended its association on 7 April 2021'/.test(pg)
      && /'women\|AFC Asian Cup\|2010':\{[^}]*'Northern Mariana Islands':NMI_NOT_AFC\}/.test(pg)
      && /const AW_W1 = 'withdrew from its first qualifying tie';/.test(pg)
      && /'women\|Africa Cup of Nations\|2018':\{[^}]*'Togo':'barred by the African confederation after withdrawing from the 2016 qualifying'\}/.test(pg)
      && /'women\|Africa Cup of Nations\|2025':\{[^}]*'Libya':'withdrew before its first qualifying tie, after the September 2023 floods'/.test(pg),
      'women: Asian Cup 2006-2026 and African championships 1998-2026 absences carry reasons'); }

  /* The day's "today" post also carries matches that kick off after midnight in Toronto but before the next day's post
     goes out, so a morning kick-off in Asia or Oceania is not left off every post; a fixture whose time is not announced
     is never brought forward on its stand-in time; and the caption says "today and overnight" when it applies. */
  { const cj = fs.readFileSync(path.join(HERE, 'social', 'collect.js'), 'utf8'), sj = fs.readFileSync(path.join(HERE, 'social.mjs'), 'utf8');
    ok(/torDay\(e\.kickoff\) === day \|\| \(Date\.parse\(e\.kickoff\) <= now \+ 864e5 && !tbc\.has\(/.test(cj) && /if \(x\.tbc\) tbc\.add\(g \+ '\|' \+ x\.date/.test(cj)
      && /overnight:out\.filter\(r => r\.kickoff && torDay\(r\.kickoff\) !== day\)\.length/.test(cj) && /football today\$\{d\.overnight \? ' and overnight' : ''\}/.test(sj),
      "daily post: overnight kick-offs go on the day's post, never one with an unannounced time"); }
  /* What's new is drawn as plain text, so an HTML entity typed into an item would show as typed ("1&ndash;1"). None may be there. */
  { const pg = fs.readFileSync(path.join(HERE, '..', 'index.html'), 'utf8'), a = pg.indexOf('const CHANGELOG'), b = pg.indexOf('\n];', a);
    ok(a > 0 && b > a && !/&[a-zA-Z]+;/.test(pg.slice(a, b)), "What's new: no HTML entities in the items, which are shown as plain text"); }
  /* The page for posting by hand (22 Nov 2026): on the site, kept out of search, and its caption never says "link in
     bio": every wording the post builder uses comes out with the site's address written once. */
  { const tp = path.join(HERE, '..', 'today', 'index.html'), th = fs.existsSync(tp) ? fs.readFileSync(tp, 'utf8') : '', post = fs.readFileSync(path.join(HERE, 'social.mjs'), 'utf8');
    const {isSiteFile} = await import('./site.mjs');
    const fn = (th.match(/function captionElsewhere\(c\)\{[\s\S]*?\n\}/) || [''])[0], captionElsewhere = fn ? new Function(fn + ' return captionElsewhere;')() : null;
    const lines = [...post.matchAll(/[^\n`]{0,80}\(link in bio\)[^\n`\\]{0,6}/g)].map(m => m[0].replace(/\$\{[^}]*\}/g, 'x'));
    const out = captionElsewhere ? lines.map(l => captionElsewhere(l)) : [];
    ok(th && /<meta name="robots" content="noindex, nofollow">/.test(th) && isSiteFile('today/index.html') && /social-queue\//.test(th) && !/\r/.test(th)
      && lines.length >= 10 && out.every(o => !/link in bio/.test(o) && (o.match(/formlinedata\.com/g) || []).length === 1 && !/\u{1F446}/u.test(o)),
      'today\'s post page: published, kept out of search, and every caption wording loses "link in bio" for the site\'s address (' + lines.length + ' wordings)'); }
  /* The new post format (Muse, 26 Nov 2026), behind build/store/social-limits.json's newFormat until Seb approves a week's
     preview: one call to action in turn, a question from the %, one call to action left in a caption, hashtags at most
     five, files to post by hand that the publisher never touches. */
  { const {ctaOf, questionOf, oneCta} = await import('./social.mjs');
    const lim = JSON.parse(fs.readFileSync(path.join(HERE, 'store', 'social-limits.json'), 'utf8')), src = fs.readFileSync(path.join(HERE, 'social.mjs'), 'utf8');
    const pub = fs.readFileSync(path.join(HERE, 'social-publish.mjs'), 'utf8'), col = fs.readFileSync(path.join(HERE, 'social', 'collect.js'), 'utf8');
    const q = fs.readFileSync(path.join(HERE, 'social-queue.mjs'), 'utf8'), tp = fs.readFileSync(path.join(HERE, '..', 'today', 'index.html'), 'utf8');
    const three = ['2026-11-28', '2026-11-29', '2026-11-30'].map(d => ctaOf(d, 'match', 'a Brazil fan'));
    /* Discord (31 Dec 2026): the daily post also goes to #daily-post through a webhook, when the secret is there; the address
       must be a Discord webhook and is masked; nobody is pinged; a Discord failure never fails the run or holds the issue open. */
    { const hook = eval(pub.match(/export const discordHook = (u => [^\n]+);/)[1]), blk = pub.slice(pub.indexOf('/* ---------- Discord'), pub.indexOf('/* ---------- Instagram'));
      ok(hook('https://discord.com/api/webhooks/123/abc-DEF_9') && !hook('https://discord.com.evil.net/api/webhooks/1/a') && !hook('https://example.com/api/webhooks/1/a') && !hook('')
        && /::add-mask::\$\{DISCORD_WEBHOOK_URL\}/.test(pub) && /allowed_mentions:\{parse:\[\]\}/.test(pub) && /slice\(0, 4\)/.test(blk + pub.slice(pub.indexOf('export function discordPayload')))
        && blk.length > 100 && !/failed = true/.test(blk) && /done\.add\('discord'\)/.test(blk) && !/done\.has\('discord'\)\)?;?\s*await gh/.test(pub.slice(pub.indexOf('const allDone'))),
        'social posts: the daily post also goes to Discord\'s #daily-post by webhook (a real Discord address only, masked, no pings, up to four slides) without ever failing the run'); }
    ok(typeof lim.newFormat === 'boolean' && lim.oneADay === true && lim.stories === false && new Set(three).size === 3 && three.includes('Send this to a Brazil fan')
      && three.includes('Save this for kick-off') && three.includes("Follow @formline.data for tomorrow's previews") && ctaOf('2026-11-30', 'rankings', null) !== 'Save this for kick-off',
      'social posts, new format: a switch to turn it on, still one post a day and no Stories, and one call to action in turn');
    ok(questionOf('Australia', 'Colombia', [51, 22, 27]) === '51% Australia, 27% Colombia — is it really this close? Drop your score 👇'
      && /can Malawi pull off the upset\?/.test(questionOf('China PR', 'Malawi', [72, 18, 10])) && /a draw/.test(questionOf('A', 'B', [30, 40, 30])),
      'social posts, new format: the question under a preview is built from Formline\'s chances');
    const cap = 'Line one\n\nWhere\'s your team? 👀 Swipe for more, or find every team on Formline (link in bio).\n\nWho wins? 👇 Make your picks on Formline (link in bio).\n\n#A #B';
    const one = oneCta(cap, 'Save this post');
    ok(one === 'Line one\n\nWho wins? 👇\n\nSave this post\n\n#A #B' && oneCta('x'.repeat(3000), 'Go').length <= 2200,
      'social posts, new format: a caption keeps one call to action and stays under 2,200 characters');
    ok(/NEW \? \[comp && COMP_TAG\[comp\] \? '#' \+ COMP_TAG\[comp\] : '', g === 'women' \? '#WoSo' : '#InternationalFootball'\]/.test(src) && /slice\(0, 5 - rest\.length\)/.test(src)
      && /expected goals <b>/.test(src) && /Rating \$\{T\.rating\}/.test(src) && /run\('match', \{from:1, to:24/.test(src) && /xg:pr\.sl\.xg/.test(col) && /S\.result = async/.test(col)
      && /\(again \? 4 : 1\)/.test(col), 'social posts, new format: hashtags teams, competition and #WoSo or #InternationalFootball, five at most; ratings and expected goals on the cover; the day\'s biggest match as the main post');
    const {tieQuestion} = await import('./social.mjs'), locs = JSON.parse(fs.readFileSync(path.join(HERE, 'store', 'social-locations.json'), 'utf8'));
    ok(tieQuestion({home:'Japan', away:'Brazil', day:'Saturday 5 December', pr:{p:[43, 23, 34]}}) === '43% Japan, 34% Brazil on Saturday — who takes this one? 👇'
      && (!lim.newFormatFrom || /^\d{4}-\d{2}-\d{2}$/.test(lim.newFormatFrom)) && /DATE < LIMITS\.newFormatFrom/.test(src)
      && /goals: \$\{esc\(A\)\} \$\{h\.gf\}, \$\{esc\(B\)\} \$\{h\.ga\}/.test(src) && /First meeting on record/.test(src) && /first:rec\.meets\[0\]/.test(col)
      && Object.entries(locs).filter(([k]) => k[0] !== '_').every(([k, v]) => k.split('|').length === 4 && v.location && v.sources),
      'social posts, new format: a start date, the head-to-head in the site\'s words, the tie-in question from the %, and sourced locations');
    ok(!/meta\.hand|hand-(story|reel|result)/.test(pub) && /meta\.extraIds/.test(q) && /By hand: the Story/.test(tp) && /By hand: the reel/.test(tp) && /By hand: the result post/.test(tp) && /add the location/.test(tp)
      && /-preset', 'veryfast'/.test(src) && /'hand-story\.jpg'/.test(src),
      'social posts, new format: the Story, reel and result post are files on the today page; the bot never posts them');
    ok(/'--prefix', pre/.test(src) && /RUNNER_TEMP/.test(src) && !/execFileSync\('npm',[^)]*cwd:ROOT/.test(src),
      'social posts: ffmpeg for the reel is installed outside the checkout, so npm cannot remove the Playwright the post is drawn with (28 Nov 2026)'); }
  /* The opening (Seb, 30 Dec 2026, claude/x-lessons-2026-12-30.md): the surprising fact first, plain words, the X post
     under 280 with the link on its own last line, and the other openings for the review issue. */
  { const {openingsFor, xLength} = await import('./lib/openings.mjs');
    const R = {g:'men', a:{team:'Norway'}, b:{team:'Sweden'}, n:111, w:27, d:25, l:59, first:{home:'Sweden', hs:11, as:3, away:'Norway', year:1908},
      bigA:{home:'Sweden', hs:1, as:5, away:'Norway', year:1919}, bigB:{home:'Sweden', hs:10, as:0, away:'Norway', year:1945}, last:{home:'Norway', hs:3, as:1, away:'Sweden', year:2026}};
    const O = openingsFor('rivalry', R, {url:'https://formlinedata.com/h2h/men/norway-vs-sweden.html'});
    const M = openingsFor('match', {g:'men', day:'Saturday 27 March', home:{team:'Spain', rank:2, form:[{r:'W'}, {r:'W'}, {r:'W'}, {r:'W'}, {r:'W'}]}, away:{team:'Malta', rank:120, form:[]},
      pr:{p:[88, 9, 3], likely:'3–0'}, h2h:{n:6, w:6, d:0, l:0}}, {url:'https://formlinedata.com/x.html'});
    const src = fs.readFileSync(path.join(HERE, 'social.mjs'), 'utf8'), q = fs.readFileSync(path.join(HERE, 'social-queue.mjs'), 'utf8');
    ok(O.list[0] === 'Sweden have beaten Norway 59 times. Norway have won 27.\nBut Norway won the last one: 3–1, in 2026.' && O.list.length >= 3 && O.list.length <= 5
      && xLength(O.x) <= 280 && /\nhttps:\/\/formlinedata\.com\/h2h\/men\/norway-vs-sweden\.html$/.test(O.x) && !/Rating|rated \d/.test(O.list.join(' ')),
      'social posts: a rivalry opens with its most surprising fact, in plain words, with the link on its own last line');
    ok(/^Spain have won their last five\./.test(M.list[0]) && M.list.some(t => /^Malta have lost all 6 meetings with Spain\./.test(t)) && M.list.some(t => /^Spain are 88% to beat Malta on Saturday\./.test(t))
      && xLength(M.x) <= 280 && xLength('🇪🇸 a https://x.com/y') === 2 + 3 + 23,
      'social posts: a preview opens with a streak, a never-beaten record or the chance, and X counts flags as two and a link as 23');
    { const limL = JSON.parse(fs.readFileSync(path.join(HERE, 'store', 'social-limits.json'), 'utf8'));
      const S = await import('./social.mjs').catch(() => null);
      ok(/^\d{4}-\d{2}-\d{2}$/.test(limL.lightFrom) && /DATE >= LIMITS\.lightFrom/.test(src) && /\(LIGHT \? lightLook : x => x\)/.test(src), 'social posts: the light look starts on a set day (1 Jan 2027), with a switch for rehearsals');
      if (S && S.lightLook){ const h = S.lightLook('<style>body{background:#0e2117;color:#f1f4ec}.k{color:#F6B638}</style></head><img style="box-shadow:0 0 0 1.5px rgba(255,255,255,.16)">');
        ok(h.includes('#112619') && h.includes('#a86a00') && h.includes('rgba(0,0,0,.14)') && h.includes('body{background:#eef3ec}') && !/#f1f4ec|#f6b638/i.test(h), 'social posts: the light look swaps every dark colour for its light partner'); } }
    { const col = fs.readFileSync(path.join(HERE, 'social', 'collect.js'), 'utf8'), soc = fs.readFileSync(path.join(HERE, 'social.mjs'), 'utf8'), q = fs.readFileSync(path.join(HERE, 'social-queue.mjs'), 'utf8');
      const S = await import('./social.mjs').catch(() => null);
      const txt = S && S.quotesText ? S.quotesText({coming:[{text:'🇪🇸 Spain are 51% to beat England on Saturday.'}], results:[], teams:[{text:'🇧🇷 Brazil are 9th in the world, down from 4th a year ago.'}]}) : '';
      ok(/S\.quotes = async/.test(col) && /run\('quotes'\)/.test(soc) && /quotes\.txt/.test(soc) && /Quote kit/.test(q) && txt === 'Coming up\n🇪🇸 Spain are 51% to beat England on Saturday.\n\nBig teams\n🇧🇷 Brazil are 9th in the world, down from 4th a year ago.' && !/https?:/.test(col.slice(col.indexOf('S.quotes'), col.indexOf('window.FL_SOCIAL'))),
        'social posts: a daily quote kit (coming matches, results against the call, big teams), no links, in the review issue'); }
    { const OP = await import('./lib/openings.mjs');
      const rd = OP.openingsFor('roundup', {dayTxt:'Saturday 14 November', n:25, hits:15, tally:{won:15, dec:23}, list:[{home:'Portugal', away:'Denmark', hs:1, as:4, hf:{emo:'🇵🇹'}, af:{emo:'🇩🇰'}}],
        ups:[{home:'Portugal', away:'Denmark', hs:1, as:4, o:2, p:[70, 16, 14]}], big:null, cmp:null}, {url:'https://formlinedata.com'});
      const wr = OP.openingsFor('windowRecord', {mode:'final', n:174, hits:114, tally:{won:114, dec:140}, cmp:null, strong:{n:5, hits:5}, ups:[]}, {});
      const rc = OP.openingsFor('record', {g:'women', since:2019, hit:[82.31, 0, 0], years:8, ahead:[0, 8, 8], live:null}, {});
      ok(rd && rd.list[0] === "Denmark had a 14% chance against Portugal on Saturday. They won 4–1.\nWe picked the winner in 15 of the day's 23 matches that had one." && OP.xLength(rd.x) <= 280
        && wr && wr.list[0].startsWith('We picked the winner in 114 of 140 matches this window.') && rc && /82\.3% of women's internationals/.test(rc.list[0]) && /every one of those 8 years/.test(rc.list[0])
        && OP.openingsFor('today', {n:9, list:[{home:'Spain', away:'England', p:[51, 28, 21]}]}, {}).list[0].startsWith('Spain are 51% to beat England today.'),
        'social posts: openings for the roundup, today, forecast record and window record posts (the winners-picked count the slides use)'); }
    { const OP = await import('./lib/openings.mjs'), pen = {g:'men', home:'Spain', away:'Russia', hs:1, as:1, comp:'Friendly', hf:null, af:null, p:[66, 22, 12], call:0, o:1, w:2, pen:true, up:23, hit:false, v:'wrong', top:1};
      const rows = [pen, ...[0, 1, 2, 3, 4].map(i => ({g:'men', home:'Home ' + i, away:'Away ' + i, hs:2, as:0, comp:'Friendly', hf:null, af:null, p:[60, 25, 15], call:0, o:0, w:0, pen:false, up:60, hit:true, v:'right', top:i + 2}))];
      const R = SB.roundup({type:'roundup', g:'men', day:'2026-11-12', dayTxt:'Thursday 12 November', n:6, hits:5, tally:{n:6, dec:5, won:5, draws:1, close:0}, list:rows, ups:[pen], big:null, win:{n:6, hits:5, n:6, dec:5, won:5, draws:1, close:0}});
      const O = OP.openingsFor('roundup', {dayTxt:'Thursday 12 November', n:6, hits:5, tally:{won:5, dec:5}, list:rows, ups:[pen], big:null, cmp:null}, {});
      const Ot = OP.openingsFor('past', {tournament:'FIFA World Cup', label:'2018', champ:{name:'France'}, record:null, final:{home:'France', away:'Croatia', hs:4, as:2},
        upset:{wp:18, pen:true, home:'Russia', away:'Spain', hs:1, as:1, winner:'Russia'}}, {});
      ok(R.slides.some(x => /Russia<\/span>|Russia got past Spain on penalties/.test(x) && /chance of going through/.test(x)) && /Russia went through on penalties with a 23% chance/.test(R.caption)
        && O && O.list[0].startsWith('Russia had a 23% chance of getting past Spain on Thursday. They went through on penalties.')
        && Ot && Ot.list.some(t => t.startsWith('Russia had an 18% chance of getting past Spain at the FIFA World Cup 2018.') && /went through on penalties/.test(t)),
        'social posts: a side through on penalties counts as an upset on its chance of going through, in the roundup, its opening and the tournament post'); }
    { const so = fs.readFileSync(path.join(HERE, 'social.mjs'), 'utf8');
      ok(!/\$\{BASE\}[^`'"]*#\//.test(so) && !/'#\/(record|simulate|matchday|fixtures|competitions)/.test(so) && /'simulate\?t=' \+ d\.id\.split\('\|'\)\[1\]/.test(so) && /all1 \? d\.secondKo : d\.firstKo/.test(so),
        'social posts: links use the site\'s own addresses (formlinedata.com/simulate?t=…, /record), and the who-wins-it slide shows the next round once every side is through the first'); }
    { const co = fs.readFileSync(path.join(HERE, 'social', 'collect.js'), 'utf8');
      ok(/const nearItsMatches = \(T, now\) =>/.test(co) && /now < s - 14 \* D \|\| now > e/.test(co) && /&& nearItsMatches\(T, now\)\)/.test(co),
        'social posts: a tournament\'s who-wins-it post only near its matches (two weeks before a short one to its end; a long one in the weeks with its matches)'); }
    const lim2 = JSON.parse(fs.readFileSync(path.join(HERE, 'store', 'social-limits.json'), 'utf8'));
    ok(/^\d{4}-\d{2}-\d{2}$/.test(lim2.openingsFrom) && /DATE >= LIMITS\.openingsFrom/.test(src) && /!OPENINGS \? null : openingsFor/.test(src), 'social posts: the openings start on a set day (4 Jan 2027), with a switch for rehearsals');
    ok(/openingsFor\(data\.type, data/.test(src) && /post\.caption = O\.list\[0\] \+/.test(src) && /'openings\.txt'/.test(src) && /Other openings to swap in/.test(q),
      'social posts: the first opening leads X and the Instagram caption; the others are in openings.txt and the review issue'); }
  ok(koText('2026-11-12T19:45:00+00:00', '2026-11-12') === '2:45 PM ET · 7:45 PM UK', 'social posts: a kick-off is given in Toronto and UK time');
  ok(koText('2026-11-13T00:30:00+00:00', '2026-11-12') === '7:30 PM ET · 12:30 AM UK (Fri)', 'social posts: a zone where the match is on another day says which day');
  ok(koText('2026-06-11T19:00:00+00:00', '2026-06-11') === '3:00 PM ET · 8:00 PM UK' && koText('', '2026-06-11') === '', 'social posts: summer time in both zones, and no text without a kick-off');
}
console.log('\n' + passed + ' checks passed');
