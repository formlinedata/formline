// The daily social post: picks today's kind of post, gathers its facts from the site itself (build/social/collect.js runs
// inside the real page, so every number matches what the site shows), and draws it as
//   1.jpg, 2.jpg …  Instagram carousel slides, 1080×1350 (4:5), JPEG as Instagram's API requires
//   x.png           one wide 1200×675 image for X (Seb posts it by hand)
//   caption.txt     the Instagram caption;  x.txt  the X post (under 280 characters, with a link)
//   openings.txt    the post's openings, best first (the first leads x.txt and the caption; build/lib/openings.mjs)
//   post.json       everything above plus the type and the id used to avoid repeats
//   cta.jpg         a closing slide for Instagram only (follow, save, share, the site)
// into $SOCIAL_OUT/<date>/; on international-window days also <date>-b/ (SOCIAL_SLOT=b, the 6 pm post) and <date>-c/
// (SOCIAL_SLOT=c, the 8 am results roundup of the day before).
// Needs Playwright (installed by the workflow).
//
//   SOCIAL_DATE=2026-11-08 SOCIAL_TYPE=rivalry SOCIAL_USED=used.json node build/social.mjs
//
// The week: Mon rankings · Tue team spotlight · Wed on this day · Thu tournament chances · Fri rivalry ·
// Sat match preview · Sun a tournament from the past. On other days a big match in the next two days (two top-25 men's
// sides, or two top-12 women's sides) takes the slot, but not if one of the last two posts was already a match.
// In an international window, a day with five or more forecast matches opens with "today's matches" instead.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {siteBase} from './site-url.mjs';
import {slugify} from './pages.mjs';
import {isResting} from './lib/resting.mjs';
import {openingsFor} from './lib/openings.mjs';

const ROOT = process.env.FORMLINE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.SOCIAL_OUT || path.join(ROOT, '_social');
const BASE = siteBase(ROOT, process.env.GITHUB_REPOSITORY) || 'https://formlinedata.com/';
const torontoDate = () => new Date().toLocaleDateString('en-CA', {timeZone:'America/Toronto'});
/* build/store/social-limits.json: oneADay and stories (Seb, 18 Nov 2026), and newFormat, the post format Muse proposed and
   Seb agreed on 26 Nov 2026: one call to action per post in turn, a question built from the %, both rating points and the
   expected goals on the preview's cover, a single match preview as the main post on match days, at most five hashtags
   (teams, competition, #WoSo or #InternationalFootball), and files for Seb to post by hand (a Story with its poll and link
   text, two or three reels a week, a result follow-up). Nothing of it reaches Instagram until Seb approves a week's
   preview and newFormat is set to true. SOCIAL_NEW=1 turns it on for a rehearsal, SOCIAL_NEW=0 off. The bot still posts
   one feed post a day and nothing else. */
const DATE = process.env.SOCIAL_DATE || torontoDate();
let LIMITS = {}; try { LIMITS = JSON.parse(fs.readFileSync(path.join(ROOT, 'build', 'store', 'social-limits.json'), 'utf8')); } catch(e){}
/* newFormatFrom: the first day (Toronto) of the new format, so a push the evening before changes nothing until then. */
export const NEW = process.env.SOCIAL_NEW === '1' || (process.env.SOCIAL_NEW !== '0' && LIMITS.newFormat === true && !(LIMITS.newFormatFrom && DATE < LIMITS.newFormatFrom));
/* openingsFrom: the first day (Toronto) the posts open with their most surprising fact (build/lib/openings.mjs; Seb, 30 Dec
   2026: from the week of 4 January 2027). SOCIAL_OPENINGS=1 turns it on for a rehearsal, SOCIAL_OPENINGS=0 off. */
export const OPENINGS = process.env.SOCIAL_OPENINGS === '1' || (process.env.SOCIAL_OPENINGS !== '0' && !!LIMITS.openingsFrom && DATE >= LIMITS.openingsFrom);
const WEEK = ['pastTournament', 'rankings', 'spotlight', 'onThisDay', 'tournament', 'rivalry', 'match'];   // Sun … Sat
const FALLBACK = ['match', 'spotlight', 'rivalry', 'pastTournament', 'rankings'];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
/* "a 12% chance" but "an 8% chance": eight, eleven, eighteen and the eighties take "an". */
export const aPct = n => (/^(8|11|18|8\d)$/.test(String(n)) ? 'an ' : 'a ') + n + '%';
const GAME = {men:"Men's", women:"Women's"};
/* Whose matches a day's post covers: "Women's" or "Men's" when every match is from one game, '' when the day mixes both
   (Seb's women's window, Nov 2026: a slide of women's matches has to say so). */
export const gameOf = list => { const s = new Set((list || []).map(x => x.g).filter(Boolean)); return s.size === 1 ? GAME[[...s][0]] || '' : ''; };
/* A competition's name short enough for a row: no "FIFA", "qualifying" for "qualification", and no "Women's" on a post
   that already says it is about the women's game. */
export const slideComp = (c, G) => { let t = String(c || '').replace(/^FIFA /, '').replace(/ qualification$/, ' qualifying');
  if (G === GAME.women) t = t.replace(/^((?:UEFA|AFC|CAF|CONCACAF|CONMEBOL|OFC) )?Women's /, '$1'); return t; };
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const r0 = x => Math.round(x);
const pctTxt = x => x >= 99.5 && x < 100 ? '>99' : x > 0 && x < 0.5 ? '<1' : String(Math.round(x));
/* A kick-off in the two time zones the posts use, Toronto's and the UK's: "2:45 PM ET · 7:45 PM UK". refDay (YYYY-MM-DD) is
   the day the post gives for the match; a zone where it falls on another day gets its weekday: "7:30 PM ET · 12:30 AM UK (Fri)". */
export function koText(iso, refDay){
  const t = iso ? Date.parse(iso) : NaN; if (isNaN(t)) return '';
  const part = (tz, lab) => {
    const time = new Date(t).toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit', timeZone:tz}).replace(/[\u202f\u00a0]/g, ' ');
    const other = refDay && new Date(t).toLocaleDateString('en-CA', {timeZone:tz}) !== refDay;
    return `${time} ${lab}${other ? ` (${new Date(t).toLocaleDateString('en-GB', {weekday:'short', timeZone:tz})})` : ''}`; };
  return part('America/Toronto', 'ET') + ' · ' + part('Europe/London', 'UK');
}
/* The day in Toronto that a kick-off falls on: the day a post names for a coming match (build/social/collect.js, fxDayTxt),
   so the other zone is the one marked when its day differs. */
const torDay = iso => new Date(Date.parse(iso)).toLocaleDateString('en-CA', {timeZone:'America/Toronto'});
/* A post's "next match" (spotlight, rivalry, tie-in): its kick-off as a line under the chances on a slide, and its day with
   the kick-off for captions and alt text ("Saturday 14 November, 2:45 PM ET / 7:45 PM UK"). */
const nextKo = N => N && N.kickoff ? koText(N.kickoff, torDay(N.kickoff)) : '';
const koLine = N => nextKo(N) ? `<div class="body dim" style="font-size:22px;margin-top:14px">Kick-off ${nextKo(N)}</div>` : '';
const whenTxt = N => N.day + (nextKo(N) ? ', ' + nextKo(N).replace(' · ', ' / ') : '');
/* The largest type (px, between min and max) at which a row's longest line of text still fits: chars is its length, room
   the width left for text, extra what the flags cost per px of type. */
const fitFs = (chars, max, min, room, extra = 0) => Math.max(min, Math.min(max, Math.floor(room / (0.56 * Math.max(1, chars) + extra))));

/* ---------- hashtags ---------- */
const COMP_TAG = {'FIFA World Cup':'WorldCup', 'FIFA World Cup qualification':'WorldCupQualifiers', 'UEFA Nations League':'NationsLeague',
  'UEFA Euro':'EURO', 'UEFA Euro qualification':'EuroQualifiers', 'Copa América':'CopaAmerica', 'African Cup of Nations':'AFCON',
  'African Cup of Nations qualification':'AFCONQualifiers', 'AFC Asian Cup':'AsianCup', 'Gold Cup':'GoldCup',
  'CONCACAF Nations League':'ConcacafNationsLeague', 'SAFF Championship':'SAFFChampionship', "FIFA Women's World Cup":'FIFAWWC', "FIFA Women's World Cup qualification":'WWCQualifiers',
  "UEFA Women's Euro":'WEURO', "UEFA Women's Nations League":'UWNL', 'Friendly':'InternationalFriendly'};
const tag = s => '#' + String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'And').replace(/[^A-Za-z0-9]+/g, '');
/* Bluesky: 2–3 hashtags that its topic feeds pick up. The fans' own tag for a team where there is a well-known one, then
   the competition, then #WoSo for women's posts, then #football. */
const FAN_TAG = {
  men:{Canada:'CanMNT', USA:'USMNT', Mexico:'ElTri', Jamaica:'ReggaeBoyz', England:'ThreeLions', Scotland:'SCO', Wales:'TogetherStronger',
    'Republic of Ireland':'COYBIG', Australia:'Socceroos', 'New Zealand':'AllWhites', Japan:'SamuraiBlue', Brazil:'Selecao', Argentina:'Albiceleste',
    Netherlands:'Oranje', Nigeria:'SuperEagles', Ghana:'BlackStars', 'South Africa':'BafanaBafana', India:'BlueTigers', Italy:'Azzurri',
    Germany:'DieMannschaft', Spain:'LaRoja', Portugal:'Portugal', France:'EquipeDeFrance', Belgium:'RedDevils', 'Korea Republic':'KoreaRepublic', 'Ivory Coast':'LesElephants', Uruguay:'LaCeleste'},
  women:{Canada:'CanWNT', USA:'USWNT', England:'Lionesses', Australia:'Matildas', 'New Zealand':'FootballFerns', Japan:'Nadeshiko', Jamaica:'ReggaeGirlz',
    Nigeria:'SuperFalcons', 'South Africa':'BanyanaBanyana', Scotland:'SWNT', Spain:'LaRoja', Netherlands:'OranjeLeeuwinnen', Brazil:'Selecao'}};
const BSKY_COMP = {...COMP_TAG, 'FIFA World Cup qualification':'WCQ', 'Friendly':''};
export function bskyTags(g, teams, comp){
  const t = [];
  for (const x of teams) if (x && FAN_TAG[g][x]) t.push(FAN_TAG[g][x]);
  const ct = comp ? (BSKY_COMP[comp] ?? COMP_TAG[comp] ?? '') : '';
  if (ct) t.push(ct);
  t.push(g === 'women' ? 'WoSo' : 'football');
  if (g === 'women' && t.length < 3) t.push('football');
  if (t.length < 2) t.push('soccer');   // "football" alone also catches American football on Bluesky
  return [...new Set(t)].slice(0, 3);
}
/* Instagram: at most five, most specific first. Each team (its fans' own tag where there is a well-known one), the
   competition, #WoSo for women's posts, then one tag for what kind of post it is. */
const TOPIC_TAG = {match:'#MatchPreview', spotlight:'#FootballStats', onthisday:'#OnThisDay', rivalry:'#HeadToHead',
  tournament:'#FootballPredictions', past:'#FootballHistory', rankings:'#FootballRankings', roundup:'#FootballResults', today:'#FootballPredictions', record:'#FootballPredictions'};
function hashtags(g, teams, comp, topic){
  /* The new format (Muse, 26 Nov 2026): teams, the competition, then #WoSo or #InternationalFootball; still five at most. */
  const rest = (NEW ? [comp && COMP_TAG[comp] ? '#' + COMP_TAG[comp] : '', g === 'women' ? '#WoSo' : '#InternationalFootball']
    : [comp && COMP_TAG[comp] ? '#' + COMP_TAG[comp] : '', g === 'women' ? '#WoSo' : '', TOPIC_TAG[topic] || '']).filter(Boolean);
  const t = [...new Set(teams.filter(Boolean).map(x => FAN_TAG[g][x] ? '#' + FAN_TAG[g][x] : tag(x)))].slice(0, 5 - rest.length);
  return [...new Set(t.concat(rest))].join(' ');
}

/* ---------- slide drawing ---------- */
const LOGO = '<svg viewBox="0 0 32 32" width="48" height="48"><path d="M3 26.5 10.5 21 17 24.5 29 12.5V3.5L17 15 10.5 12 3 18Z" fill="rgba(246,182,56,.25)"/>' +
  '<path d="M3 22.5 10.5 16.5 17 19.8 29 8" fill="none" stroke="#f1f4ec" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29" cy="8" r="3" fill="#f6b638"/></svg>';
const CSS = `*{box-sizing:border-box;margin:0;padding:0}
html,body{width:var(--W);height:var(--H);overflow:hidden}
body{background:#0e2117;color:#f1f4ec;font-family:Archivo,system-ui,sans-serif;position:relative;font-variant-numeric:tabular-nums}
.pg{position:absolute;inset:0;padding:var(--pt,64px) var(--px,92px) 0;display:flex;flex-direction:column}
.ct{flex:1;display:flex;flex-direction:column;justify-content:center;padding-bottom:var(--fb,150px)}
.brand{display:flex;align-items:center;gap:12px;font-weight:800;font-size:32px}
.foot{position:absolute;left:var(--px,92px);right:var(--px,92px);bottom:var(--fbot,52px);border-top:1.5px solid #2a4a37;padding-top:18px;display:flex;justify-content:space-between;font-size:23px;color:#a7bba9}
.foot b{color:#f6b638;font-weight:600}
.kick{color:#f6b638;font-weight:700;font-size:24px;letter-spacing:.07em;text-transform:uppercase}
h1{font-weight:800;font-stretch:118%;letter-spacing:-.015em;line-height:1.02;font-size:76px;margin-top:14px}
h2{font-weight:800;font-stretch:112%;font-size:46px;line-height:1.1;margin-top:10px}
.hook{font-weight:800;font-stretch:118%;font-size:62px;line-height:1.04;letter-spacing:-.012em;margin:0 0 30px;max-width:900px;text-wrap:balance}
.hook em{font-style:normal;color:#f6b638}
.dim{color:#a7bba9}.body{color:#d9e2da;font-size:28px;line-height:1.45}
.fl{display:inline-block;border-radius:6px;box-shadow:0 0 0 1.5px rgba(255,255,255,.16);vertical-align:middle;object-fit:cover}
.flb{display:inline-flex;align-items:center;justify-content:center;flex:none;vertical-align:middle}
.match{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:20px;margin-top:34px}
.side{display:flex;flex-direction:column;align-items:center;gap:16px;font-weight:800;font-size:44px;font-stretch:112%;text-align:center;line-height:1.05}
.side small{display:block;font-size:22px;font-weight:600;color:#a7bba9;font-stretch:100%;margin-top:4px}
.vs{color:#a7bba9;font-size:32px;font-weight:600}
.score{font-size:120px;font-weight:800;font-stretch:112%;color:#f6b638;white-space:nowrap}
.lab{color:#a7bba9;font-weight:700;font-size:21px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:14px}
.box{background:#14301f;border:1.5px solid #2a4a37;border-radius:18px;padding:26px 30px;margin-top:30px}
.pick{display:flex;height:70px;border-radius:12px;overflow:hidden;gap:3px}
.pick div{display:flex;align-items:center;justify-content:center;font-weight:800;font-size:28px;color:#0e2117;white-space:nowrap;min-width:64px}
.pa{background:#f6b638}.pb{background:#7cc0ff}.pd{background:#3e6650;color:#f1f4ec!important}
.pk{display:flex;justify-content:space-between;font-size:22px;color:#a7bba9;margin-top:12px}
.rec{display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:14px;text-align:center}
.rec .n{font-size:96px;font-weight:800;line-height:1}.rec .t{font-size:23px;color:#d9e2da;margin-top:8px}
.a{color:#f6b638}.b{color:#7cc0ff}
.bar{display:flex;gap:4px;height:16px;margin:20px 0 12px}.bar span{border-radius:4px}
.sa{background:#f6b638}.sb{background:#7cc0ff}.sd{background:#3e6650}
.row{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:20px;padding:14px 0;border-top:1.5px solid #2a4a37;font-size:31px;font-weight:650}
.row:first-child{border-top:0}.row .n{color:#7e9584;font-size:24px;width:34px}.row .v{font-weight:800;color:#f6b638}
.meter{height:10px;background:#2a4a37;border-radius:5px;margin-top:8px;overflow:hidden}.meter span{display:block;height:100%;background:#f6b638;border-radius:5px}
.chip{display:inline-flex;align-items:center;justify-content:center;width:46px;height:46px;border-radius:10px;font-weight:800;font-size:24px;color:#0e2117}
.W{background:#5fcf8a}.D{background:#a7bba9}.L{background:#f08a7a}
.facts{font-size:28px;line-height:1.5;color:#d9e2da}.facts li{margin:0 0 14px 28px}.facts b{color:#f1f4ec}
.big{font-size:150px;font-weight:800;font-stretch:112%;color:#f6b638;line-height:1}
.note{font-size:20px;color:#89a291;margin-top:18px}
.sub{display:block;font-size:21px;font-weight:500;color:#a7bba9;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row>span{min-width:0}
.ell{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:0 44px}
.gbox{background:#14301f;border:1.5px solid #2a4a37;border-radius:16px;padding:12px 20px}
.gt{display:flex;align-items:center;gap:12px;font-size:25px;font-weight:650;padding:6px 0;border-top:1px solid #23402f;min-width:0}
.gt:first-child{border-top:0}.gt.ch{color:#f6b638;font-weight:800}
.stg{color:#a7bba9;font-size:21px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;width:120px;flex:none}
.dec{display:grid;grid-template-columns:96px 1fr 150px;align-items:center;gap:18px;padding:8px 0;font-size:25px}
.dec .bar{margin:0;height:26px}.dec .bar span{display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:800;color:#0e2117;overflow:hidden}`;
const flagImg = (f, h) => f && f.src ? `<img class="fl" src="${esc(f.src)}" style="height:${h}px;width:${r0(h * (f.ar || 1.5))}px" alt="">` : '';
/* A flag at the start of a list row: every flag sits in a slot of the same width (3:2), so the names after it line up.
   Wider flags (2:1, 5:3) are fitted to the slot's width and come out a little shorter; narrower ones are centred. */
const flagBox = (f, h) => { if (!f || !f.src) return ''; const W = r0(h * 1.5), ar = f.ar || 1.5, wide = ar > 1.5;
  return `<span class="flb" style="width:${W}px;height:${h}px"><img class="fl" src="${esc(f.src)}" style="height:${wide ? r0(W / ar) : h}px;width:${wide ? W : r0(h * ar)}px" alt=""></span>`; };
/* The light look (Seb, 30 Dec 2026: "I like light"), from lightFrom in social-limits.json (1 Jan 2027, the start of launch
   week); SOCIAL_LIGHT=1 or 0 overrides for a rehearsal. The site's own light colours: every colour of the dark look is swapped
   for its light partner, then a few fills are set apart from text (amber bars, win/draw/loss chips, the blue side). */
export const LIGHT = process.env.SOCIAL_LIGHT === '1' || (process.env.SOCIAL_LIGHT !== '0' && !!LIMITS.lightFrom && DATE >= LIMITS.lightFrom);
const LIGHT_MAP = {'#f6b638':'#a86a00', '#a7bba9':'#4c6253', '#f1f4ec':'#112619', '#f08a7a':'#bd3a31', '#5fcf8a':'#16713d',
  '#2a4a37':'#d6e0d5', '#1b3a29':'#e3ebe2', '#23402f':'#e3ebe2', '#33503f':'#d6e0d5', '#d9e2da':'#26392c', '#89a291':'#5c7163',
  '#7d9484':'#5c7163', '#7e9584':'#5c7163', '#7cc0ff':'#1f6fb8', '#6fa8dc':'#1f6fb8', '#3e6650':'#c3cfc2', '#14301f':'#ffffff',
  'rgba(255,255,255,.16)':'rgba(0,0,0,.14)', 'stroke="#0e2117"':'stroke="#eef3ec"'};
const LIGHT_FIX = `body{background:#eef3ec}.pa,.sa,.meter span{background:#e3a22a}.pb,.sb{background:#1f6fb8}.pb{color:#fff!important}
.dec .bar span.sb{color:#fff}.chip{color:#fff}.W{background:#16713d}.D{background:#6b7f71}.L{background:#bd3a31}`;
export const lightLook = html => html.replace(/stroke="#0e2117"|rgba\(255,255,255,\.16\)|#[0-9a-fA-F]{6}\b/g, m => LIGHT_MAP[m.toLowerCase()] || LIGHT_MAP[m] || m)
  .replace('</style></head>', LIGHT_FIX + '</style></head>');
const page = (W, H, inner, o = {}) => (LIGHT ? lightLook : x => x)(`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="../vendor/fonts.css"><style>:root{--W:${W}px;--H:${H}px${o.vars || ''}}${CSS}</style></head><body><div class="pg">` +
  `<div class="brand">${LOGO}Formline</div><div class="ct">${inner}</div></div>` +
  `<div class="foot"><b>${esc(BASE.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</b><span>${esc(o.right || 'Rankings updated every night')}</span></div></body></html>`);
const slide = inner => page(1080, 1350, inner);
const wide = inner => page(1200, 675, inner, {vars:';--pt:40px;--px:60px;--fb:70px;--fbot:30px'});
const pickBar = (p, A, B) => `<div class="pick"><div class="pa" style="flex:${p[0]}">${p[0]}%</div><div class="pd" style="flex:${p[1]}">${p[1]}%</div><div class="pb" style="flex:${p[2]}">${p[2]}%</div></div>
<div class="pk"><span class="a">${esc(A)} win</span><span>Draw</span><span class="b">${esc(B)} win</span></div>`;
const recBlock = (A, B, w, d, l, n) => `<div class="rec"><div><div class="n a">${w}</div><div class="t">${esc(A)} wins</div></div><div><div class="n dim">${d}</div><div class="t">draws</div></div><div><div class="n b">${l}</div><div class="t">${esc(B)} wins</div></div></div>
<div class="bar"><span class="sa" style="flex:${w || 0.01}"></span><span class="sd" style="flex:${d || 0.01}"></span><span class="sb" style="flex:${l || 0.01}"></span></div>`;
/* The new format's head-to-head slide, in the words of the site's head-to-head page (Seb, 26 Nov 2026): goals by team
   name, "since" the first year, the most recent meetings with their full dates, and the first meeting on record. */
const h2hNew = (h, A, B) => `<div class="box">${recBlock(A, B, h.w, h.d, h.l, h.n)}<div class="body dim" style="font-size:24px">${h.n} meeting${h.n === 1 ? '' : 's'}${h.first ? ` since ${h.first.year}` : ''} · goals: ${esc(A)} ${h.gf}, ${esc(B)} ${h.ga}</div></div>
<div class="lab" style="margin-top:30px">Most recent meetings</div>${h.last.map(m => `<div class="row" style="grid-template-columns:176px 1fr"><span class="dim" style="font-size:22px;white-space:nowrap">${esc(shortDay(m.date))}</span><span>${esc(m.home)} ${m.hs}–${m.as} ${esc(m.away)}${m.pen ? ' <span class="dim">(pens)</span>' : ''}<span class="sub">${esc(m.comp)}</span></span></div>`).join('')}
${h.first && h.n > h.last.length ? `<p class="body dim" style="margin-top:24px;font-size:24px">First meeting on record: ${esc(shortDay(h.first.date))}, ${esc(h.first.home)} ${h.first.hs}–${h.first.as} ${esc(h.first.away)}${h.first.city ? ` in ${esc(h.first.city)}` : ''}</p>` : ''}`;
/* The cover's opening line: a question or a fact to stop the scroll, left-aligned above everything else. */
const hook = t => t ? `<div class="hook">${t}</div>` : '';
/* The last Instagram slide: what to do next. Not sent to Bluesky. */
const ctaSlide = share => slide(`<div class="kick">Formline</div><div class="hook" style="margin-top:16px">Every national team, <em>rated every night</em></div>
<ul class="facts" style="margin-top:20px;font-size:32px">
<li><b>Follow @formline.data</b> for match previews, rankings and the stories behind the numbers</li>
${share ? `<li><b>Send this to ${esc(share)}</b></li>` : ''}<li><b>Save this post</b> to come back to it</li>
<li><b>formlinedata.com</b>: every team's rating, every fixture's chances, and the Simulator</li></ul>`);
/* The new format's one call to action, in turn by date: follow, send it to a fan, save it (Muse, 26 Nov 2026). fan is
   "a Colombia fan"; a post with no match has nothing to save for kick-off. */
export function ctaOf(date, type, fan){
  const i = ((Math.floor(Date.parse(date + 'T12:00:00Z') / 864e5) % 3) + 3) % 3;
  return ["Follow @formline.data for tomorrow's previews", `Send this to ${fan || 'a football fan'}`, type === 'match' ? 'Save this for kick-off' : 'Save this post'][i];
}
const ctaOne = t => slide(`<div class="kick">Formline</div><div class="hook" style="margin-top:16px">Every national team, <em>rated every night</em></div>
<div class="box" style="margin-top:46px;padding:40px 40px"><div style="font-weight:800;font-stretch:112%;font-size:58px;line-height:1.12">${esc(t)}</div></div>`);
/* The question under a preview, built from Formline's chances (Muse's example: "51% Australia, 27% Colombia — is it
   really this close? Drop your score"). p is [home win, draw, away win] in whole percents. */
export function questionOf(A, B, p){
  const [a, d, b] = p, fav = a >= b ? A : B, dog = fav === A ? B : A, pf = Math.max(a, b), pd = Math.min(a, b);
  const head = `${pf}% ${fav}, ${pd}% ${dog}`;
  if (d > pf) return `${head}, ${d}% a draw — does anyone break through? Drop your score 👇`;
  if (pf - pd <= 25) return `${head} — is it really this close? Drop your score 👇`;
  if (pf >= 65) return `${head} — can ${dog} pull off the upset? Drop your score 👇`;
  return `${head} — are ${fav} the right favourites? Drop your score 👇`;
}
/* The new format keeps one call to action in a caption: a paragraph that sends people to the link in bio keeps only its
   question (up to the 👇), and the turn's call to action goes just above the hashtags. Captions stay under Instagram's
   2,200 characters. */
/* A tie-in's question, from the coming match's chances (Seb, 26 Nov 2026): "43% Japan, 34% Brazil on Saturday — who takes
   this one? 👇". n is the coming match (home, away, day "Saturday 5 December", pr.p). */
export function tieQuestion(n){
  const [a, , b] = n.pr.p, fav = a >= b ? n.home : n.away, dog = fav === n.home ? n.away : n.home;
  const wd = String(n.day || '').split(' ')[0];
  return `${Math.max(a, b)}% ${fav}, ${Math.min(a, b)}% ${dog}${/day$/.test(wd) ? ' on ' + wd : ''} — who takes this one? 👇`;
}
export function oneCta(caption, cta){
  const ps = String(caption).split('\n\n'), tags = ps.length && /^#/.test(ps[ps.length - 1]) ? ps.pop() : '';
  const kept = ps.map(x => !/link in bio/.test(x) ? x : x.includes('👇') ? x.slice(0, x.indexOf('👇') + 2).trim() : '').filter(Boolean);
  let out = kept.concat(cta ? [cta] : [], tags ? [tags] : []).join('\n\n');
  while (out.length > 2200 && kept.length > 2){ kept.splice(kept.length - 1, 1); out = kept.concat(cta ? [cta] : [], tags ? [tags] : []).join('\n\n'); }
  return out.slice(0, 2200);
}
const venue = x => [x.city, x.country && x.country !== x.city ? x.country : ''].filter(Boolean).join(', ');
/* A fixture row: flags and names, a small line under them, and on the right Formline's pick with its chance. */
const pickRow = (x, fs, sub) => { const fav = x.call === 1 ? 'Draw' : (x.call === 0 ? x.home : x.away);
  return `<div class="row" style="grid-template-columns:1fr auto;padding:${r0(fs * 0.4)}px 0;font-size:${fs}px"><span style="min-width:0"><span class="ell" style="display:flex;align-items:center;gap:12px">${flagBox(x.hf, fs + 2)}${esc(x.home)} <span class="dim">v</span> ${esc(x.away)}${flagImg(x.af, fs + 2)}</span><span class="sub" style="font-size:${r0(fs * 0.66)}px">${esc(sub || '')}</span></span><span style="text-align:right"><span class="v">${x.p[x.call]}%</span><span class="sub" style="font-size:${r0(fs * 0.62)}px;text-align:right">${esc(fav)}</span></span></div>`; };
const pickPage = inner => page(1080, 1350, inner, {right:'Formline\'s pick and its chance'});
/* A team's flag as an emoji for the post text, with a space after it (nothing when there's no emoji for that flag). */
const fe = f => f && f.emo ? f.emo + ' ' : '';
const STAGE_SHORT = st => String(st || '').replace(/^Group stage$/, 'Group').replace(/^Round of (\d+)/, 'R$1').replace(/^Quarter-final/, 'QF')
  .replace(/^Semi-final/, 'SF').replace(/^Third place$/, '3rd place').replace(/, 1st leg$/, ' (1st leg)').replace(/, 2nd leg$/, ' (2nd leg)').replace(/, play-off$/, ' (play-off)');
/* Rating over time as an SVG line, with the peak and the low marked. */
function ratingChart(ch, W = 896, H = 560){
  const P = {l:80, r:24, t:30, b:56}, w = W - P.l - P.r, h = H - P.t - P.b;
  const lo = Math.min(...ch.pts.map(p => p.r)), hi = Math.max(...ch.pts.map(p => p.r));
  const step = hi - lo > 400 ? 100 : 50, y0 = Math.floor((lo - 20) / step) * step, y1 = Math.ceil((hi + 20) / step) * step;
  const X = ts => P.l + (ts - ch.from) / (ch.to - ch.from) * w, Y = r => P.t + (1 - (r - y0) / (y1 - y0)) * h;
  let g = '';
  for (let v = y0; v <= y1; v += step) g += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2a4a37" stroke-width="1.5"/><text x="${P.l - 14}" y="${Y(v) + 8}" fill="#89a291" font-size="22" text-anchor="end">${v}</text>`;
  const ya = new Date(ch.from).getUTCFullYear() + 1, yb = new Date(ch.to).getUTCFullYear();
  for (let y = ya; y <= yb; y += yb - ya > 8 ? 2 : 1){ const x = X(Date.UTC(y, 0, 1)); g += `<text x="${x}" y="${H - 16}" fill="#89a291" font-size="22" text-anchor="middle">${y}</text>`; }
  const line = ch.pts.map((p, i) => (i ? 'L' : 'M') + X(p.ts).toFixed(1) + ' ' + Y(p.r).toFixed(1)).join(' ');
  const area = line + ` L${X(ch.pts[ch.pts.length - 1].ts).toFixed(1)} ${P.t + h} L${X(ch.pts[0].ts).toFixed(1)} ${P.t + h} Z`;
  const mark = (q, col, lab, up) => { const x = X(q.ts), y = Y(q.r), tx = Math.min(Math.max(x, P.l + 70), W - P.r - 70);
    return `<circle cx="${x}" cy="${y}" r="9" fill="${col}" stroke="#0e2117" stroke-width="3"/><text x="${tx}" y="${up ? y - 22 : y + 40}" fill="${col}" font-size="24" font-weight="800" text-anchor="middle">${lab} ${q.r}</text>`; };
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;font-family:Archivo,sans-serif">${g}<path d="${area}" fill="rgba(246,182,56,.12)"/>` +
    `<path d="${line}" fill="none" stroke="#f6b638" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>` +
    mark(ch.peak, '#5fcf8a', 'Peak', true) + mark(ch.low, '#f08a7a', 'Low', false) + `</svg>`;
}
const shortDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'});
const teamUrl = (g, t) => `${BASE}teams/${g}/${slugify(t)}.html`;

/* ---------- each kind of post ---------- */
const BUILD = {
  match(d){
    const A = d.home.team, B = d.away.team, h = d.h2h, url = `${BASE}matches/${d.g}/${d.date}-${slugify(A)}-vs-${slugify(B)}.html`;
    const top = d.pr.p.indexOf(Math.max(...d.pr.p)), fav = [A + ' are favourites', 'A draw is the most likely result', B + ' are favourites'][top];
    const eA = fe(d.home.flag), eB = fe(d.away.flag);
    const pf = Math.max(d.pr.p[0], d.pr.p[2]), favT = d.pr.p[0] >= d.pr.p[2] ? A : B, dogT = favT === A ? B : A;
    const hk = top !== 1 && pf >= 55 ? `Can ${esc(dogT)} stop <em>${esc(favT)}</em>?` : `${esc(A)} v ${esc(B)}: <em>too close to call?</em>`;
    const ko = d.kickoff ? koText(d.kickoff, torDay(d.kickoff)) : '';
    /* Under each side: its rank, and in the new format its rating points as well ("Rating 2329 · 5th"). */
    const sideSub = T => NEW ? [T.rating != null ? `Rating ${T.rating}` : '', T.rank ? ord(T.rank) : ''].filter(Boolean).join(' · ') : (T.rank ? 'Ranked ' + ord(T.rank) : '');
    const s1 = slide(`${hook(hk)}<div class="kick">${esc(d.comp)} · ${esc(d.day)}</div>${ko ? `<div class="body dim" style="font-size:26px;margin-top:8px">Kick-off ${esc(ko)}</div>` : ''}
<div class="match"><div class="side">${flagImg(d.home.flag, 120)}${esc(A)}<small>${sideSub(d.home)}</small></div><div class="vs">v</div>
<div class="side">${flagImg(d.away.flag, 120)}${esc(B)}<small>${sideSub(d.away)}</small></div></div>
<div class="box"><div class="lab">Formline's chances</div>${pickBar(d.pr.p, A, B)}<div class="body" style="margin-top:18px">Predicted score <b>${esc(d.pr.likely)}</b>${NEW && d.pr.xg ? ` · expected goals <b>${d.pr.xg[0].toFixed(1)}–${d.pr.xg[1].toFixed(1)}</b>` : ''}${venue(d) ? ' · ' + esc(venue(d)) : ''}</div></div>`);
    const s2 = slide(`<div class="kick">Head to head · ${GAME[d.g]}</div><h2>${esc(A)} v ${esc(B)}</h2>
${h.n && NEW ? h2hNew(h, A, B) : h.n ? `<div class="box">${recBlock(A, B, h.w, h.d, h.l, h.n)}<div class="body dim" style="font-size:24px">${h.n} meeting${h.n === 1 ? '' : 's'} · goals ${h.gf}–${h.ga}</div></div>
<div class="lab" style="margin-top:34px">Last meetings</div>${h.last.map(m => `<div class="row" style="grid-template-columns:auto 1fr"><span class="dim" style="font-size:24px">${m.year}</span><span>${esc(m.home)} ${m.hs}–${m.as} ${esc(m.away)}<span class="sub">${esc(m.comp)}</span></span></div>`).join('')}`
  : `<p class="body" style="margin-top:30px">This will be the first meeting on record between ${esc(A)} and ${esc(B)}.</p>`}`);
    /* Form: each side's last five, next to each other. */
    const formCol = (T, cls) => `<div style="min-width:0"><div style="display:flex;align-items:center;gap:14px;font-size:34px;font-weight:800;font-stretch:112%">${flagImg(T.flag, 44)}<span class="ell">${esc(T.team)}</span></div>
<div class="body" style="font-size:23px;margin:10px 0 14px"><b class="${cls}">${T.rating}</b>${T.rank ? ` · ${ord(T.rank)}` : ''}${T.change != null ? ` · ${T.change > 0 ? '+' : T.change < 0 ? '−' : '±'}${Math.abs(T.change)} on a year ago` : ''}</div>
${(T.form || []).map(m => `<div class="gt" style="font-size:26px;gap:12px;padding:9px 0"><span class="chip ${m.r}" style="width:42px;height:42px;font-size:22px;flex:none">${m.r}</span><span class="ell" style="flex:1">v ${esc(m.opp)}<span class="sub" style="font-size:19px">${esc(m.comp)}, ${m.year}</span></span><b style="flex:none">${m.gf}–${m.ga}</b></div>`).join('')}</div>`;
    const s3 = slide(`<div class="kick">Form guide · last five results</div><h2>Who's in form?</h2>
<div class="cols" style="margin-top:34px">${formCol(d.home, 'a')}${formCol(d.away, 'b')}</div>
<p class="note">Rating and rank on Formline today; change against a year ago.</p>`);
    const x = wide(`<div class="kick" style="font-size:20px">${esc(d.comp)} · ${esc(d.day)}${ko ? ' · ' + esc(ko) : ''}</div>
<div class="match" style="margin-top:18px"><div class="side" style="font-size:34px;gap:10px">${flagImg(d.home.flag, 72)}${esc(A)}</div><div class="vs">v</div><div class="side" style="font-size:34px;gap:10px">${flagImg(d.away.flag, 72)}${esc(B)}</div></div>
<div style="margin-top:22px">${pickBar(d.pr.p, A, B)}</div>`);
    const h2hTxt = h.n ? `🤝 All-time: ${A} ${h.w} win${h.w === 1 ? '' : 's'}, ${h.d} draw${h.d === 1 ? '' : 's'}, ${B} ${h.l} win${h.l === 1 ? '' : 's'} (${h.n} meetings).` : `🆕 It will be their first meeting on record.`;
    const formTxt = T => (T.form || []).map(m => m.r).join('');
    const alts = [`${d.comp}, ${d.day}: ${A}${d.home.rank ? ` (ranked ${ord(d.home.rank)})` : ''} v ${B}${d.away.rank ? ` (ranked ${ord(d.away.rank)})` : ''}${venue(d) ? `, in ${venue(d)}` : ''}${ko ? `, kick-off ${ko.replace(' · ', ', ')}` : ''}. Formline's chances: ${A} win ${d.pr.p[0]}%, draw ${d.pr.p[1]}%, ${B} win ${d.pr.p[2]}%. Predicted score ${d.pr.likely}.`,
      h.n && NEW ? `Head to head, ${A} v ${B} (${GAME[d.g].toLowerCase()}): ${h.n} meetings${h.first ? ` since ${h.first.year}` : ''}, ${A} ${h.w} wins, ${h.d} draws, ${B} ${h.l} wins; goals: ${A} ${h.gf}, ${B} ${h.ga}. Most recent: ${h.last.map(m => `${shortDay(m.date)}, ${m.home} ${m.hs}–${m.as} ${m.away}${m.pen ? ' (pens)' : ''} (${m.comp})`).join('; ')}.${h.first ? ` First meeting: ${shortDay(h.first.date)}, ${h.first.home} ${h.first.hs}–${h.first.as} ${h.first.away}${h.first.city ? ` in ${h.first.city}` : ''}.` : ''}`
      : h.n ? `Head to head, ${A} v ${B} (${GAME[d.g].toLowerCase()}): ${h.n} meetings, ${A} ${h.w} wins, ${h.d} draws, ${B} ${h.l} wins, goals ${h.gf}–${h.ga}. Last meetings: ${h.last.map(m => `${m.year}, ${m.home} ${m.hs}–${m.as} ${m.away} (${m.comp})`).join('; ')}.`
        : `Head to head, ${A} v ${B}: this will be their first meeting on record.`,
      `Form guide, last five results. ${[d.home, d.away].map(T => `${T.team} (rating ${T.rating}${T.rank ? `, ${ord(T.rank)}` : ''}): ${(T.form || []).map(m => `${{W:'won', D:'drew', L:'lost'}[m.r]} ${m.gf}–${m.ga} v ${m.opp}`).join('; ')}`).join('. ')}.`];
    return {title:`${A} v ${B} preview`, slides:[s1, s2, s3], x, alts,
      caption:`${A} v ${B} prediction: ${d.comp}, ${d.day} ${(eA + eB).trim()}${eA || eB ? ' ' : ''}🗓️${ko ? `\n⏰ Kick-off ${ko}` : ''}\n\n📊 ${fav}. Formline's chances: ${A} ${d.pr.p[0]}%, draw ${d.pr.p[1]}%, ${B} ${d.pr.p[2]}%. Predicted score ${d.pr.likely}.\n\n${h2hTxt}\n\n🔥 Last five: ${A} ${formTxt(d.home)}, ${B} ${formTxt(d.away)}.\n\n${NEW ? `${questionOf(A, B, d.pr.p)}${d._cta ? `\n\n${d._cta}` : ''}` : 'Who are you backing? 👇 Every upcoming match has a preview on Formline (link in bio).'}\n\n${hashtags(d.g, [A, B], d.comp, 'match')}`,
      xText:`${eA}${A} v ${B} ${eB}· ${d.day}\n\n📊 ${A} ${d.pr.p[0]}% · Draw ${d.pr.p[1]}% · ${B} ${d.pr.p[2]}%\n🎯 Predicted score: ${d.pr.likely}\n${h.n ? `🤝 Head to head: ${h.w}–${h.d}–${h.l}` : '🆕 First meeting on record'}\n\n${url}`};
  },
  spotlight(d){
    const T = d.team, t = T.team, url = teamUrl(d.g, t), eT = fe(T.flag);
    const chg = d.change == null ? '' : d.change > 0 ? `Up ${d.change} points on a year ago` : d.change < 0 ? `Down ${-d.change} points on a year ago` : 'Level with a year ago';
    const s1 = slide(`${hook(`How good are <em>${esc(t)}</em> right now?`)}<div class="kick">Team spotlight · ${GAME[d.g]}</div>
<div style="margin-top:24px">${flagImg(T.flag, 140)}</div><h1>${esc(t)}</h1>
<div style="display:flex;gap:60px;margin-top:40px;align-items:flex-end"><div><div class="lab">Rating</div><div class="big">${T.rating}</div></div>
<div><div class="lab">Rank</div><div class="big" style="color:#f1f4ec">${T.rank ? ord(T.rank) : '–'}</div></div></div>
<p class="body" style="margin-top:26px">${T.rank ? `${ord(T.rank)} in the world` : 'Not ranked yet'}${T.conf ? ' · ' + esc(T.conf) : ''}${chg ? '<br>' + esc(chg) : ''}</p>`);
    const s2 = slide(`<div class="kick">${esc(t)} · form and rivals</div>
<div class="lab" style="margin-top:30px">Last five results</div>${d.last5.map(m => `<div class="row"><span class="chip ${m.r}">${m.r}</span><span>v ${esc(m.opp)}<span class="sub">${esc(m.comp)}</span></span><span>${m.gf}–${m.ga}</span></div>`).join('')}
${d.rival ? `<div class="box"><div class="lab">Most-played opponent: ${esc(d.rival.opp)}</div><div class="body">${d.rival.n} meetings: ${esc(t)} won <b>${d.rival.w}</b>, drew ${d.rival.d}, lost ${d.rival.l}</div></div>` : ''}
${d.next && d.next.pr ? `<div class="box" style="margin-top:20px"><div class="lab">Next: ${esc(d.next.home)} v ${esc(d.next.away)}, ${esc(d.next.day)}</div>${pickBar(d.next.pr.p, d.next.home, d.next.away)}${koLine(d.next)}</div>` : ''}`);
    const C = d.chart, yr = s => s.slice(0, 4);
    const s3 = C ? slide(`<div class="kick">${esc(t)} · since ${new Date(C.from).getUTCFullYear()}</div><h2>Rating over time</h2>
<div style="margin-top:30px">${ratingChart(C)}</div>
<p class="body" style="margin-top:20px;font-size:26px"><b style="color:#5fcf8a">Peak ${C.peak.r}</b> on ${esc(shortDay(C.peak.date))} · <b style="color:#f08a7a">low ${C.low.r}</b> on ${esc(shortDay(C.low.date))} · <b class="a">now ${T.rating}</b></p>`) : null;
    const x = wide(`<div style="display:flex;gap:40px;align-items:center;margin-top:10px">${flagImg(T.flag, 130)}<div><div class="kick" style="font-size:20px">Team spotlight · ${GAME[d.g]}</div><h1 style="font-size:64px">${esc(t)}</h1></div></div>
<div style="display:flex;gap:50px;margin-top:30px;align-items:flex-end"><div><div class="lab">Rating</div><div class="big" style="font-size:96px">${T.rating}</div></div><div><div class="lab">Rank</div><div class="big" style="font-size:96px;color:#f1f4ec">${T.rank ? ord(T.rank) : '–'}</div></div>
<div><div class="lab">Last five</div><div style="display:flex;gap:8px">${d.last5.map(m => `<span class="chip ${m.r}">${m.r}</span>`).join('')}</div></div></div>`);
    const form = d.last5.map(m => m.r).join('');
    const alts = [`Team spotlight: ${t} (${GAME[d.g].toLowerCase()}). Rating ${T.rating}${T.rank ? `, ranked ${ord(T.rank)} in the world` : ', not ranked yet'}${T.conf ? `, ${T.conf}` : ''}.${chg ? ' ' + chg + '.' : ''}`,
      `${t}'s last five results: ${d.last5.map(m => `${{W:'won', D:'drew', L:'lost'}[m.r]} ${m.gf}–${m.ga} v ${m.opp} (${m.comp})`).join('; ')}.${d.rival ? ` Most-played opponent: ${d.rival.opp}, ${d.rival.n} meetings, ${d.rival.w} wins, ${d.rival.d} draws, ${d.rival.l} defeats.` : ''}${d.next && d.next.pr ? ` Next: ${d.next.home} v ${d.next.away}, ${whenTxt(d.next)}; chances ${d.next.home} ${d.next.pr.p[0]}%, draw ${d.next.pr.p[1]}%, ${d.next.away} ${d.next.pr.p[2]}%.` : ''}`];
    if (C) alts.push(`Line chart of ${t}'s Formline rating since ${new Date(C.from).getUTCFullYear()}. Peak ${C.peak.r} on ${shortDay(C.peak.date)}, low ${C.low.r} on ${shortDay(C.low.date)}, now ${T.rating}.`);
    return {title:`${t} spotlight`, slides:[s1, s2, s3].filter(Boolean), x, alts,
      caption:`${t} ${d.g === 'women' ? "women's" : "men's"} national team: rating, ranking and form ${eT}🔦\n\n📊 Rated ${T.rating}${T.rank ? `, ${ord(T.rank)} in the world` : ''}${chg ? `. ${chg} ${d.change > 0 ? '📈' : d.change < 0 ? '📉' : ''}`.trimEnd() : ''}. Last five: ${form}.${C ? `\n\n⛰️ Best since ${new Date(C.from).getUTCFullYear()}: ${C.peak.r} (${yr(C.peak.date)}). Lowest: ${C.low.r} (${yr(C.low.date)}).` : ''}${d.rival ? `\n\n⚔️ Most-played opponent: ${fe(d.rival.oppFlag)}${d.rival.opp}, ${d.rival.n} meetings (${d.rival.w} wins, ${d.rival.d} draws, ${d.rival.l} defeats).` : ''}${d.next && d.next.pr ? `\n\n🗓️ Next up: ${d.next.home} v ${d.next.away}, ${whenTxt(d.next)}.` : ''}\n\nEvery team has its own page on Formline (link in bio) 👆\n\n${hashtags(d.g, [t], d.next ? d.next.comp : null, 'spotlight')}`,
      xText:`🔦 Team spotlight: ${eT}${t}\n\n📊 Rating ${T.rating}${T.rank ? ` · ${ord(T.rank)} in the world` : ''}\n🔥 Last five: ${form}${C ? `\n⛰️ Peak since ${new Date(C.from).getUTCFullYear()}: ${C.peak.r} (${yr(C.peak.date)})` : ''}${d.rival ? `\n⚔️ v ${d.rival.opp}: ${d.rival.w}–${d.rival.d}–${d.rival.l} in ${d.rival.n}` : ''}\n\n${url}`};
  },
  onthisday(d){
    const H = d.home.name, A = d.away.name, winner = d.hs > d.as ? H : d.hs < d.as ? A : d.pen, tie = d.mode === 'tiein', N = d.next;
    const wp = d.p ? (d.hs > d.as ? d.p[0] : d.hs < d.as ? d.p[2] : null) : null;
    const stage = d.stage && !/group/i.test(d.stage) ? d.stage.replace(/s$/, '').replace(/-finals?$/, '-final') : '';
    const what = `${d.comp} ${d.edition}${stage ? ', ' + stage.toLowerCase() : ''}`;
    const eH = fe(d.home.flag), eA = fe(d.away.flag), C = d.ctx || {};
    const kick1 = tie ? `Before they meet again · ${esc(N.day)}` : `On this day · ${d.yearsAgo} years ago${d.g === 'women' ? " · Women's" : ''}`;
    const loser = winner ? (winner === H ? A : H) : '';
    const hk = tie ? `Before they meet again: <em>remember ${d.year}?</em>` : wp != null && wp < 35 ? `${esc(winner)} had ${aPct(wp)} chance. <em>They won.</em>`
      : winner ? `The day ${esc(winner)} beat <em>${esc(loser)}</em>` : `${esc(H)} v ${esc(A)}: <em>honours even</em>`;
    const s1 = slide(`${hook(hk)}<div class="kick">${kick1}</div><h2 style="margin-top:16px">${tie ? `${d.year}: ` : ''}${esc(what)}</h2>
<div class="match"><div class="side">${flagImg(d.home.flag, 120)}${esc(H)}</div><div class="score">${d.hs}–${d.as}</div><div class="side">${flagImg(d.away.flag, 120)}${esc(A)}</div></div>
<p class="body" style="margin-top:30px;text-align:center">${esc(shortDay(d.date))}${venue(d) ? ' · ' + esc(venue(d)) : ''}${d.pen ? `<br>${esc(d.pen)} won on penalties` : ''}</p>`);
    const s2 = slide(`<div class="kick">${esc(H)} v ${esc(A)}, ${d.year}</div>
${d.p ? `<div class="box"><div class="lab">Chances before kick-off</div>${pickBar(d.p, H, A)}</div>
<p class="body" style="margin-top:26px">${wp != null && wp < 35 ? `<b>${esc(winner)}</b> were given just a <b>${wp}%</b> chance of winning, going by the ratings at the time.` : winner ? `<b>${esc(winner)}</b> were ${wp != null && wp >= 50 ? 'the favourites' : 'given ' + aPct(wp) + ' chance'} going in.` : 'Honours even.'}</p>` : ''}
${d.h2h.n > 1 ? `<div class="box"><div class="lab">All-time between them</div>${recBlock(d.home.modern, d.away.modern, d.h2h.w, d.h2h.d, d.h2h.l, d.h2h.n)}<div class="body dim" style="font-size:24px">${d.h2h.n} meetings</div></div>` : ''}`);
    /* How the tournament ended, and its biggest shock */
    const E = C.ended, U = C.upset;
    const s3 = E || U ? slide(`<div class="kick">${esc(d.comp)} ${esc(d.edition)}</div><h2>How it ended</h2>
${E ? `<div class="box" style="display:flex;align-items:center;gap:26px">${flagImg(E.champFlag, 90)}<div><div class="lab">Champions</div><div style="font-size:44px;font-weight:800;font-stretch:112%">${esc(E.champ)}</div>
${E.final ? `<div class="body" style="font-size:25px">Final: ${esc(E.final.home)} ${E.final.hs}–${E.final.as} ${esc(E.final.away)}${E.final.pen ? ` (${esc(E.final.pen)} on pens)` : ''}</div>` : ''}</div></div>
${(E.home && E.home !== 'won it') || (E.away && E.away !== 'won it') ? `<ul class="facts" style="margin-top:22px">${E.home && E.home !== 'won it' ? `<li><b>${esc(d.home.modern)}</b> ${esc(E.home)}</li>` : ''}${E.away && E.away !== 'won it' ? `<li><b>${esc(d.away.modern)}</b> ${esc(E.away)}</li>` : ''}</ul>` : ''}` : ''}
${U ? `<div class="box" style="margin-top:22px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:24px"><div style="min-width:0"><div class="lab">That tournament's biggest upset</div>
<div style="display:flex;align-items:center;gap:14px;font-size:30px;font-weight:800">${flagBox(U.winFlag, 34)}<span class="ell">${esc(U.home)} ${U.hs}–${U.as} ${esc(U.away)}</span></div>
<div class="body" style="font-size:23px;margin-top:4px">${esc(U.stage ? U.stage.toLowerCase() : '')}</div></div><div style="text-align:right"><div class="big" style="font-size:68px">${U.wp}%</div><div class="dim" style="font-size:19px">${esc(U.winner)}'s chance${U.pen ? ' of going through' : ''}</div></div></div>` : ''}`) : null;
    /* Then v now, and every meeting since */
    const T = C.then || {}, W = C.now || {}, S = C.since;
    const tv = (t, now) => `<span>${t && t.rank ? ord(t.rank) : t ? '–' : 'n/a'}<span class="sub" style="font-size:20px">${t ? t.rating : ''}</span></span><span>${now && now.rank ? ord(now.rank) : now ? '–' : 'n/a'}<span class="sub" style="font-size:20px">${now ? now.rating : ''}</span></span>`;
    const s4 = (T.home || T.away) ? slide(`<div class="kick">${esc(d.home.modern)} v ${esc(d.away.modern)}</div><h2>Then and now</h2>
<div class="row" style="grid-template-columns:1fr 200px 200px;margin-top:26px;font-size:21px;color:#a7bba9;font-weight:700;letter-spacing:.06em;text-transform:uppercase;border:0"><span></span><span>${d.year}</span><span>Today</span></div>
<div class="row" style="grid-template-columns:1fr 200px 200px;font-size:30px"><span style="display:flex;align-items:center;gap:14px">${flagBox(d.home.flag, 36)}${esc(d.home.modern)}</span>${tv(T.home, W.home)}</div>
<div class="row" style="grid-template-columns:1fr 200px 200px;font-size:30px"><span style="display:flex;align-items:center;gap:14px">${flagBox(d.away.flag, 36)}${esc(d.away.modern)}</span>${tv(T.away, W.away)}</div>
<p class="body dim" style="font-size:21px;margin-top:8px">World rank, with the Formline rating under it</p>
${S && S.n ? `<div class="box" style="margin-top:20px"><div class="lab">Since then: ${S.n} meeting${S.n === 1 ? '' : 's'}</div>${recBlock(d.home.modern, d.away.modern, S.w, S.d, S.l, S.n)}
${S.last.map(m => `<div class="body" style="font-size:23px">${m.year}: ${esc(m.home)} ${m.hs}–${m.as} ${esc(m.away)} <span class="dim">(${esc(m.comp)})</span></div>`).join('')}</div>`
  : `<p class="body" style="margin-top:22px">They haven't met since${tie ? ', until now' : ''}.</p>`}
${tie && N && N.pr ? `<div class="box" style="margin-top:20px"><div class="lab">Next: ${esc(N.home)} v ${esc(N.away)}, ${esc(N.day)}</div>${pickBar(N.pr.p, N.home, N.away)}${koLine(N)}</div>` : ''}`) : null;
    const x = wide(`<div class="kick" style="font-size:20px">${tie ? `Before they meet again · ${d.year}` : `On this day, ${d.year}`} · ${esc(what)}</div>
<div class="match" style="margin-top:20px"><div class="side" style="font-size:34px;gap:10px">${flagImg(d.home.flag, 80)}${esc(H)}</div><div class="score" style="font-size:96px">${d.hs}–${d.as}</div><div class="side" style="font-size:34px;gap:10px">${flagImg(d.away.flag, 80)}${esc(A)}</div></div>
${wp != null && wp < 35 ? `<p class="body" style="text-align:center;margin-top:18px">${esc(winner)} had ${aPct(wp)} chance going in</p>` : ''}`);
    const alts = [`${tie ? `Before ${N.home} v ${N.away} on ${whenTxt(N)}, a look back` : `On this day ${d.yearsAgo} years ago`}: ${what}, ${H} ${d.hs}–${d.as} ${A}, ${shortDay(d.date)}${venue(d) ? `, in ${venue(d)}` : ''}.${d.pen ? ` ${d.pen} won on penalties.` : ''}`,
      `${H} v ${A}, ${d.year}.${d.p ? ` Chances before kick-off, from the ratings at the time: ${H} ${d.p[0]}%, draw ${d.p[1]}%, ${A} ${d.p[2]}%.` : ''}${d.h2h.n > 1 ? ` All-time between them: ${d.home.modern} ${d.h2h.w} wins, ${d.h2h.d} draws, ${d.away.modern} ${d.h2h.l} wins, ${d.h2h.n} meetings.` : ''}`];
    if (s3) alts.push(`${d.comp} ${d.edition}.${E ? ` Champions: ${E.champ}${E.final ? `, final ${E.final.home} ${E.final.hs}–${E.final.as} ${E.final.away}${E.final.pen ? ` (${E.final.pen} on penalties)` : ''}` : ''}.${E.home ? ` ${d.home.modern} ${E.home}.` : ''}${E.away ? ` ${d.away.modern} ${E.away}.` : ''}` : ''}${U ? ` Biggest upset: ${U.home} ${U.hs}–${U.as} ${U.away}, ${U.winner} given ${U.wp}%.` : ''}`);
    if (s4) alts.push(`Then and now. ${d.home.modern}: ${T.home && T.home.rank ? `${ord(T.home.rank)} (${T.home.rating})` : 'not ranked'} in ${d.year}, ${W.home && W.home.rank ? `${ord(W.home.rank)} (${W.home.rating})` : 'not ranked'} today. ${d.away.modern}: ${T.away && T.away.rank ? `${ord(T.away.rank)} (${T.away.rating})` : 'not ranked'} in ${d.year}, ${W.away && W.away.rank ? `${ord(W.away.rank)} (${W.away.rating})` : 'not ranked'} today.${S && S.n ? ` Since then: ${S.n} meetings, ${d.home.modern} ${S.w} wins, ${S.d} draws, ${d.away.modern} ${S.l} wins.` : ''}`);
    const rankLine = (T.home && T.away && W.home && W.away && T.home.rank && T.away.rank && W.home.rank && W.away.rank) ? `\n\n📈 Then and now: ${d.home.modern} ${ord(T.home.rank)} → ${ord(W.home.rank)}, ${d.away.modern} ${ord(T.away.rank)} → ${ord(W.away.rank)} in Formline's world ranking.` : '';
    const endLine = E ? `\n\n🏆 ${E.champ} went on to win the ${d.comp}${E.home && E.champ !== d.home.modern ? `; ${d.home.modern} ${E.home}` : ''}${E.away && E.champ !== d.away.modern ? `; ${d.away.modern} ${E.away}` : ''}.` : '';
    const sinceLine = S && S.n ? `\n\n🤝 Since then: ${S.n} meeting${S.n === 1 ? '' : 's'}, ${d.home.modern} ${S.w} wins, ${S.d} draws, ${d.away.modern} ${S.l} wins.` : '';
    const nextLine = tie && N ? `\n\n🗓️ They meet again ${whenTxt(N)}${N.comp ? ` (${N.comp})` : ''}${N.pr ? `: ${N.home} ${N.pr.p[0]}%, draw ${N.pr.p[1]}%, ${N.away} ${N.pr.p[2]}%` : ''}.` : '';
    const core = tie ? `${N.home} v ${N.away}: remember ${d.year}? ${H} ${d.hs}–${d.as} ${A}` : `On this day in ${d.year}: ${H} ${d.hs}–${d.as} ${A}`;
    const emo = tie ? `${(fe(N.homeFlag) + fe(N.awayFlag)).trim()}${fe(N.homeFlag) || fe(N.awayFlag) ? ' ' : ''}⏪` : `${(eH + eA).trim()}${eH || eA ? ' ' : ''}🗓️`;
    const head = `${core} ${emo}`;
    return {title:tie ? `Before ${N.home} v ${N.away}: ${d.year}` : `On this day: ${H} ${d.hs}–${d.as} ${A}`, slides:[s1, s2, s3, s4].filter(Boolean), x, alts,
      caption:`${core}${d.pen ? ` (${d.pen} won on penalties)` : ''}, ${what}${d.city ? `, in ${d.city}` : ''}. ${emo}${wp != null && wp < 35 ? `\n\n😱 Going by the ratings at the time, ${winner} had just ${aPct(wp)} chance of winning.` : ''}${endLine}${rankLine}${sinceLine}${nextLine}\n\n${tie ? 'Who takes this one? 👇 The full preview is on Formline (link in bio).' : 'Do you remember this one? 👇 Swipe for how it ended and where both teams stand now.'}\n\n${hashtags(d.g, [d.home.modern, d.away.modern], tie && N ? N.comp : d.comp, tie ? 'match' : 'onthisday')}`,
      xText:`${head}\n${what}${wp != null && wp < 35 ? `\n\n😱 ${winner} had ${aPct(wp)} chance going in.` : ''}${tie && N && N.pr ? `\n\n🗓️ Next: ${N.day}, ${N.home} ${N.pr.p[0]}% · ${N.away} ${N.pr.p[2]}%` : ''}\n\n${tie && N ? `${BASE}matches/${d.g}/${N.date}-${slugify(N.home)}-vs-${slugify(N.away)}.html` : BASE}`};
  },
  rivalry(d){
    const A = d.a.team, B = d.b.team, url = `${BASE}h2h/${d.g}/${[slugify(A), slugify(B)].sort().join('-vs-')}.html`;
    const eA = fe(d.a.flag), eB = fe(d.b.flag);
    const lead = d.w > d.l ? `${A} lead ${d.w}–${d.l}` : d.l > d.w ? `${B} lead ${d.l}–${d.w}` : `Level at ${d.w} wins each`;
    const big = (x, who) => x ? `<li><b>${esc(who)}'s biggest win:</b> ${esc(x.home)} ${x.hs}–${x.as} ${esc(x.away)}, ${x.year}</li>` : '';
    const s1 = slide(`${hook(`${d.n} meetings. <em>Who leads?</em>`)}<div class="kick">Rivalry · ${GAME[d.g]} · ${d.n} meetings</div>
<div class="match"><div class="side">${flagImg(d.a.flag, 120)}${esc(A)}</div><div class="vs">v</div><div class="side">${flagImg(d.b.flag, 120)}${esc(B)}</div></div>
<div class="box">${recBlock(A, B, d.w, d.d, d.l, d.n)}<div class="body dim" style="font-size:24px">Goals ${d.gf}–${d.ga} · shoot-outs count as wins</div></div>`);
    const s2 = slide(`<div class="kick">${esc(A)} v ${esc(B)}</div><h2>${esc(lead)}</h2>
<ul class="facts" style="margin-top:34px"><li><b>First meeting on record:</b> ${esc(d.first.home)} ${d.first.hs}–${d.first.as} ${esc(d.first.away)}, ${d.first.year}</li>
${big(d.bigA, A)}${big(d.bigB, B)}<li><b>Most recent:</b> ${esc(d.last.home)} ${d.last.hs}–${d.last.as} ${esc(d.last.away)}, ${d.last.year}</li></ul>
${d.next && d.next.pr ? `<div class="box"><div class="lab">Next: ${esc(d.next.home)} v ${esc(d.next.away)}, ${esc(d.next.day)}</div>${pickBar(d.next.pr.p, d.next.home, d.next.away)}${koLine(d.next)}</div>` : ''}`);
    /* Decade by decade, and the meetings at the big tournaments. */
    const decs = d.decades || [], many = decs.length > 9, fin = d.finals || [];
    const ko = fin.filter(f => f.stage && !/group|league/i.test(f.stage)), show = (ko.length ? ko : fin).slice(-4).reverse();
    const decRow = D => `<div class="dec" style="${many ? 'padding:4px 0;font-size:23px' : ''}"><b>${D.dec}s</b><div class="bar">${D.w ? `<span class="sa" style="flex:${D.w}">${D.w}</span>` : ''}${D.d ? `<span class="sd" style="flex:${D.d}">${D.d}</span>` : ''}${D.l ? `<span class="sb" style="flex:${D.l}">${D.l}</span>` : ''}</div><span class="dim" style="text-align:right">${D.n} played</span></div>`;
    const s3 = decs.length >= 2 ? slide(`<div class="kick">${esc(A)} v ${esc(B)} · decade by decade</div>
<div class="pk" style="font-size:22px;margin:22px 0 10px"><span class="a">■ ${esc(A)} wins</span><span>■ draws</span><span class="b">■ ${esc(B)} wins</span></div>
${decs.map(decRow).join('')}
${fin.length ? `<div class="box" style="margin-top:${many ? 16 : 26}px;padding:${many ? '16px 24px' : '22px 28px'}"><div class="lab">${fin.length} meeting${fin.length === 1 ? '' : 's'} at major tournaments${ko.length ? `, ${ko.length} in the knockouts` : ''}</div>
${show.map(f => `<div class="body" style="font-size:${many ? 22 : 25}px">${f.year} ${esc(f.comp)}${f.stage && !/group/i.test(f.stage) ? ` (${esc(f.stage.toLowerCase())})` : ''}: <b>${esc(f.home)} ${f.hs}–${f.as} ${esc(f.away)}</b>${f.pen ? `, ${esc(f.pen)} on pens` : ''}</div>`).join('')}</div>` : ''}`) : null;
    const x = wide(`<div class="kick" style="font-size:20px">Rivalry · ${d.n} meetings</div>
<div class="match" style="margin-top:14px"><div class="side" style="font-size:34px;gap:10px">${flagImg(d.a.flag, 72)}${esc(A)}</div><div class="vs">v</div><div class="side" style="font-size:34px;gap:10px">${flagImg(d.b.flag, 72)}${esc(B)}</div></div>
<div style="margin-top:14px">${recBlock(A, B, d.w, d.d, d.l, d.n).replace(/font-size:96px/g, '')}</div>`.replace('class="rec"', 'class="rec" style="--x:1"'));
    const alts = [`Rivalry, ${A} v ${B} (${GAME[d.g].toLowerCase()}), ${d.n} meetings: ${A} ${d.w} wins, ${d.d} draws, ${B} ${d.l} wins. Goals ${d.gf}–${d.ga}. Penalty shoot-outs count as wins.`,
      `${A} v ${B}: ${lead}. First meeting on record: ${d.first.home} ${d.first.hs}–${d.first.as} ${d.first.away}, ${d.first.year}.${d.bigA ? ` ${A}'s biggest win: ${d.bigA.home} ${d.bigA.hs}–${d.bigA.as} ${d.bigA.away}, ${d.bigA.year}.` : ''}${d.bigB ? ` ${B}'s biggest win: ${d.bigB.home} ${d.bigB.hs}–${d.bigB.as} ${d.bigB.away}, ${d.bigB.year}.` : ''} Most recent: ${d.last.home} ${d.last.hs}–${d.last.as} ${d.last.away}, ${d.last.year}.${d.next && d.next.pr ? ` Next: ${d.next.home} v ${d.next.away}, ${whenTxt(d.next)}; chances ${d.next.home} ${d.next.pr.p[0]}%, draw ${d.next.pr.p[1]}%, ${d.next.away} ${d.next.pr.p[2]}%.` : ''}`];
    if (s3) alts.push(`${A} v ${B} decade by decade (${A} wins, draws, ${B} wins): ${decs.map(D => `${D.dec}s ${D.w}–${D.d}–${D.l}`).join(', ')}.${fin.length ? ` ${fin.length} meetings at major tournaments. ${show.map(f => `${f.year} ${f.comp}${f.stage && !/group/i.test(f.stage) ? ` ${f.stage.toLowerCase()}` : ''}: ${f.home} ${f.hs}–${f.as} ${f.away}${f.pen ? `, ${f.pen} on penalties` : ''}`).join('; ')}.` : ''}`);
    const bestDec = decs.length >= 3 ? decs.slice().sort((p, q) => Math.abs(q.w - q.l) - Math.abs(p.w - p.l))[0] : null;
    return {title:`${A} v ${B} rivalry`, slides:[s1, s2, s3].filter(Boolean), x, alts,
      caption:`${A} v ${B} head to head: ${d.n} meetings since ${d.first.year} ${(eA + eB).trim()}${eA || eB ? ' ' : ''}⚔️\n\n${lead}, with ${d.d} draws.\n\n📜 First meeting on record: ${d.first.home} ${d.first.hs}–${d.first.as} ${d.first.away} (${d.first.year}).${d.bigA ? ` ${A}'s biggest win: ${d.bigA.hs}–${d.bigA.as} in ${d.bigA.year}.` : ''}${d.bigB ? ` ${B}'s: ${d.bigB.hs}–${d.bigB.as} in ${d.bigB.year}.` : ''}${bestDec && bestDec.w !== bestDec.l ? `\n\n📅 Most one-sided decade: the ${bestDec.dec}s, ${bestDec.w > bestDec.l ? A : B} won ${Math.max(bestDec.w, bestDec.l)} of ${bestDec.n}.` : ''}${fin.length ? `\n\n🏆 ${fin.length} meeting${fin.length === 1 ? '' : 's'} at major tournaments.` : ''}${d.next && d.next.pr ? `\n\n🗓️ They meet again ${whenTxt(d.next)}: ${d.next.home} ${d.next.pr.p[0]}%, draw ${d.next.pr.p[1]}%, ${d.next.away} ${d.next.pr.p[2]}%.` : ''}\n\nEvery result between them is on Formline (link in bio) 👆\n\n${hashtags(d.g, [A, B], d.next ? d.next.comp : null, 'rivalry')}`,
      xText:`⚔️ ${eA}${A} v ${B}${eB ? ' ' + eB.trim() : ''}: ${d.n} meetings since ${d.first.year}\n\n${A} ${d.w} · Draws ${d.d} · ${B} ${d.l}\n${lead}\n\nEvery result: ${url}`};
  },
  tournament(d){
    const rows = d.rows;
    /* The middle column: the chance of reaching the first knockout round, or, once every side shown is already there (a
       bracket already drawn, such as the Nations League's), of reaching the round after it. */
    const all1 = rows.length && rows.every(r => r.ko >= 99.5) && d.secondKo && rows.every(r => r.ko2 !== null && r.ko2 !== undefined);
    const colName = all1 ? d.secondKo : d.firstKo, colV = r => all1 ? r.ko2 : r.ko;
    const s1 = slide(`${hook(`Who wins <em>${esc(d.short)}</em>?`)}<div class="kick">Simulator · 10,000 runs</div><h2>${esc(d.name)}</h2>
<p class="body dim" style="font-size:24px;margin-top:8px">${esc(d.where || '')}</p>
<div style="display:grid;grid-template-columns:1fr 150px 150px;gap:0 18px;margin-top:30px;font-size:21px;color:#a7bba9;font-weight:700;letter-spacing:.06em;text-transform:uppercase"><span></span><span style="text-align:right">${esc(colName)}</span><span style="text-align:right">Win</span></div>
${rows.map(r => `<div class="row" style="grid-template-columns:1fr 150px 150px">${'<span style="display:flex;align-items:center;gap:16px">' + flagBox(r.flag, 40) + esc(r.team) + '</span>'}<span style="text-align:right" class="dim">${pctTxt(colV(r))}%</span><span style="text-align:right" class="v">${pctTxt(r.win)}%</span></div>`).join('')}`);
    const x = wide(`<div class="kick" style="font-size:20px">Simulator · ${esc(d.short)}</div><h2 style="font-size:40px">Who wins it?</h2>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 40px;margin-top:16px">${rows.slice(0, 6).map(r => `<div class="row" style="font-size:26px;padding:10px 0">${flagBox(r.flag, 30)}<span>${esc(r.team)}</span><span class="v">${pctTxt(r.win)}%</span></div>`).join('')}</div>`);
    const medal = i => ['🥇', '🥈', '🥉'][i] || '▫️';
    const lines = rows.slice(0, 5).map((r, i) => `${medal(i)} ${fe(r.flag)}${r.team} ${pctTxt(r.win)}%`).join('\n');
    const alts = [`Formline Simulator, 10,000 runs of ${d.name}${d.where ? ` (${d.where})` : ''}. Chance of reaching the ${colName.toLowerCase()} and of winning: ${rows.map(r => `${r.team} ${pctTxt(colV(r))}% and ${pctTxt(r.win)}%`).join('; ')}.`];
    /* Second slide: the groups (two to eight of them, side by side unless there are only two) as they stand, with points
       once a match has been played, and every side's chance of reaching the first knockout round. */
    const G = d.groups || [], started = d.groupsPlayed > 0, koName = d.firstKo.toLowerCase();
    let s2 = null, s3 = null;
    if (G.length >= 2 && G.length <= 8 && Math.max(...G.map(g => g.rows.length)) <= 6){
      const one = G.length <= 2, gfs = one ? 36 : G.length <= 4 ? 26 : G.length <= 6 ? 24 : 22, cols = started ? '1fr 48px 104px' : '1fr 104px', gpad = G.length <= 4 ? 10 : 6;
      const box = g => `<div class="gbox" style="padding:14px 20px"><div style="display:grid;grid-template-columns:${cols};gap:12px;font-size:16px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#a7bba9;padding-bottom:6px"><span>Group ${esc(g.name)}</span>${started ? '<span style="text-align:right">Pts</span>' : ''}<span style="text-align:right">${esc(d.koCol)}</span></div>` +
        g.rows.map(r => `<div class="gt" style="display:grid;grid-template-columns:auto ${cols};font-size:${gfs}px;padding:${gpad}px 0">${flagBox(r.flag, gfs + 4)}<span class="ell">${esc(r.team)}</span>${started ? `<span style="text-align:right">${r.pts}</span>` : ''}<span style="text-align:right;color:#f6b638;font-weight:800">${pctTxt(r.ko)}%</span></div>`).join('') + '</div>';
      s2 = slide(`<div class="kick">${esc(d.short)} · Simulator</div><h2>${started ? 'The groups as they stand' : 'The groups'}</h2>
<p class="body dim" style="font-size:23px;margin-top:8px">${started ? 'Points so far, and the' : 'The'} chance of reaching the ${esc(koName)}</p>
<div style="display:grid;grid-template-columns:${one ? '1fr' : '1fr 1fr'};gap:18px 20px;margin-top:24px">${G.map(box).join('')}</div>`);
      alts.push(`${d.short}, the groups${started ? ' as they stand' : ''}, with each side's${started ? ' points and' : ''} chance of reaching the ${koName}: ${G.map(g => `Group ${g.name}: ${g.rows.map(r => `${r.team}${started ? ` ${r.pts} points,` : ''} ${pctTxt(r.ko)}%`).join('; ')}`).join('. ')}.`);
    }
    /* Third slide: the group matches still to play, soonest first, with Formline's pick. */
    const L = d.toPlay ? d.toPlay.list : [];
    if (L.length >= 3){
      const fs3 = fitFs(Math.max(...L.map(x => `${x.home} v ${x.away}`.length)), L.length <= 5 ? 38 : 32, 26, 650, 3), more = d.toPlay.n - L.length;
      const when = x => [x.day, x.kickoff ? koText(x.kickoff, torDay(x.kickoff)) : '', G.length ? 'Group ' + x.group : ''].filter(Boolean).join(' · ');
      s3 = pickPage(`<div class="kick">${esc(d.short)} · still to play</div><h2>${d.toPlay.n} group match${d.toPlay.n === 1 ? '' : 'es'} left</h2>
<div style="margin-top:16px">${L.map(x => pickRow(x, fs3, when(x))).join('')}</div>${more > 0 ? `<p class="body dim" style="font-size:22px;margin-top:10px">+ ${more} more after these</p>` : ''}`);
      alts.push(`Still to play in ${d.short}, with Formline's pick and its chance: ${L.map(x => `${x.day}, ${x.home} v ${x.away}, ${x.call === 1 ? 'draw' : (x.call === 0 ? x.home : x.away)} ${x.p[x.call]}%`).join('; ')}${more > 0 ? `; and ${more} more` : ''}.`);
    }
    const swipe = s2 && s3 ? `➡️ Swipe for the groups${started ? ' as they stand' : ''} and what's still to play.\n\n` : s2 ? `➡️ Swipe for the groups${started ? ' as they stand' : ''}.\n\n` : '';
    return {title:`${d.short}: who wins it?`, slides:[s1, s2, s3].filter(Boolean), x, alts,
      caption:`${d.name} predictions: who wins it? 🏆\n\n🎲 Formline's Simulator played it out 10,000 times. Chances of winning:\n${lines}\n\n${swipe}Play with the results yourself on Formline's Simulator (link in bio) 👆\n\n${hashtags(d.g, rows.slice(0, 2).map(r => r.team), d.name.replace(/ \d{4}.*$/, ''), 'tournament')}`,
      xText:`🏆 ${d.short}: who wins it? 🎲 10,000 simulations:\n\n${rows.slice(0, 4).map((r, i) => `${medal(i)} ${fe(r.flag)}${r.team} ${pctTxt(r.win)}%`).join('\n')}\n\n${BASE}${isResting('simulate') ? 'competitions' : 'simulate?t=' + d.id.split('|')[1]}`};
  },
  past(d){
    const f = d.final, title = `${d.tournament} ${d.label}`, C = d.champ.name, eC = d.champEmo ? d.champEmo + ' ' : '';
    const s1 = slide(`${hook(`How <em>${esc(C)}</em> won the ${esc(title)}`)}<div class="kick">From the archive · ${esc(title)}</div>
<div style="margin-top:28px">${flagImg(d.champ.flag, 150)}</div><h1>${esc(C)}</h1><p class="body" style="font-size:34px;margin-top:8px">Champions</p>
<div class="box"><div class="lab">The final${f.city ? ', ' + esc(f.city) : ''}</div><div style="font-size:40px;font-weight:800">${esc(f.home)} ${f.hs}–${f.as} ${esc(f.away)}</div>${f.pen ? `<div class="body dim">${esc(f.pen)} won on penalties</div>` : ''}</div>`);
    /* The champions' road: every match they played, round by round. */
    const road = d.road || [], tight = road.length > 7, few = road.length <= 4;
    const s2 = slide(`<div class="kick">${esc(title)}${d.host ? ' · ' + esc(d.host) : ''}</div><h2>${esc(C)}'s road to the title</h2>
<p class="body" style="margin-top:10px">Won ${d.record.w}, drew ${d.record.d}, lost ${d.record.l} · goals ${d.record.gf}–${d.record.ga}</p>
<div style="margin-top:${tight ? 18 : 28}px">${road.map(m => `<div class="row" style="grid-template-columns:120px auto 1fr auto;gap:18px;padding:${tight ? 9 : few ? 22 : 13}px 0;font-size:${tight ? 27 : few ? 38 : 30}px"><span class="stg">${esc(STAGE_SHORT(m.stage) || '–')}</span>${flagBox(m.oppFlag, tight ? 30 : few ? 44 : 36)}<span class="ell">v ${esc(m.opp)}${m.wp != null && m.wp < 35 && m.r === 'W' ? ` <span style="color:#f6b638;font-size:21px;font-weight:700">· ${m.wp}% going in</span>` : ''}</span><span style="display:flex;align-items:center;gap:12px"><b>${m.gf}–${m.ga}${m.pen ? '<span style="font-size:20px;color:#a7bba9"> pens</span>' : ''}</b><span class="chip ${m.r}" style="width:40px;height:40px;font-size:21px">${m.r}</span></span></div>`).join('')}</div>`);
    /* The biggest upsets: winners given under 35% going in. */
    const ups = d.upsets || [];
    const s3 = ups.length ? slide(`<div class="kick">${esc(title)} · shocks</div><h2>The biggest upsets</h2>
<p class="body dim" style="font-size:24px;margin-top:8px">Chances from Formline's ratings on the day</p>
${ups.map(u => `<div class="box" style="margin-top:22px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:24px"><div style="min-width:0"><div style="display:flex;align-items:center;gap:14px;font-size:32px;font-weight:800">${flagBox(u.winFlag, 38)}<span class="ell">${esc(u.winner)} ${u.pen ? 'got past' : 'beat'} ${esc(u.loser)}${u.pen ? ' on penalties' : ''}</span></div>
<div class="body" style="font-size:24px;margin-top:6px">${esc(u.home)} ${u.hs}–${u.as} ${esc(u.away)} · ${esc(u.stage ? u.stage.toLowerCase() : '')}</div></div><div style="text-align:right"><div class="big" style="font-size:72px">${u.wp}%</div><div class="dim" style="font-size:20px">${u.pen ? 'chance of going through' : 'chance going in'}</div></div></div>`).join('')}`) : null;
    /* Who took part: the groups in final order (champions in gold), else the teams by confederation. */
    let s4 = null;
    if (d.groups && d.groups.length){
      const G = d.groups, cols = G.length > 8 ? 3 : G.length > 1 ? 2 : 1, big = Math.max(...G.map(g => g.length)) > 5 || G.length > 8;
      const few = !big && d.teams <= 16, gfs = few ? 32 : big ? 21 : 25, gfl = few ? 36 : big ? 22 : 28, gpad = few ? '10px 0' : big ? '3px 0' : '6px 0';
      s4 = slide(`<div class="kick">${esc(title)} · ${d.teams} teams</div><h2>Who took part</h2><p class="body dim" style="font-size:22px;margin-top:6px">Groups in final order · champions in gold</p>
<div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:16px 20px;margin-top:22px">${G.map(g => `<div class="gbox">${g.map(t => `<div class="gt${t.champ ? ' ch' : ''}" style="font-size:${gfs}px;padding:${gpad}">${flagBox(t.flag, gfl)}<span class="ell">${esc(t.name)}</span></div>`).join('')}</div>`).join('')}</div>
${d.byes && d.byes.length ? `<div class="body" style="margin-top:18px;font-size:${gfs}px;display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span class="dim">Straight to the knockouts:</span>${d.byes.map(t => `<span class="gt${t.champ ? ' ch' : ''}" style="border:0;padding:0;font-size:${gfs}px">${flagImg(t.flag, gfl)}${esc(t.name)}</span>`).join('')}</div>` : ''}`);
    } else if (d.byConf && d.byConf.length){
      s4 = slide(`<div class="kick">${esc(title)} · ${d.teams} teams</div><h2>Who took part</h2>
${d.byConf.map(c => `<div class="lab" style="margin-top:22px">${esc(c.conf)}</div><div style="display:flex;flex-wrap:wrap;gap:8px 26px">${c.teams.map(t => `<span class="gt${t.champ ? ' ch' : ''}" style="border:0;padding:2px 0">${flagImg(t.flag, 26)}${esc(t.name)}</span>`).join('')}</div>`).join('')}`);
    }
    const x = wide(`<div style="display:flex;gap:40px;align-items:center;margin-top:16px">${flagImg(d.champ.flag, 120)}<div><div class="kick" style="font-size:20px">${esc(title)}</div><h1 style="font-size:60px">${esc(C)}</h1><div class="body">Champions</div></div></div>
<div class="body" style="margin-top:26px">Final: <b>${esc(f.home)} ${f.hs}–${f.as} ${esc(f.away)}</b>${f.pen ? ` (${esc(f.pen)} on pens)` : ''}${d.upset ? `<br>Biggest upset: ${esc(d.upset.winner)}, ${d.upset.wp}% going in${d.upset.pen ? ', through on penalties' : ''}` : ''}</div>`);
    const alts = [`From the archive, ${title}: ${C} were champions. The final${f.city ? `, in ${f.city}` : ''}: ${f.home} ${f.hs}–${f.as} ${f.away}.${f.pen ? ` ${f.pen} won on penalties.` : ''}`,
      `${C}'s road to the ${title} title${d.host ? `, in ${d.host}` : ''}: won ${d.record.w}, drew ${d.record.d}, lost ${d.record.l}, goals ${d.record.gf}–${d.record.ga}. ${road.map(m => `${m.stage || 'Match'}: v ${m.opp}, ${m.gf}–${m.ga}${m.pen ? ` (${m.r === 'W' ? 'won' : 'lost'} on penalties)` : ''}`).join('; ')}.`];
    if (s3) alts.push(`The biggest upsets of the ${title}, with the winner's chance going in: ${ups.map(u => `${u.home} ${u.hs}–${u.as} ${u.away}, ${u.winner} ${u.wp}%${u.pen ? ' to go through, on penalties' : ''} (${u.stage.toLowerCase()})`).join('; ')}.`);
    if (s4) alts.push(d.groups ? `The ${d.teams} teams at the ${title}, by group in final order: ${d.groups.map(g => g.map(t => t.name).join(', ')).join('. ')}.${d.byes && d.byes.length ? ` Straight to the knockouts: ${d.byes.map(t => t.name).join(', ')}.` : ''}`
      : `The ${d.teams} teams at the ${title}: ${d.byConf.map(c => `${c.conf}: ${c.teams.map(t => t.name).join(', ')}`).join('. ')}.`);
    const roadTxt = road.length && road.length <= 8 ? `\n\n🛣️ The road: ${road.map(m => `${STAGE_SHORT(m.stage) ? STAGE_SHORT(m.stage) + ' ' : ''}${m.gf}–${m.ga} v ${m.oppEmo ? m.oppEmo + ' ' : ''}${m.opp}${m.pen ? ' (pens)' : ''}`).join(' · ')}` : '';
    return {title:`${title}: ${C}`, slides:[s1, s2, s3, s4].filter(Boolean), x, alts,
      caption:`${title}: ${C} were champions${d.host ? `, in ${d.host}` : ''} ${eC}🏆\n\n⚽ The final: ${f.home} ${f.hs}–${f.as} ${f.away}${f.pen ? ` (${f.pen} won on penalties)` : ''}. ${C}'s record: won ${d.record.w}, drew ${d.record.d}, lost ${d.record.l}.${roadTxt}${d.upset ? `\n\n😱 Biggest upset: ${d.upset.home} ${d.upset.hs}–${d.upset.as} ${d.upset.away}. ${d.upset.winEmo ? d.upset.winEmo + ' ' : ''}${d.upset.winner} had ${aPct(d.upset.wp)} chance ${d.upset.pen ? 'of going through, and did on penalties' : 'going in'}.` : ''}\n\n🌍 ${d.teams} teams took part. Swipe for the road to the title, the shocks and every group ➡️\n\nEvery edition of every tournament is on Formline (link in bio) 👆\n\n${hashtags(d.g, [C], d.tournament, 'past')}`,
      xText:`🏆 ${title}: ${eC}${C} were champions\n\n⚽ Final: ${f.home} ${f.hs}–${f.as} ${f.away}${f.pen ? ` (${f.pen} on pens)` : ''}${d.upset ? `\n😱 Biggest upset: ${d.upset.winner}, ${d.upset.wp}% going in${d.upset.pen ? ', through on penalties' : ''}` : ''}\n\n${BASE}`};
  },
  rankings(d){
    const G = GAME[d.g];
    const rowsOf = list => list.map(r => `<div class="row" style="padding:12px 0"><span class="n">${r.rank}</span><span style="display:flex;align-items:center;gap:16px">${flagBox(r.flag, 38)}${esc(r.team)}</span><span class="v">${r.rating}</span></div>`).join('');
    const s1 = slide(`${hook(`The best ${G.toLowerCase()} teams <em>right now</em>`)}<div class="kick">${G} rankings · ${esc(d.asOf)} · the top ten</div><div style="margin-top:16px">${rowsOf(d.top)}</div>`);
    const s2 = d.next && d.next.length ? slide(`<div class="kick">${G} rankings · ${esc(d.asOf)}</div><h2>11th to 20th</h2><div style="margin-top:24px">${rowsOf(d.next)}</div>`) : null;
    const mv = (xs, up) => xs.map(r => `<div class="row"><span>${flagBox(r.flag, 38)}</span><span>${esc(r.team)}</span><span style="color:${up ? '#5fcf8a' : '#f08a7a'};font-weight:800">${up ? '+' : '−'}${Math.abs(r.d)}</span></div>`).join('');
    const s3 = slide(`<div class="kick">${G} rankings · the last 30 days</div><h2>Who's moving?</h2>
<div class="lab" style="margin-top:34px">Biggest risers (top 60)</div>${mv(d.up, true)}
${d.down.length ? `<div class="lab" style="margin-top:34px">Biggest fallers</div>${mv(d.down, false)}` : ''}`);
    const x = wide(`<div class="kick" style="font-size:20px">${G} rankings · ${esc(d.asOf)}</div><h2 style="font-size:40px">The top ten</h2>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 40px;margin-top:12px">${d.top.map(r => `<div class="row" style="font-size:24px;padding:7px 0"><span class="n" style="font-size:20px">${r.rank}</span><span style="display:flex;align-items:center;gap:12px">${flagBox(r.flag, 26)}${esc(r.team)}</span><span class="v">${r.rating}</span></div>`).join('')}</div>`);
    const alts = [`Formline ${G.toLowerCase()} rankings, ${d.asOf}, top ten with ratings: ${d.top.map(r => `${r.rank} ${r.team} ${r.rating}`).join(', ')}.`];
    if (s2) alts.push(`${G} rankings, ${d.asOf}, 11th to 20th: ${d.next.map(r => `${r.rank} ${r.team} ${r.rating}`).join(', ')}.`);
    alts.push(`${G} rankings, the last 30 days. Biggest risers in the top 60: ${d.up.map(r => `${r.team} up ${r.d}`).join(', ')}.${d.down.length ? ` Biggest fallers: ${d.down.map(r => `${r.team} down ${-r.d}`).join(', ')}.` : ''}`);
    const medal = n => ({1:'🥇', 2:'🥈', 3:'🥉'})[n] || `${n}.`;
    return {title:`${G} top ten`, slides:[s1, s2, s3].filter(Boolean), x, alts,
      caption:`${G} national football team rankings, ${d.asOf} 📊\n\n${d.top.map(r => `${medal(r.rank)} ${fe(r.flag)}${r.team} ${r.rating}`).join('\n')}\n\n${d.up.length ? `📈 Biggest riser this month: ${fe(d.up[0].flag)}${d.up[0].team} (+${d.up[0].d}).` : ''}${d.down.length ? `\n📉 Biggest faller: ${fe(d.down[0].flag)}${d.down[0].team} (−${-d.down[0].d}).` : ''}\n\nWhere's your team? 👀 Swipe for 11th to 20th, or find every team on Formline (link in bio).\n\n${hashtags(d.g, d.top.slice(0, 3).map(r => r.team), null, 'rankings')}`,
      xText:`📊 ${G} top 10, ${d.asOf}\n\n${d.top.slice(0, 10).map(r => `${medal(r.rank)} ${fe(r.flag)}${r.team}`).join('\n')}\n\n${BASE}`};
  }
};

/* A day's results with Formline's calls: cover (the tally and the biggest matches), the rest, the upsets, the window so far. */
/* Draws, said the same way everywhere: "5 draws, 2 of which it had as toss-ups". A draw is almost never the likeliest
   single result, so a day or a window is summed up by the winners picked in the matches that had one, with the draws
   apart; a draw in a match Formline had labelled a toss-up before kick-off is marked as called close (Seb, 12 Nov 2026). */
const drawsTxt = (T, who) => T.draws ? `${T.draws} draw${T.draws === 1 ? '' : 's'}${T.close ? `, ${T.close === T.draws ? (T.draws === 1 ? 'which' : T.draws === 2 ? 'both of which' : 'all of which') : T.close + ' of which'} ${who || 'Formline'} had as ${T.close === 1 ? 'a toss-up' : 'toss-ups'}` : ''}` : 'no draws';
const MARK = {right:'<span style="color:#5fcf8a;font-weight:800">&#10003;</span>', close:'<span style="color:#f6b638;font-weight:800">&asymp;</span>', wrong:'<span style="color:#f08a7a;font-weight:800">&#10007;</span>'};
const EMO = {right:'✅', close:'🟡', wrong:'❌'}, WORD = {right:'right', close:'a draw it had as a toss-up', wrong:'wrong'};
const verdictOf = x => x.v || (x.hit ? 'right' : 'wrong');
BUILD.roundup = function(d){
  const tick = x => MARK[verdictOf(x)], G1 = gameOf(d.list), RES = G1 ? `${G1} results` : 'Results';
  const T = d.tally || {n:d.n, dec:d.n, won:d.hits, draws:0, close:0}, wonOf = T.dec ? `${T.won} of ${T.dec}` : '0', W = d.win && d.win.dec !== undefined ? d.win : {n:d.win.n, dec:d.win.n, won:d.win.hits, draws:0, close:0};
  const rowR = (x, fs) => `<div class="row" style="grid-template-columns:1fr auto;padding:${fs > 30 ? r0(fs * 0.42) : fs < 28 ? 8 : 11}px 0;font-size:${fs}px"><span class="ell" style="display:flex;align-items:center;gap:12px">${flagBox(x.hf, fs + 4)}${esc(x.home)} <b>${x.hs}–${x.as}</b> ${esc(x.away)}${flagImg(x.af, fs + 4)}</span>${tick(x)}</div>`;
  const head = d.list.slice(0, 7), rest = d.list.slice(7, 21), pc = T.dec ? Math.round(100 * T.won / T.dec) : 0;
  /* The cover's rows as large as the longest result allows: up to 40px for five results, 34px for seven. */
  const lineLen = x => `${x.home} ${x.hs}–${x.as} ${x.away}`.length, hfs = fitFs(Math.max(...head.map(lineLen)), head.length <= 5 ? 40 : head.length === 6 ? 37 : 34, 29, 780, 3);
  /* A good day gets said so: seven calls in ten or better opens differently, and when Formline also picked at least as many
     winners as World Elo and the FIFA method (and more than one of them, over ten matches or more) a slide shows all three. */
  const C = d.cmp, good = pc >= 70, beat = !!C && C.n >= 10 && C.us >= C.elo && C.us >= C.fifa && (C.us > C.elo || C.us > C.fifa);
  const cmpTxt = beat ? `Picked the winner in the ${C.n} matches that had one: Formline ${C.us}, World Elo ${C.elo}, FIFA method ${C.fifa}.` : '';
  const sC = beat && good ? slide(`<div class="kick">${RES} · ${esc(d.dayTxt)}</div><h2>A good day for Formline</h2>
<div style="font-size:150px;font-weight:800;font-stretch:118%;color:#f6b638;line-height:1;margin-top:34px">${T.won}<span style="font-size:70px;color:#f1f4ec"> of ${T.dec}</span></div>
<p class="body" style="margin-top:10px;font-size:32px">winners picked, every call published before kick-off${T.draws ? `. ${drawsTxt(T, 'it')[0].toUpperCase() + drawsTxt(T, 'it').slice(1)}.` : ''}</p>
<p class="body" style="margin-top:44px;font-size:30px">Picked the winner, in the ${C.n} matches that had one:</p>
<div style="margin-top:20px">${[['Formline', C.us, '#f6b638'], ['World Elo', C.elo, '#6fa8dc'], ['FIFA method', C.fifa, '#7d9484']].map(([n, v, col], j) => `<div style="display:grid;grid-template-columns:218px 1fr 150px;align-items:center;gap:20px;padding:14px 0;font-size:34px"><span style="font-weight:${j ? 500 : 800}">${n}</span><span style="height:21px;background:#1b3a29;border-radius:99px;overflow:hidden"><i style="display:block;height:100%;width:${(100 * v / C.n).toFixed(1)}%;background:${col};border-radius:99px"></i></span><span style="text-align:right;font-weight:800">${v} <span class="dim" style="font-weight:500;font-size:26px">${Math.round(100 * v / C.n)}%</span></span></div>`).join('')}</div>
<p class="body dim" style="margin-top:30px;font-size:24px">World Elo and the FIFA method with their ratings as they stood that morning.</p>`) : null;
  const s1 = slide(`${hook(!T.dec ? `Every match <em>ended level</em>` : good ? `Formline picked <em>${wonOf}</em> winners yesterday` : `Formline picked <em>${wonOf}</em> winners`)}<div class="kick">${RES} · ${esc(d.dayTxt)}${T.draws ? ` · ${drawsTxt(T, 'it')}` : ''}</div>
<div style="margin-top:16px">${head.map(x => rowR(x, hfs)).join('')}</div>${rest.length ? `<p class="body dim" style="font-size:22px;margin-top:10px">${rest.length} more results inside →</p>` : ''}`);
  /* The result of the day: the match between the highest-ranked sides, Formline's chances for it, and what it did to both ratings. */
  const B = d.big, chg = T => `<span style="color:${T.delta > 0 ? '#5fcf8a' : T.delta < 0 ? '#f08a7a' : '#a7bba9'}">${T.delta > 0 ? '+' : T.delta < 0 ? '−' : '±'}${Math.abs(T.delta)}</span>`;
  const bigWho = B ? (B.o === 1 ? 'A draw' : `${B.o === 0 ? B.home : B.away} won`) : '', bigCall = B ? (B.hit ? `Formline's pick, at ${B.p[B.o]}%` : verdictOf(B) === 'close' ? `a toss-up for Formline, the draw at ${B.p[1]}%` : `Formline had that at ${B.p[B.o]}%`) : '';
  const bigRated = B && B.H.delta != null && B.A.delta != null;
  const sB = B ? slide(`<div class="kick">Result of the day · ${esc((B.g === 'women' && !/Women's/.test(slideComp(B.comp, '')) ? "Women's " : '') + slideComp(B.comp, ''))}</div>
<div class="match"><div class="side">${flagImg(B.hf, 120)}${esc(B.home)}<small>${B.H.rank ? 'Ranked ' + ord(B.H.rank) : ''}</small></div><div class="score">${B.hs}–${B.as}</div><div class="side">${flagImg(B.af, 120)}${esc(B.away)}<small>${B.A.rank ? 'Ranked ' + ord(B.A.rank) : ''}</small></div></div>
<div class="box"><div class="lab">Formline's chances before kick-off</div>${pickBar(B.p, B.home, B.away)}<div class="body" style="margin-top:18px">${esc(bigWho)}: <b>${esc(bigCall)}</b></div></div>
${bigRated ? `<div class="box" style="margin-top:22px"><div class="lab">What it did to the ratings</div><div class="cols" style="font-size:32px;font-weight:700"><div class="ell">${esc(B.home)} <b class="a">${B.H.rating}</b> ${chg(B.H)}</div><div class="ell">${esc(B.away)} <b class="b">${B.A.rating}</b> ${chg(B.A)}</div></div></div>` : ''}`) : null;
  const s2 = rest.length ? slide(`<div class="kick">${RES} · ${esc(d.dayTxt)}</div><h2>Every other result</h2><div style="margin-top:14px">${rest.map(x => rowR(x, rest.length > 10 ? 23 : 27)).join('')}</div>
<p class="body dim" style="font-size:21px;margin-top:10px">&#10003; Formline's pick won · &asymp; a draw it had as a toss-up · &#10007; it didn't</p>`) : null;
  const s3 = d.ups.length ? slide(`<div class="kick">${RES} · ${esc(d.dayTxt)}</div><h2>The upsets</h2><p class="body dim" style="font-size:24px;margin-top:8px">The winner's chance, published before kick-off</p>
${d.ups.map(u => `<div class="box" style="margin-top:22px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:24px"><div style="min-width:0"><div style="display:flex;align-items:center;gap:14px;font-size:32px;font-weight:800">${flagBox(u.w === 0 ? u.hf : u.af, 38)}<span class="ell">${esc(u.w === 0 ? u.home : u.away)} ${u.pen ? 'got past' : 'beat'} ${esc(u.w === 0 ? u.away : u.home)}${u.pen ? ' on penalties' : ''}</span></div>
<div class="body" style="font-size:24px;margin-top:6px">${esc(u.home)} ${u.hs}–${u.as} ${esc(u.away)} · ${esc(slideComp(u.comp, G1))}</div></div><div style="text-align:right"><div class="big" style="font-size:72px">${u.up}%</div><div class="dim" style="font-size:20px">${u.pen ? 'chance of going through' : 'chance going in'}</div></div></div>`).join('')}`) : null;
  const s4 = d.win.n > d.n ? slide(`<div class="kick">The window so far</div><h2>How Formline's calls are going</h2>
<div style="font-size:150px;font-weight:800;font-stretch:118%;color:#f6b638;line-height:1;margin-top:36px">${W.won}<span style="font-size:70px;color:#f1f4ec"> of ${W.dec}</span></div>
<p class="body" style="margin-top:10px;font-size:32px">winners picked, in the matches that had one: ${W.dec ? Math.round(100 * W.won / W.dec) : 0}%</p>
<p class="body" style="margin-top:24px">${W.draws ? drawsTxt(W, 'Formline')[0].toUpperCase() + drawsTxt(W, 'Formline').slice(1) + '.' : 'No draws so far.'}</p>
<p class="body" style="margin-top:16px">Every forecast is published before kick-off and checked after the final whistle. ${isResting('matchday') ? 'Every prediction is on formlinedata.com.' : 'Make your own picks for the next matchday on formlinedata.com.'}</p>`) : null;
  const x = wide(`<div class="kick" style="font-size:20px">${RES} · ${esc(d.dayTxt)}</div><h2 style="font-size:44px">Formline picked ${wonOf} winners</h2>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 40px;margin-top:12px">${d.list.slice(0, 8).map(r => rowR(r, 22)).join('')}</div>`);
  const sumTxt = T.dec ? `Formline picked the winner in ${T.won} of the ${T.dec} matches that had one; ${drawsTxt(T, 'it')}` : `Every one of the ${T.n} matches ended level; ${drawsTxt(T, 'Formline')}`;
  const line = r => `${EMO[verdictOf(r)]} ${fe(r.hf)}${r.home} ${r.hs}–${r.as} ${r.away}${r.af && r.af.emo ? ' ' + r.af.emo : ''}`;
  const up = d.ups[0], upTxt = up ? `😱 Upset of the day: ${up.w === 0 ? up.home : up.away} ${up.pen ? 'went through on penalties' : 'won'} with a ${up.up}% chance.` : '';
  const alts = [`${RES} for ${d.dayTxt}: ${sumTxt}. ${head.map(r => `${r.home} ${r.hs}–${r.as} ${r.away} (${WORD[verdictOf(r)]})`).join('; ')}.`];
  if (sB) alts.push(`Result of the day, ${B.comp}: ${B.home} ${B.hs}–${B.as} ${B.away}. Formline's chances before kick-off: ${B.home} ${B.p[0]}%, draw ${B.p[1]}%, ${B.away} ${B.p[2]}%.${bigRated ? ` Ratings after it: ${B.home} ${B.H.rating} (${B.H.delta >= 0 ? 'up' : 'down'} ${Math.abs(B.H.delta)}), ${B.away} ${B.A.rating} (${B.A.delta >= 0 ? 'up' : 'down'} ${Math.abs(B.A.delta)}).` : ''}`);
  if (s2) alts.push(`More results for ${d.dayTxt}: ${rest.map(r => `${r.home} ${r.hs}–${r.as} ${r.away} (${WORD[verdictOf(r)]})`).join('; ')}.`);
  if (s3) alts.push(`The upsets of ${d.dayTxt}, with the winner's chance before kick-off: ${d.ups.map(u => `${u.home} ${u.hs}–${u.as} ${u.away}${u.pen ? ` (${u.w === 0 ? u.home : u.away} on penalties, the chance of going through)` : ''}, ${u.up}%`).join('; ')}.`);
  if (s4) alts.push(`The window so far: Formline picked the winner in ${W.won} of the ${W.dec} matches that had one; ${drawsTxt(W, 'it')}.`);
  if (sC) alts.splice(1, 0, `A good day for Formline: ${wonOf} winners picked; ${drawsTxt(T, 'it')}. ${cmpTxt} World Elo and the FIFA method with their ratings as they stood that morning.`);
  return {title:`Results: ${wonOf} winners picked, ${d.dayTxt}`, slides:[s1, sC, sB, s2, s3, s4].filter(Boolean), x, alts,
    caption:`${G1 ? G1 + ' international' : 'International'} football results, ${d.dayTxt} 📋\n\n${sumTxt}.\n\n${d.list.slice(0, 10).map(line).join('\n')}${d.list.length > 10 ? `\n…and ${d.list.length - 10} more in the slides` : ''}${upTxt ? '\n\n' + upTxt : ''}${sC ? '\n\n📊 ' + cmpTxt : ''}${d.win.n > d.n ? `\n\n📈 The window so far: ${W.won} of ${W.dec} winners picked; ${drawsTxt(W, 'it')}.` : ''}\n\nWhich result surprised you most? 👇 Make your own picks for the next matchday at formlinedata.com (link in bio).\n\n${hashtags(d.g, d.list.slice(0, 2).map(r => r.home), null, 'roundup')}`,
    xText:`📋 ${d.dayTxt}: Formline picked ${wonOf} winners${T.draws ? ` (${drawsTxt(T, 'it')})` : ''}\n\n${d.list.slice(0, 4).map(line).join('\n')}${upTxt ? '\n\n' + upTxt : ''}\n\n${BASE}${isResting('matchday') ? 'record?v=live' : `matchday?ud=${d.day}`}`};
};

/* Window days, the morning post: today's matches with Formline's pick, its chance and the kick-off in Toronto and UK time.
   The cover has the seven biggest; up to three more slides share the rest evenly, nine at most on each. */
BUILD.today = function(d){
  const favOf = x => x.call === 1 ? 'Draw' : (x.call === 0 ? x.home : x.away);
  const G1 = gameOf(d.list), DAY = G1 ? `${G1} matchday` : 'Matchday';   // a mixed day says "Women" or "Men" on each row instead
  const sl = pickPage, rowT = (x, fs) => pickRow(x, fs, [G1 ? '' : x.g === 'women' ? 'Women' : x.g === 'men' ? 'Men' : '', koText(x.kickoff, d.day), slideComp(x.comp, G1)].filter(Boolean).join(' · '));
  const len = x => `${x.home} v ${x.away}`.length, size = (xs, max) => fitFs(Math.max(...xs.map(len)), max, 26, 650, 3);
  const head = d.list.slice(0, 7), more = d.list.slice(7), pages = [];
  const np = Math.min(3, Math.ceil(more.length / 9)), per = np ? Math.min(9, Math.ceil(more.length / np)) : 0;
  for (let i = 0; i < np; i++) pages.push(more.slice(i * per, (i + 1) * per));
  const shown = head.length + pages.reduce((n, p) => n + p.length, 0), left = d.n - shown;
  const s1 = sl(`${hook('Who wins <em>today?</em>')}<div class="kick">${DAY} · ${esc(d.dayTxt)} · ${d.n} matches</div>
<div style="margin-top:14px">${head.map(x => rowT(x, size(head, head.length <= 5 ? 38 : 33))).join('')}</div>${more.length ? `<p class="body dim" style="font-size:22px;margin-top:10px">${more.length} more match${more.length === 1 ? '' : 'es'} inside →</p>` : ''}`);
  const rest = pages.map((p, i) => sl(`<div class="kick">${DAY} · ${esc(d.dayTxt)}</div><h2>More of today's matches</h2>
<div style="margin-top:16px">${p.map(x => rowT(x, size(p, p.length <= 5 ? 36 : p.length <= 7 ? 33 : 30))).join('')}</div>${i === pages.length - 1 && left > 0 ? `<p class="body dim" style="font-size:22px;margin-top:10px">+ ${left} more on formlinedata.com · Matchday</p>` : ''}`));
  const pickCls = (x, side) => x.call === side ? ' style="color:#f6b638"' : '';
  const x = page(1200, 675, `<div class="kick" style="font-size:20px">${DAY} · ${esc(d.dayTxt)}</div><h2 style="font-size:40px">Who wins today?</h2>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 40px;margin-top:12px">${d.list.slice(0, 8).map(r => `<div class="row" style="grid-template-columns:1fr auto;font-size:22px;padding:8px 0"><span class="ell" style="display:flex;align-items:center;gap:10px">${flagBox(r.hf, 24)}<span${pickCls(r, 0)}>${esc(r.home)}</span> <span class="dim">v</span> <span${pickCls(r, 2)}>${esc(r.away)}</span>${flagImg(r.af, 24)}</span><span class="v">${r.call === 1 ? 'Draw ' : ''}${r.p[r.call]}%</span></div>`).join('')}</div>`, {vars:';--pt:40px;--px:60px;--fb:70px;--fbot:30px', right:'Formline\'s pick in gold, and its chance'});
  const pick = r => r.call === 1 ? `draw ${r.p[1]}%` : `${favOf(r)} ${r.p[r.call]}%`;
  const wTag = r => !G1 && r.g === 'women' ? ' (women)' : '';
  const line = r => { const ko = koText(r.kickoff, d.day); return `${fe(r.hf)}${r.home} v ${r.away}${r.af && r.af.emo ? ' ' + r.af.emo : ''}${wTag(r)}: ${pick(r)}${ko ? ` · ${ko.replace(' · ', ' / ')}` : ''}`; };
  const altOf = xs => xs.map(r => { const ko = koText(r.kickoff, d.day); return `${r.home} v ${r.away}, ${pick(r)}${ko ? ', ' + ko.replace(' · ', ', ') : ''}`; }).join('; ');
  const alts = [`${G1 ? G1 + ' international' : 'International'} matches today, ${d.dayTxt}, with Formline's pick and its chance: ${altOf(head)}.`]
    .concat(pages.map(p => `More of today's matches, ${d.dayTxt}: ${altOf(p)}.`));
  const top = d.list[0];
  /* Yesterday's results (one post a day): the roundup's cover as the last slide, its summary in the caption. */
  let Y = null; try { Y = d.yday ? BUILD.roundup(d.yday) : null; } catch(e){ Y = null; }
  const yTxt = Y ? `\n\n📋 Yesterday, ${d.yday.dayTxt}: ${String(Y.caption.split('\n\n')[1] || '').replace(/\.$/, '')}. The results are on the last slide.` : '';
  if (Y){ alts.push(Y.alts[0]); }
  return {title:`Today's matches, ${d.dayTxt}`, slides:[s1, ...rest, ...(Y ? [Y.slides[0]] : [])], x, alts,
    caption:`${G1 ? G1 + ' international' : 'International'} football today${d.overnight ? ' and overnight' : ''}, ${d.dayTxt}: Formline's predictions for ${d.n} matches ⚽\n\n${d.list.slice(0, 6).map(line).join('\n')}${d.n > 6 ? `\n…and ${d.n - 6} more in the slides` : ''}\n\n⏰ Kick-off times are Toronto (ET) and UK.${yTxt}\n\nWhich favourite slips up today? 👇 Make your own picks on Formline's Matchday (link in bio).\n\n${hashtags(top.g, [top.home, top.away], top.comp, 'today')}`,
    xText:`⚽ Today's biggest ${G1 ? G1.toLowerCase() + ' ' : ''}matches, and who Formline picks:\n\n${d.list.slice(0, 4).map(r => `${fe(r.hf)}${r.home} v ${r.away}${r.af && r.af.emo ? ' ' + r.af.emo : ''}${wTag(r)}: ${pick(r)}`).join('\n')}\n\n${BASE}${isResting('matchday') ? 'fixtures' : 'matchday'}`};
};

/* The Instagram Story (1080×1920) for window days: today's matches and Formline's calls. */
const storyPage = d => page(1080, 1920, `<div class="kick" style="font-size:28px">${gameOf(d.list) ? gameOf(d.list) + ' matchday' : 'Today'} · ${esc(d.dayTxt)}</div>
<div class="hook" style="font-size:76px;margin-top:14px">Who wins <em>today?</em></div>
<div style="margin-top:10px">${d.list.map(x => { const fav = x.call === 1 ? 'Draw' : (x.call === 0 ? x.home : x.away);
  return `<div class="row" style="grid-template-columns:1fr auto;padding:16px 0;font-size:32px"><span style="min-width:0"><span class="ell" style="display:flex;align-items:center;gap:12px">${flagBox(x.hf, 34)}${esc(x.home)} <span class="dim">v</span> ${esc(x.away)}${flagImg(x.af, 34)}</span><span class="sub" style="font-size:23px">${esc(koText(x.kickoff, d.day) || (x.time ? x.time + ' Toronto time' : ''))}</span></span><span style="text-align:right"><span class="v">${x.p[x.call]}%</span><span class="sub" style="font-size:21px;text-align:right">${esc(fav)}</span></span></div>`; }).join('')}</div>
${d.n > d.list.length ? `<p class="body dim" style="margin-top:14px;font-size:26px">+ ${d.n - d.list.length} more today</p>` : ''}
<p class="body" style="margin-top:30px;font-size:30px">Make your own picks: <b class="a">formlinedata.com</b> · Matchday</p>`, {vars:';--pt:90px;--px:80px;--fb:220px;--fbot:140px', right:'Formline\'s pick and its chance'});

/* How often Formline is right, next to World Elo and the FIFA method: the Forecast record page's standing test (every
   match since 2019, each predicted from that year's 1 January ratings). A lead is only claimed where the numbers show
   one: a point or more on picking the winner is "ahead", less is "level"; the slide on matches where the two backed
   different winners only shows a rival Formline beat clearly. */
BUILD.record = function(d){
  const G = GAME[d.g], N = ['Formline', 'World Elo', 'FIFA method'], COL = ['#f6b638', '#6fa8dc', '#7d9484'];
  const pc = v => v.toFixed(1) + '%', sc = v => String(Math.round(v)), num = n => n.toLocaleString('en-GB'), span = `${d.since} to ${d.to}`;
  const bars = (vals, fmt, max, fs = 34) => vals.map((v, j) => `<div style="display:grid;grid-template-columns:${r0(fs * 6.4)}px 1fr ${r0(fs * 3.2)}px;align-items:center;gap:${r0(fs * 0.6)}px;padding:${r0(fs * 0.42)}px 0;font-size:${fs}px"><span style="font-weight:${j ? 500 : 800}">${N[j]}</span><span style="height:${r0(fs * 0.62)}px;background:#1b3a29;border-radius:99px;overflow:hidden"><i style="display:block;height:100%;width:${(100 * v / max).toFixed(1)}%;background:${COL[j]};border-radius:99px"></i></span><span style="text-align:right;font-weight:800">${fmt(v)}</span></div>`).join('');
  const word = j => { const x = d.hit[0] - d.hit[j]; return x >= 1 ? 'ahead of' : x > -1 ? 'level with' : 'behind'; };
  const stand = word(1) === word(2) ? `${word(1)} both World Elo and the FIFA method` : `${word(1)} World Elo and ${word(2)} the FIFA method`;
  const yrs = j => d.ahead[j] === d.years ? `every year since ${d.since}` : `${d.ahead[j]} of the ${d.years} years`;
  const test = 'A test on past matches: each one predicted from the ratings of 1 January that year.';
  const s1 = slide(`${hook('How often is Formline <em>right?</em>')}<div class="kick">${G} internationals · ${span}</div>
<div style="font-size:156px;font-weight:800;font-stretch:118%;color:#f6b638;line-height:1;margin-top:30px">${pc(d.hit[0])}</div>
<p class="body" style="margin-top:10px;font-size:32px">picked the winner, in ${num(d.dec)} matches that had one</p>
<div style="margin-top:46px">${bars(d.hit, pc, 100)}</div>
<p class="body dim" style="margin-top:36px;font-size:24px">${test}</p>`);
  const s2 = slide(`<div class="kick">${G} internationals · ${span}</div><h2>How sure, as well as how often</h2>
<p class="body" style="margin-top:20px;font-size:30px">The forecast score rewards giving each result the right chance, not just naming the winner. 0 is a coin toss, 100 is knowing every result.</p>
<div style="margin-top:44px">${bars(d.score, sc, Math.max(...d.score) / 0.92)}</div>
<ul class="facts" style="margin-top:48px;font-size:30px"><li>Higher than <b>World Elo</b>: ${yrs(1)}</li><li>Higher than the <b>FIFA method</b>: ${yrs(2)}</li></ul>`);
  const sp = [1, 2].filter(j => d.split[j] && d.split[j].n >= 50 && d.split[j].us >= 1.2 * d.split[j].them);
  const seg = (v, n, c) => `<i style="display:block;height:100%;width:${(100 * v / n).toFixed(1)}%;background:${c}"></i>`;
  const s3 = sp.length ? slide(`<div class="kick">${G} internationals · ${span}</div><h2>When they backed different winners</h2>` + sp.map(j => { const x = d.split[j], them = j === 2 ? 'the FIFA method' : N[j];
    return `<p class="body" style="margin-top:${j === sp[0] ? 30 : 54}px;font-size:30px">Formline and ${them} picked different sides in <b style="color:#f1f4ec">${num(x.n)}</b> matches. Who was right?</p>
<div style="display:flex;height:34px;border-radius:99px;overflow:hidden;margin-top:22px;background:#1b3a29">${seg(x.us, x.n, COL[0])}${seg(x.them, x.n, COL[j])}${seg(x.draw, x.n, '#33503f')}</div>
<div style="display:flex;justify-content:space-between;margin-top:16px;font-size:28px"><span><b style="color:${COL[0]}">Formline ${num(x.us)}</b></span><span><b style="color:${COL[j]}">${N[j]} ${num(x.them)}</b></span><span class="dim">Draw ${num(x.draw)}</span></div>`; }).join('')) : null;
  const L = d.live, livePc = L ? Math.round(100 * L.hit / L.n) : 0;
  const s4 = L ? slide(`<div class="kick">${G} internationals · the live record</div><h2>And the forecasts published before kick-off</h2>
<div style="font-size:150px;font-weight:800;font-stretch:118%;color:#f6b638;line-height:1;margin-top:40px">${livePc}%</div>
<p class="body" style="margin-top:10px;font-size:32px">of the time the favourite won, in ${num(L.n)} forecasts checked so far</p>
<p class="body dim" style="margin-top:40px;font-size:26px">Every forecast on the site is saved before kick-off, checked after the final whistle and never removed.</p>`) : null;
  const x = wide(`<div class="kick" style="font-size:20px">${G} internationals · ${span}</div><h2 style="font-size:44px">How often is Formline right?</h2>
<p class="body" style="font-size:24px;margin-top:6px">Picked the winner, in ${num(d.dec)} matches that had one</p><div style="margin-top:14px">${bars(d.hit, pc, 100, 30)}</div>`);
  const line = (vals, fmt) => N.map((n, j) => `${n} ${fmt(vals[j])}`).join(', ');
  const alts = [`How often is Formline right? ${G} internationals, ${span}: picked the winner in ${pc(d.hit[0])} of ${num(d.dec)} matches that had one. ${line(d.hit, pc)}. ${test}`,
    `Forecast score out of 100, where 0 is a coin toss and 100 is knowing every result: ${line(d.score, sc)}. Higher than World Elo ${yrs(1)}, and than the FIFA method ${yrs(2)}.`];
  if (s3) alts.push('Matches where they backed different winners. ' + sp.map(j => `Formline and ${N[j]}: ${d.split[j].n} matches, Formline right ${d.split[j].us}, ${N[j]} ${d.split[j].them}, draws ${d.split[j].draw}.`).join(' '));
  if (s4) alts.push(`The live record: the favourite won ${livePc}% of the ${L.n} forecasts published before kick-off and checked so far.`);
  return {title:`How often Formline is right (${G.toLowerCase()})`, slides:[s1, s2, s3, s4].filter(Boolean), x, alts,
    caption:`How often is Formline right? 🎯\n\n${G} internationals, ${span}: it picked the winner in ${pc(d.hit[0])} of the ${num(d.dec)} matches that had one. That is ${stand}.\n\n📊 Picked the winner: ${line(d.hit, pc)}\n📈 Forecast score, out of 100: ${line(d.score, sc)}\n${sp.map(j => `⚔️ Different winners backed, ${num(d.split[j].n)} matches: Formline right ${num(d.split[j].us)}, ${N[j]} ${num(d.split[j].them)}`).join('\n')}${sp.length ? '\n' : ''}\n${test} Every forecast the site publishes is also saved before kick-off and checked afterwards. See the Forecast record page on Formline (link in bio).\n\n${hashtags(d.g, [], null, 'record')}`,
    xText:`🎯 How often is Formline right?\n\n${G} internationals, ${span}, picked the winner:\n${N.map((n, j) => `${j ? '▫️' : '🟡'} ${n} ${pc(d.hit[j])}`).join('\n')}\n\n${BASE}record`};
};

/* How Formline's published calls did over a window: the count so far a couple of days in, and the final count the morning
   after. World Elo and the FIFA method are only brought in when Formline picked at least as many winners as both, and
   more than one of them, over fifteen matches or more. */
BUILD.windowRecord = function(d){
  const fin = d.mode === 'final', num = n => n.toLocaleString('en-GB'), pcOf = (a, b) => b ? Math.round(100 * a / b) : 0;
  const dt = s => new Date(s + 'T12:00:00Z'), mon = x => x.toLocaleDateString('en-GB', {month:'long', timeZone:'UTC'}), dd = x => x.getUTCDate();
  const A = dt(d.from), B = dt(d.to), range = d.from === d.to ? `${dd(A)} ${mon(A)}` : mon(A) === mon(B) ? `${dd(A)}–${dd(B)} ${mon(B)}` : `${dd(A)} ${mon(A)} – ${dd(B)} ${mon(B)}`;
  const kick = `International window · ${range}${fin ? '' : ' · so far'}`;
  const C = d.cmp, show = !!C && C.n >= 15 && C.us >= C.elo && C.us >= C.fifa && (C.us > C.elo || C.us > C.fifa);
  const T = d.tally || {n:d.n, dec:d.n, won:d.hits, draws:0, close:0}, wonOf = `${T.won} of ${T.dec}`, gOf = g => d.byG[g].dec !== undefined ? [d.byG[g].won, d.byG[g].dec] : [d.byG[g].hits, d.byG[g].n];
  const gLine = g => d.byG[g] ? `<div class="row" style="grid-template-columns:1fr auto;padding:16px 0;font-size:34px"><span>${GAME[g]} matches</span><span><b>${gOf(g)[0]}</b> of ${gOf(g)[1]}</span></div>` : '';
  const s1 = slide(`${hook(fin ? 'How did Formline <em>call</em> the window?' : 'How is Formline <em>calling</em> the window?')}<div class="kick">${kick}</div>
<div style="font-size:150px;font-weight:800;font-stretch:118%;color:#f6b638;line-height:1;margin-top:30px">${T.won}<span style="font-size:70px;color:#f1f4ec"> of ${T.dec}</span></div>
<p class="body" style="margin-top:10px;font-size:32px">winners picked${fin ? '' : ' so far'}, in the matches that had one: ${pcOf(T.won, T.dec)}%</p>
<div style="margin-top:30px">${gLine('men')}${gLine('women')}${T.draws ? `<div class="row" style="grid-template-columns:1fr auto;padding:16px 0;font-size:34px"><span>Draws it had as a toss-up</span><span><b>${T.close}</b> of ${T.draws}</span></div>` : ''}${d.strong.n >= 5 ? `<div class="row" style="grid-template-columns:1fr auto;padding:16px 0;font-size:34px"><span>Favourites given 70% or more won</span><span><b>${d.strong.hits}</b> of ${d.strong.n}</span></div>` : ''}</div>
<p class="body dim" style="margin-top:30px;font-size:24px">Every call was published before kick-off. A draw is almost never the likeliest single result, so draws are counted apart.</p>`);
  const N = ['Formline', 'World Elo', 'FIFA method'], COL = ['#f6b638', '#6fa8dc', '#7d9484'], V = C ? [C.us, C.elo, C.fifa] : [];
  const s2 = show ? slide(`<div class="kick">${kick}</div><h2>Next to World Elo and the FIFA method</h2>
<p class="body" style="margin-top:20px;font-size:30px">Picked the winner, in the ${num(C.n)} matches that had one:</p>
<div style="margin-top:36px">${V.map((v, j) => `<div style="display:grid;grid-template-columns:218px 1fr 150px;align-items:center;gap:20px;padding:14px 0;font-size:34px"><span style="font-weight:${j ? 500 : 800}">${N[j]}</span><span style="height:21px;background:#1b3a29;border-radius:99px;overflow:hidden"><i style="display:block;height:100%;width:${(100 * v / C.n).toFixed(1)}%;background:${COL[j]};border-radius:99px"></i></span><span style="text-align:right;font-weight:800">${v} <span class="dim" style="font-weight:500;font-size:26px">${pcOf(v, C.n)}%</span></span></div>`).join('')}</div>
<p class="body dim" style="margin-top:36px;font-size:24px">World Elo and the FIFA method with their ratings as they stood on the morning of each match. Formline's are the calls it published.</p>`) : null;
  const s3 = d.ups.length >= 2 ? slide(`<div class="kick">${kick}</div><h2>The results nobody saw coming</h2>
<div style="margin-top:26px">${d.ups.map(x => `<div class="row" style="grid-template-columns:1fr auto;padding:15px 0;font-size:32px"><span class="ell" style="display:flex;align-items:center;gap:12px">${flagBox(x.hf, 36)}${esc(x.home)} <b>${x.hs}–${x.as}</b> ${esc(x.away)}${flagImg(x.af, 36)}${x.pen ? ' <span class="dim" style="font-size:24px">pens</span>' : ''}</span><span class="dim" style="font-size:26px">given ${x.up}%</span></div>`).join('')}</div>
<p class="body dim" style="margin-top:30px;font-size:24px">The chance Formline gave the winner${d.ups.some(x => x.pen) ? '; for a shoot-out (pens), its chance of going through' : ''}.</p>`) : null;
  const x = wide(`<div class="kick" style="font-size:20px">${kick}</div><h2 style="font-size:44px">${fin ? 'How Formline called the window' : 'How Formline is calling the window'}</h2>
<div style="font-size:120px;font-weight:800;font-stretch:118%;color:#f6b638;line-height:1;margin-top:20px">${T.won}<span style="font-size:56px;color:#f1f4ec"> of ${T.dec}</span></div>
<p class="body" style="font-size:28px;margin-top:8px">winners picked, every call published before kick-off${T.draws ? ` · ${drawsTxt(T, 'it')}` : ''}</p>`);
  const gTxt = ['men', 'women'].filter(g => d.byG[g]).map(g => `${GAME[g].toLowerCase()} ${gOf(g)[0]} of ${gOf(g)[1]}`).join(', ');
  const sumTxt = `picked the winner in ${T.won} of the ${T.dec} matches that had one (${pcOf(T.won, T.dec)}%); ${drawsTxt(T, 'it')}`;
  const cmpTxt = show ? `Picked the winner in the ${C.n} matches that had one: Formline ${C.us}, World Elo ${C.elo}, FIFA method ${C.fifa}.` : '';
  const alts = [`Formline in the international window, ${range}${fin ? '' : ', so far'}: ${sumTxt}. Winners picked: ${gTxt}.${d.strong.n >= 5 ? ` Favourites given 70% or more won ${d.strong.hits} of ${d.strong.n}.` : ''} Every call was published before kick-off.`];
  if (s2) alts.push(cmpTxt + ' World Elo and the FIFA method with their ratings as they stood on the morning of each match.');
  if (s3) alts.push('The results nobody saw coming: ' + d.ups.map(u => `${u.home} ${u.hs}–${u.as} ${u.away}${u.pen ? ` (${u.w === 0 ? u.home : u.away} on penalties)` : ''}, given ${u.up}%`).join('; ') + '.');
  return {title:`The window ${fin ? 'in full' : 'so far'}: ${wonOf} winners picked`, slides:[s1, s2, s3].filter(Boolean), x, alts,
    caption:`${fin ? 'How did Formline call the international window?' : 'A few days into the international window: how is Formline calling it?'} 🎯\n\n${range}: Formline ${sumTxt}${fin ? '' : ', so far'}. Every call was published before kick-off.\n\n${['men', 'women'].filter(g => d.byG[g]).map(g => `${g === 'men' ? '👨' : '👩'} ${GAME[g]}: ${gOf(g)[0]} of ${gOf(g)[1]} winners picked`).join('\n')}${show ? `\n\n📊 ${cmpTxt}` : ''}${d.ups.length ? `\n\n😮 Biggest surprise: ${fe(d.ups[0].hf)}${d.ups[0].home} ${d.ups[0].hs}–${d.ups[0].as} ${d.ups[0].away}${fe(d.ups[0].af) ? ' ' + fe(d.ups[0].af).trim() : ''}, a result given ${d.ups[0].got}%.` : ''}\n\nEvery forecast is saved before kick-off and checked afterwards, hits and misses alike: Forecast record on Formline (link in bio).\n\n${hashtags(d.g, d.ups.slice(0, 2).map(u => u.home), null, 'roundup')}`,
    xText:`🎯 ${fin ? 'The international window' : 'The international window so far'}, ${range}\n\nFormline ${sumTxt}. Every call published before kick-off.${show ? `\n\nPicked the winner: Formline ${C.us}, World Elo ${C.elo}, FIFA method ${C.fifa} (of ${C.n})` : ''}\n\n${BASE}record?v=live`};
};

export { BUILD };

/* ---------- files Seb posts by hand (new format, Muse, 26 Nov 2026) ----------
   Never posted by the bot: they go into the day's folder on the social-queue branch and show on formlinedata.com/today/.
   A Story (1080×1920) for every preview, with the poll and link text to add in the app; a reel (1080×1920, about 22 s)
   with a preview when none was made in the two days before (two or three a week); and the result follow-up of a match
   that was previewed. Instagram keeps its buttons over the top and bottom 250 px of a Story or reel, so text stays clear
   of them. */
const matchUrl = d => `${BASE}matches/${d.g}/${d.date}-${slugify(d.home.team)}-vs-${slugify(d.away.team)}.html`;
const tall = (inner, o = {}) => page(1080, 1920, inner, {vars:';--pt:250px;--px:90px;' + (o.vars || '--fb:330px;--fbot:260px'), right:o.right || "Formline's forecast"});
const hookOf = d => { const A = d.home.team, B = d.away.team, top = d.pr.p.indexOf(Math.max(...d.pr.p)), pf = Math.max(d.pr.p[0], d.pr.p[2]);
  const favT = d.pr.p[0] >= d.pr.p[2] ? A : B, dogT = favT === A ? B : A;
  return top !== 1 && pf >= 55 ? `Can ${esc(dogT)} stop <em>${esc(favT)}</em>?` : `${esc(A)} v ${esc(B)}: <em>too close to call?</em>`; };
const twoSides = (d, h, fs) => `<div class="match" style="margin-top:40px"><div class="side" style="font-size:${fs}px">${flagImg(d.home.flag, h)}${esc(d.home.team)}<small>${[d.home.rating != null ? 'Rating ' + d.home.rating : '', d.home.rank ? ord(d.home.rank) : ''].filter(Boolean).join(' · ')}</small></div><div class="vs">v</div>
<div class="side" style="font-size:${fs}px">${flagImg(d.away.flag, h)}${esc(d.away.team)}<small>${[d.away.rating != null ? 'Rating ' + d.away.rating : '', d.away.rank ? ord(d.away.rank) : ''].filter(Boolean).join(' · ')}</small></div></div>`;
/* The Story: who plays, when, Formline's chances and the predicted score in the top half; the lower half stays clear for
   the poll and link stickers Seb adds in the app. */
const storyMatch = d => { const ko = d.kickoff ? koText(d.kickoff, torDay(d.kickoff)) : '';
  return tall(`<div class="kick" style="font-size:28px">${esc(d.comp)} · ${esc(d.day)}</div>${ko ? `<div class="body dim" style="font-size:28px;margin-top:8px">Kick-off ${esc(ko)}</div>` : ''}
<div class="hook" style="font-size:80px;margin:22px 0 0">Who wins?</div>${twoSides(d, 130, 46)}
<div class="box" style="margin-top:44px"><div class="lab">Formline's chances</div>${pickBar(d.pr.p, d.home.team, d.away.team)}<div class="body" style="margin-top:18px">Predicted score <b>${esc(d.pr.likely)}</b>${d.pr.xg ? ` · expected goals <b>${d.pr.xg[0].toFixed(1)}–${d.pr.xg[1].toFixed(1)}</b>` : ''}</div></div>`,
    {vars:'--fb:760px;--fbot:260px'}); };
/* ffmpeg for the reel: on the PATH, from FFMPEG, or (on GitHub's runners, which may not have it) the static build from npm,
   fetched the way the workflow fetches Playwright. Without it there is simply no reel that day. */
async function ffmpegPath(){
  for (const c of [process.env.FFMPEG || '', 'ffmpeg']){ if (!c) continue; try { execFileSync(c, ['-version'], {stdio:'ignore'}); return c; } catch(e){} }
  /* The static build goes in its own folder outside the checkout. Installing it into the checkout (28 Nov 2026) made npm
     prune the Playwright installed there with --no-save, and the job crashed when the browser closed. */
  const dirs = [path.join(ROOT, 'node_modules'), path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'formline-ffmpeg', 'node_modules')];
  const tryLocal = async () => { for (const d of dirs){ const f = path.join(d, 'ffmpeg-static', 'index.js'); try { if (fs.existsSync(f)){ const m = await import(f); const b = m.default || m; if (b && fs.existsSync(b)) return b; } } catch(e){} } return null; };
  let f = await tryLocal(); if (f) return f;
  if (process.env.GITHUB_ACTIONS){ try { const pre = path.dirname(dirs[1]); fs.mkdirSync(pre, {recursive:true});
      execFileSync('npm', ['install', '--prefix', pre, '--no-save', '--no-package-lock', '--no-audit', '--no-fund', 'ffmpeg-static@5.2.0'], {cwd:pre, stdio:'ignore'}); f = await tryLocal(); if (f) return f; }
    catch(e){ console.log('Reel: could not fetch ffmpeg: ' + e.message.split('\n')[0]); } }
  return null;
}
/* The reel: the hook in the first three seconds, then one stat (the favourite's chance, counting up), then where to find
   the rest. About 22 seconds, no sound (Seb picks one in the app). */
async function makeReel(d, date, dir, shoot){
  const ff = await ffmpegPath(); if (!ff){ console.log('Reel: no ffmpeg here, so no reel today.'); return null; }
  const A = d.home.team, B = d.away.team, ko = d.kickoff ? koText(d.kickoff, torDay(d.kickoff)) : '';
  const drawTop = d.pr.p[1] > Math.max(d.pr.p[0], d.pr.p[2]);
  const pf = drawTop ? d.pr.p[1] : Math.max(d.pr.p[0], d.pr.p[2]), favT = d.pr.p[0] >= d.pr.p[2] ? A : B, dogT = favT === A ? B : A;
  const statLab = drawTop ? `chance of a draw between ${esc(A)} and ${esc(B)}` : `${esc(favT)}'s chance of beating ${esc(dogT)}`;
  const hookF = tall(`<div class="kick" style="font-size:30px">${esc(d.comp)} · ${esc(d.day)}</div><div class="hook" style="font-size:96px;margin:24px 0 0">${hookOf(d)}</div>${twoSides(d, 150, 50)}
${ko ? `<div class="body dim" style="font-size:30px;margin-top:34px">Kick-off ${esc(ko)}</div>` : ''}`);
  const statF = n => tall(`<div style="display:flex;gap:26px;align-items:center">${flagImg(d.home.flag, 70)}<span class="dim" style="font-size:34px">v</span>${flagImg(d.away.flag, 70)}</div>
<div style="font-weight:800;font-stretch:118%;font-size:330px;line-height:1;color:#f6b638;margin-top:40px">${n}%</div>
<div class="hook" style="font-size:64px;margin:26px 0 0">${statLab}</div><div class="body dim" style="font-size:30px;margin-top:24px">Formline's forecast · ${esc(d.comp)} · ${esc(d.day)}</div>`);
  const endF = tall(`<div class="hook" style="font-size:84px;margin:0">The full preview: <em>formlinedata.com</em></div>
<p class="body" style="font-size:38px;margin-top:40px">Every national team rated every night, and the chances for every match.</p>
${d._cta ? `<div class="box" style="margin-top:50px;padding:36px"><div style="font-weight:800;font-size:50px;line-height:1.15">${esc(d._cta)}</div></div>` : ''}`);
  const steps = [0, 0.15, 0.3, 0.45, 0.6, 0.72, 0.82, 0.9, 0.95, 0.98, 1].map(f => Math.round(pf * f));
  const plan = [['r-hook.png', hookF, 3.5], ...steps.map((n, i) => [`r-s${i}.png`, statF(n), i === steps.length - 1 ? 12 : 0.12]), ['r-end.png', endF, 5]];
  const made = new Set();
  for (const [f, html] of plan) if (!made.has(f)){ await shoot(html, 1080, 1920, f, false); made.add(f); }
  const list = plan.map(([f, , t]) => `file '${path.join(dir, f)}'\nduration ${t}`).join('\n') + `\nfile '${path.join(dir, plan[plan.length - 1][0])}'\n`;
  fs.writeFileSync(path.join(dir, 'r-list.txt'), list);
  try {
    execFileSync(ff, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'r-list.txt'), '-vf', 'fps=30,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-movflags', '+faststart', path.join(dir, 'hand-reel.mp4')]);
  } catch(e){ console.log('Reel: ffmpeg failed: ' + e.message.split('\n')[0]); return null; }
  finally { for (const f of made) fs.rmSync(path.join(dir, f), {force:true}); fs.rmSync(path.join(dir, 'r-list.txt'), {force:true}); }
  await shoot(hookF, 1080, 1920, 'hand-reel-cover.jpg', true);
  const secs = Math.round(plan.reduce((a, x) => a + x[2], 0));
  const caption = `${A} v ${B}: ${d.comp}, ${d.day}${ko ? ` (kick-off ${ko})` : ''}\n\n📊 ${drawTop ? `${pf}%: Formline's chance of a draw.` : `${pf}%: Formline's chance of ${favT} beating ${dogT}.`}\n\n${questionOf(A, B, d.pr.p)}${d._cta ? `\n\n${d._cta}` : ''}\n\n${hashtags(d.g, [A, B], d.comp, 'match')}`;
  console.log(`Reel: ${secs} s, ${A} v ${B}.`);
  return {video:'hand-reel.mp4', cover:'hand-reel-cover.jpg', seconds:secs, caption, stat:`${pf}%`};
}
/* The result follow-up: final score, the chance Formline gave the winner before kick-off, both ratings' change, and each
   side's next match. */
const signed = n => n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '±0';
const nextTxt = n => n ? `${n.home} v ${n.away}, ${n.day}${n.kickoff ? ', ' + koText(n.kickoff, torDay(n.kickoff)).replace(' · ', ' / ') : ''}${n.comp ? ' (' + n.comp + ')' : ''}` : 'no match scheduled yet';
const resultWho = r => r.o === 1 ? {txt:'the draw', p:r.p[1]} : {txt:r.o === 0 ? r.H.team : r.A.team, p:r.o === 0 ? r.p[0] : r.p[2]};
const resultSlide = r => { const w = resultWho(r);
  const rate = T => T.delta != null ? `<b class="${T.delta >= 0 ? 'a' : 'b'}">${signed(T.delta)}</b> to ${T.rating}` : '<span class="dim">after the next rating update</span>';
  return slide(`<div class="kick">Full time · ${esc(r.comp)} · ${esc(r.dayTxt)}</div>
<div class="match"><div class="side">${flagImg(r.H.flag, 110)}${esc(r.H.team)}</div><div class="score">${r.hs}–${r.as}</div><div class="side">${flagImg(r.A.flag, 110)}${esc(r.A.team)}</div></div>
<div class="box"><div class="lab">Before kick-off</div><div class="body" style="font-size:34px">Formline gave ${esc(w.txt)} <b class="a">${w.p}%</b></div></div>
<div class="box" style="margin-top:20px"><div class="lab">Ratings</div><div class="body" style="font-size:28px">${esc(r.H.team)} ${rate(r.H)}<br>${esc(r.A.team)} ${rate(r.A)}</div></div>
<div class="box" style="margin-top:20px"><div class="lab">Next</div><div class="body" style="font-size:24px">${esc(r.H.team)}: ${esc(nextTxt(r.H.next))}<br>${esc(r.A.team)}: ${esc(nextTxt(r.A.next))}</div></div>`); };
const resultCaption = (r, cta) => { const w = resultWho(r), fH = fe(r.H.flag), fA = fe(r.A.flag);
  const rateTxt = T => T.delta != null ? `${T.team} ${signed(T.delta)} to ${T.rating}` : `${T.team}: after the next rating update`;
  return `${r.H.team} ${r.hs}–${r.as} ${r.A.team}: full time, ${r.comp} ${(fH + fA).trim()}\n\n🎯 Before kick-off Formline gave ${w.txt} ${w.p}%.\n\n📈 Ratings: ${rateTxt(r.H)}; ${rateTxt(r.A)}.\n\n⏭️ Next: ${r.H.team}, ${nextTxt(r.H.next)}; ${r.A.team}, ${nextTxt(r.A.next)}.${cta ? `\n\n${cta}` : ''}\n\n${hashtags(r.g, [r.H.team, r.A.team], r.comp, 'roundup')}`; };
async function handFiles({data, date, dir, shoot, used = [], resultData, one}){
  const hand = {story:null, reel:null, result:null};
  if (data.type === 'match'){
    const d = data, A = d.home.team, B = d.away.team;
    await shoot(storyMatch(d), 1080, 1920, 'hand-story.jpg', true);
    hand.story = {img:'hand-story.jpg', pollQuestion:'Who wins?', poll:[A, 'Draw', B], link:matchUrl(d), linkText:`${A} v ${B}: full preview`};
    /* Two or three reels a week: one with a preview when none was made in the two days before. */
    const last = used.filter(x => x.startsWith('reel|')).map(x => x.slice(5)).filter(r => r < date).sort().pop();
    if (!last || (Date.parse(date) - Date.parse(last)) / 864e5 >= 3) hand.reel = await makeReel(d, date, dir, shoot);
  }
  if (resultData){ await shoot(resultSlide(resultData), 1080, 1350, 'hand-result.jpg', true);
    hand.result = {img:'hand-result.jpg', caption:one(resultCaption(resultData, ctaOf(date, 'result', null)).slice(0, 2200)), title:`${resultData.H.team} ${resultData.hs}–${resultData.as} ${resultData.A.team}`}; }
  return hand;
}

/* ---------- run ---------- */
function serve(root){
  const types = {'.html':'text/html', '.js':'text/javascript', '.json':'application/json', '.css':'text/css', '.webp':'image/webp', '.png':'image/png',
    '.svg':'image/svg+xml', '.woff2':'font/woff2', '.jpg':'image/jpeg', '.csv':'text/csv'};
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname), f = path.join(root, u.replace(/^\/+/, ''));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
    res.writeHead(200, {'Content-Type':types[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

/* SOCIAL_SLOT=b makes a second, evening post on days in an international window (into <date>-b), and nothing otherwise. */
/* The quote kit as text: three short sections, one fact a line, ready to copy. */
export const quotesText = q => {
  if (!q) return '';
  const sec = (title, xs) => xs && xs.length ? `${title}\n${xs.map(x => x.text).join('\n')}` : '';
  return [sec('Coming up', q.coming), sec('Against the call', q.results), sec('Big teams', q.teams)].filter(Boolean).join('\n\n');
};
export async function makePost({date = DATE, type = process.env.SOCIAL_TYPE || '', used = [], recentTypes = [], out = OUT, slot = process.env.SOCIAL_SLOT || ''} = {}){
  let chromium;
  try { const pw = await import(process.env.PLAYWRIGHT_MODULE || 'playwright'); chromium = pw.chromium || (pw.default && pw.default.chromium); }
  catch { throw new Error('Playwright is not installed'); }
  const srv = await serve(ROOT), port = srv.address().port, host = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {});
  const tmp = path.join(ROOT, '_social_tmp'); fs.mkdirSync(tmp, {recursive:true});
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('formline.tourSeen', '1'); } catch(e){} });
    await page.goto(host + 'index.html#/about');
    await page.waitForFunction(() => typeof ensureData === 'function' && typeof TOURNAMENTS !== 'undefined', null, {timeout:60000});
    await page.addScriptTag({path:path.join(ROOT, 'build', 'social', 'collect.js')});
    /* Collectors pick matches relative to the time the post goes out: 14:00 UTC that day (9 am in Toronto in winter, 10 am
       in summer), so a match preview covers a match kicking off 8 to 56 hours after the post. */
    const now = Date.parse(date + (slot === 'c' ? 'T13:00:00Z' : slot ? 'T23:00:00Z' : 'T14:00:00Z'));
    const run = (t, extra = {}) => page.evaluate(([t, now, used, extra]) => window.FL_SOCIAL[t]({now, used, ...extra}), [t, now, used, extra]);
    const dow = new Date(date + 'T12:00:00Z').getUTCDay();
    let order = type ? [type] : [WEEK[dow]];
    /* By hand only (SOCIAL_TYPE): 'record', the long test against World Elo and the FIFA method, and 'windowRecord' with
       SOCIAL_FROM (a date) and SOCIAL_MIN to recap any period. */
    const extraOf = t => t === 'windowRecord' && type ? {from:process.env.SOCIAL_FROM || '', min:+(process.env.SOCIAL_MIN || 20)} : {};
    /* SOCIAL_SLOT=c: window days, the results roundup of the day before, out at 8 am Toronto on Bluesky and Instagram. */
    let data = null;
    /* The morning after a window's last match day: how Formline's published calls did over the whole window. */
    if (!type && !slot){ try { data = await run('windowRecord', {mode:'final'}); } catch(e){ console.log('windowRecord: ' + e.message.split('\n')[0]); } }
    if (slot === 'c'){
      const w3 = await page.evaluate(now => window.FL_SOCIAL.windowOn({now}), now);
      if (!type && (!w3 || !w3.on)){ console.log('No results roundup: not an international window.'); return null; }
      data = await run('roundup');
      if (!data){ console.log('No results roundup: fewer than five results yesterday.'); return null; }
    }
    if (slot === 'b' && !type){
      const w2 = await page.evaluate(now => window.FL_SOCIAL.windowOn({now}), now);
      if (!w2 || !w2.on){ console.log('No evening post: not an international window.'); return null; }
      /* The evening post in a window: another match preview, else a tie-in, the tournament chances or the movers, but not
         the same kind as this morning's unless it's a preview. */
      /* The morning's kind is the latest one that isn't the roundup (made between the two). On a Monday whose morning went to
         today's matches, the weekly rankings move here; on a Thursday the tournament chances (Thursday's usual post) open
         the evening unless they already went out in the morning. */
      const am = recentTypes.find(t => t !== 'roundup');
      order = (dow === 1 && am === 'today' ? ['rankings', 'match', 'tieIn', 'tournament', 'spotlight'] :
        dow === 4 && am !== 'tournament' ? ['tournament', 'match', 'tieIn', 'rankings', 'spotlight'] : ['match', 'tieIn', 'tournament', 'rankings', 'spotlight']).filter((t, i) => i === 0 || t !== am);
      console.log(`Evening post (${w2.n} matches around today): ${order.join(', ')}.`);
      /* A couple of days into a window, once: how the published calls are doing so far. */
      try { data = await run('windowRecord', {mode:'mid'}); } catch(e){ console.log('windowRecord: ' + e.message.split('\n')[0]); }
    }
    /* International windows: no plain history posts. Sunday's past tournament and Wednesday's on-this-day give way to
       tournament chances, a tie-in (an earlier meeting of a pair that plays this week), movers and extra previews. */
    const win = type || slot ? null : await page.evaluate(now => window.FL_SOCIAL.windowOn({now}), now);
    if (win && win.on){
      if (WEEK[dow] === 'pastTournament') order = ['tournament', 'tieIn', 'rankings', 'match'];
      if (WEEK[dow] === 'onThisDay') order = ['tieIn', 'match', 'tournament', 'rankings'];
      /* A day with at least five forecast matches: the morning post is today's matches, and the day's usual post gives way
         (previews go out in the evening slot). */
      /* The new format (Muse, 26 Nov 2026): on a match day the main post is a single preview of the day's biggest match
         kicking off from an hour after the post to the next morning's post; "today's matches" only when there is none. */
      if (NEW){ try { const m = await run('match', {from:1, to:24, ...(win.g ? {only:win.g} : {})}); if (m) data = m; } catch(e){ console.log('match: ' + e.message.split('\n')[0]); } }
      if (!data){ try { data = await run('today'); } catch(e){ console.log('today: ' + e.message.split('\n')[0]); } }
      /* With one post a day (build/store/social-limits.json) the results roundup is not posted on its own, so yesterday's
         results ride along as the last slide of today's matches, when at least five forecasts were scored. */
      if (data && data.type === 'today'){ let oneADay = false; try { oneADay = JSON.parse(fs.readFileSync(path.join(ROOT, 'build', 'store', 'social-limits.json'), 'utf8')).oneADay === true; } catch(e){}
        if (oneADay){ try { const y = await run('roundup'); if (y) data.yday = y; } catch(e){ console.log('yesterday: ' + e.message.split('\n')[0]); } } }
      console.log(`International window (${win.n} matches around today${win.by ? ', ' + win.by.women + " women's and " + win.by.men + " men's" : ''}): ${data ? (data.type === 'match' ? `a preview of ${data.home.team} v ${data.away.team}` : "today's matches (" + data.n + ')') : order[0]} first.`);
    }
    if (!data && !type && !slot && dow !== 1 && !recentTypes.slice(0, 2).includes('match') && WEEK[dow] !== 'match'){
      const m = await run('match');
      if (m && ((m.g === 'men' && m.home.rank <= 25 && m.away.rank <= 25) || (m.g === 'women' && m.home.rank <= 12 && m.away.rank <= 12))) data = m;
    }
    if (!type && !slot) order = order.concat(FALLBACK.filter(t => !order.includes(t) && !(win && win.on && (t === 'pastTournament' || t === 'onThisDay'))));
    /* In a window that is one game's, a day too thin for "today's matches" looks for a post about that game first (a women's
       window day should not lead with a men's tournament); if none can be made, any post will do, as before. */
    if (!data && win && win.on && win.g){
      for (const t of order){ if (data) break; try { const d1 = await run(t, {...extraOf(t), only:win.g}); if (d1 && d1.g === win.g) data = d1; } catch(e){ console.log(`${t} (${win.g}): ${e.message.split('\n')[0]}`); } }
      if (data) console.log(`A ${win.g}'s window: ${data.type} (${data.g || win.g}) chosen ahead of the day's usual order.`); }
    for (const t of order){ if (data) break; try { data = await run(t, extraOf(t)); } catch(e){ console.log(`${t}: ${e.message.split('\n')[0]}`); } }
    if (!data) throw new Error('No post could be made today');
    /* New format: the result follow-up of a previewed match, for Seb to post by hand (gathered while the site is loaded). */
    let resultData = null;
    if (NEW && !slot){ try { resultData = await run('result', {used}); } catch(e){ console.log('result: ' + e.message.split('\n')[0]); } }
    /* The quote kit (Seb, 31 Dec 2026): one-line facts for Seb to quote onto X posts that are taking off; files only. */
    let quotesData = null;
    if (!slot){ try { quotesData = await run('quotes'); } catch(e){ console.log('quotes: ' + e.message.split('\n')[0]); } }
    /* Gathered now, while the site page is still loaded (drawing the slides navigates away from it). */
    let storyData = null, noStories = false;
    try { noStories = JSON.parse(fs.readFileSync(path.join(ROOT, 'build', 'store', 'social-limits.json'), 'utf8')).stories === false; } catch(e){}
    if (!slot && !type && !noStories){ try { const w = await page.evaluate(now => window.FL_SOCIAL.windowOn({now}), now);
      if (w && w.on) storyData = await run('storyToday'); } catch(e){ console.log('story: ' + e.message.split('\n')[0]); } }
    /* The call to action of the turn; "send this to a … fan" names the side Formline gives less chance (its fans have the most to say). */
    const fanOf = () => data.type === 'match' ? `a ${data.pr.p[0] >= data.pr.p[2] ? data.away.team : data.home.team} fan` : null;
    if (NEW) data._cta = ctaOf(date, data.type, fanOf());
    const post = BUILD[data.type](data);
    /* The opening (Seb, 30 Dec 2026): the post's most surprising fact first, the same on X and in the Instagram caption;
       the other openings go in the review issue for Seb to swap in (build/lib/openings.mjs). */
    const O = !OPENINGS ? null : openingsFor(data.type, data, {url:(String(post.xText).match(/https?:\/\/\S+/g) || []).pop() || '',
      listLines:data.type === 'rankings' ? data.top.slice(0, 10).map(r => `${r.rank}. ${fe(r.flag)}${r.team}`) : []});
    if (O){ post.xText = O.x; post.openings = O.list;
      if (O.list[0].length + 2 + post.caption.length <= 2200) post.caption = O.list[0] + '\n\n' + post.caption; }
    if (NEW && data.type !== 'match') post.caption = oneCta(post.caption, data._cta);
    if (NEW && data.type === 'onthisday' && data.mode === 'tiein' && data.next && data.next.pr) post.caption = post.caption.replace('Who takes this one? 👇', tieQuestion(data.next));
    if (NEW && data.type === 'match') post.caption = post.caption.slice(0, 2200);
    const key = date + (slot ? '-' + slot : ''), dir = path.join(out, key); fs.rmSync(dir, {recursive:true, force:true}); fs.mkdirSync(dir, {recursive:true});
    const shoot = async (html, W, H, file, jpg) => {
      const f = path.join(tmp, 'slide.html'); fs.writeFileSync(f, html.replaceAll(host, '../'));
      await page.setViewportSize({width:W, height:H});
      await page.goto(host + '_social_tmp/slide.html', {waitUntil:'networkidle'});
      await page.evaluate(() => document.fonts && document.fonts.ready);
      await page.screenshot({path:path.join(dir, file), type:jpg ? 'jpeg' : 'png', quality:jpg ? 90 : undefined});
    };
    const files = [];
    for (let i = 0; i < post.slides.length; i++){ await shoot(post.slides[i], 1080, 1350, `${i + 1}.jpg`, true); files.push(`${i + 1}.jpg`); }
    await shoot(post.x, 1200, 675, 'x.png', false);
    /* "1 wins" → "1 win" everywhere the counts are filled in (before the text files are written, so every copy agrees). */
    const one = t => String(t).replace(/(^|[^\d.,])1 (win|draw|defeat|meeting|goal)s\b/g, '$11 $2');
    post.caption = one(post.caption); post.xText = one(post.xText);
    fs.writeFileSync(path.join(dir, 'caption.txt'), post.caption + '\n');
    fs.writeFileSync(path.join(dir, 'x.txt'), post.xText + '\n');
    if (post.openings) fs.writeFileSync(path.join(dir, 'openings.txt'), post.openings.map(one).join('\n\n---\n\n') + '\n');
    const quotes = quotesText(quotesData);
    if (quotes) fs.writeFileSync(path.join(dir, 'quotes.txt'), quotes + '\n');
    const alts = (post.alts || []).map(a => one(a).replace(/\s+/g, ' ').trim().slice(0, 1000));
    const who = {match:[data.home && data.home.team, data.away && data.away.team], spotlight:[data.team && data.team.team],
      onthisday:[data.home && data.home.modern, data.away && data.away.modern], rivalry:[data.a && data.a.team, data.b && data.b.team],
      tournament:(data.rows || []).slice(0, 2).map(r => r.team), past:[data.champ && data.champ.name], rankings:[],
      roundup:(data.list || []).slice(0, 2).map(r => r.home), today:data.list && data.list[0] ? [data.list[0].home, data.list[0].away] : []}[data.type] || [];
    const comp = {match:data.comp, spotlight:data.next && data.next.comp, onthisday:data.comp, rivalry:data.next && data.next.comp,
      tournament:(data.name || '').replace(/ \d{4}.*$/, ''), past:data.tournament, rankings:null, roundup:null, today:data.list && data.list[0] ? data.list[0].comp : null}[data.type];
    /* Window days, morning post: an Instagram Story of today's matches. */
    let story = null;
    if (storyData){ await shoot(storyPage(storyData), 1080, 1920, 'story.jpg', true); story = 'story.jpg'; console.log(`Story: ${storyData.n} matches today.`); }
    /* The closing slide, for Instagram only (Bluesky shows the first four slides). */
    const fans = who.filter(Boolean).slice(0, 2), igSlides = files.slice();
    while (alts.length < files.length) alts.push(post.title);
    if (files.length < 10 && NEW){ await shoot(ctaOne(data._cta), 1080, 1350, 'cta.jpg', true); igSlides.push('cta.jpg');
      alts.push(`Formline: every national team, rated every night. ${data._cta}.`); }
    else if (files.length < 10){ await shoot(ctaSlide(fans.length ? `a ${fans.join(' or ')} fan` : 'a football fan'), 1080, 1350, 'cta.jpg', true); igSlides.push('cta.jpg');
      alts.push('Formline: every national team, rated every night. Follow @formline.data for match previews and rankings, and visit formlinedata.com.'); }
    /* The question the bot leaves as the first comment on Instagram. */
    const fl = t => (t && t.emo) || '', vs = (a, b, fa, fb) => `${a} v ${b}${fl(fa) || fl(fb) ? ' ' + fl(fa) + fl(fb) : ''}`;
    const question = {
      match:() => NEW ? questionOf(data.home.team, data.away.team, data.pr.p) : `Who wins ${vs(data.home.team, data.away.team, data.home.flag, data.away.flag)}? Drop your score prediction 👇`,
      spotlight:() => `How far can ${data.team.team} go this year? 👇`,
      onthisday:() => NEW && data.mode === 'tiein' && data.next && data.next.pr ? tieQuestion(data.next) : data.mode === 'tiein' && data.next ? `Who takes ${data.next.home} v ${data.next.away} this time? 👇` : 'Were you watching this one? 👇',
      rivalry:() => `Who wins the next ${data.a.team} v ${data.b.team}? 👇`,
      tournament:() => `Who's your pick to win ${data.short}? 👇`,
      past:() => `Do you remember ${data.tournament} ${data.label}? Who was your player of the tournament? 👇`,
      rankings:() => `Who's too high, who's too low? 👇`,
      roundup:() => 'Which result surprised you most? 👇',
      record:() => 'Which result did nobody see coming this year? 👇',
      windowRecord:() => 'Which result surprised you most this window? 👇',
      today:() => 'Which favourite slips up today? 👇'}[data.type];
    const meta = {date, key, slot, type:data.type, id:data.id, g:data.g, title:post.title, slides:files, igSlides, story, alts, x:'x.png', caption:post.caption, xText:post.xText, openings:(post.openings || []).map(one),
      question:question ? one(question()) : '',
      quotes:quotes || '',
      bskyTags:bskyTags(data.g, who, comp)};
    /* New format: what Seb adds by hand (the location), when the post goes out, and the files for him to post by hand
       from formlinedata.com/today/ (never posted by the bot). extraIds go into used.json (build/social-queue.mjs). */
    if (NEW && !slot){
      meta.format = 'new'; meta.cta = data._cta || '';
      meta.when = new Date(Date.parse(date + 'T14:00:00Z')).toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit', timeZone:'America/Toronto'}).replace(/[\u202f\u00a0]/g, ' ') + ' ET';
      /* Where the post's match is played: a preview's venue; for a post about a coming match (a tie-in, a rivalry), that
         match's venue; else the venue of the match the post is about; none for a table or a tournament. */
      meta.location = data.type === 'match' ? venue(data) : data.next && data.next.city ? venue(data.next) : data.city ? venue(data) : '';
      /* Where the fixture data has no city yet, a sourced note in build/store/social-locations.json fills it in (only then). */
      const fx = data.type === 'match' ? data : data.next;
      if (fx && !fx.city){ try { const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'build', 'store', 'social-locations.json'), 'utf8'));
        const k = [data.g, fx.date, fx.home && fx.home.team || fx.home, fx.away && fx.away.team || fx.away].join('|'), hit = L[k] || L[[data.g, fx.date, fx.away && fx.away.team || fx.away, fx.home && fx.home.team || fx.home].join('|')];
        if (hit && hit.location) meta.location = hit.location; } catch(e){} }
      meta.hand = await handFiles({data, date, dir, shoot, used, resultData, one});
      meta.extraIds = [meta.hand.reel ? 'reel|' + date : '', meta.hand.result ? resultData.id : ''].filter(Boolean);
    }
    fs.writeFileSync(path.join(dir, 'post.json'), JSON.stringify(meta, null, 1) + '\n');
    return meta;
  } finally {
    await browser.close(); srv.close(); fs.rmSync(tmp, {recursive:true, force:true});
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)){
  let used = [], recentTypes = [];
  try { const u = JSON.parse(fs.readFileSync(process.env.SOCIAL_USED || path.join(OUT, 'used.json'), 'utf8')); used = u.ids || []; recentTypes = u.recentTypes || []; } catch(e){}
  let meta = null;
  /* build/store/social-limits.json: with oneADay, the window-day extras (results roundup, evening post) are not made. */
  let limits = {}; try { limits = JSON.parse(fs.readFileSync(path.join(ROOT, 'build', 'store', 'social-limits.json'), 'utf8')); } catch(e){}
  if (process.env.SOCIAL_SLOT && limits.oneADay){ console.log('No extra post: one post a day for now (build/store/social-limits.json).'); if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'title=\n'); process.exit(0); }
  try { meta = await makePost({used, recentTypes}); }
  catch(e){ if (!process.env.SOCIAL_SLOT) throw e; console.log(`No evening post: ${e.message}`); }   // the evening post is a bonus: never fail the run for it
  if (!meta){ if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'title=\n'); process.exit(0); }
  console.log(`Social post for ${meta.key}: ${meta.type}, "${meta.title}" (${meta.slides.length} slide${meta.slides.length === 1 ? '' : 's'})`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `title=${meta.title}\ntype=${meta.type}\n`);
}
