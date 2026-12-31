// Static team pages, so search engines can find "Korea Republic football rating" and the like. The site itself is one
// page whose views are drawn in the browser, which search engines index poorly. Each night this writes:
//   teams/index.html                  every team, men and women, linked
//   teams/<men|women>/<slug>.html     one plain page per team: rating, band, rank, tier, last five results
//   matches/<g>/<date>-<a>-vs-<b>.html one page per upcoming fixture (the prediction) and per scored forecast (prediction
//                                     and result), for searches like "Italy vs France prediction"; matches/index.html lists them
//   h2h/<g>/<a>-vs-<b>.html           every meeting of two teams, all time, for every pair that has met and any pair with a
//                                     fixture coming up; h2h/index.html lists the most-played. Pairs with fewer than INDEX_MIN
//                                     meetings are kept out of the sitemap and marked noindex (too thin for search engines),
//                                     but every team page links to all its opponents.
//   sim/<tournament id>.html          one page per tournament on the Simulator: every team's chances from 10,000 runs.
//                                     The Simulator's Share button links here (?open=1&...), so a shared scenario gets a
//                                     proper link preview; with ?open=1 the page goes straight on to that scenario.
//   records/<g>/<record>.html         all-time records for search: biggest upsets, biggest wins, longest runs, every
//                                     country's best-ever team, and the FIFA method next to Formline; records/index.html
//   records/recaps/<month-year>.html  how Formline's live predictions did in each international window (from
//                                     data/forecasts.json), once a window has RECAP_MIN scored predictions
//   sitemap.xml and robots.txt        when the site's address is known
// Team and match pages point their link preview (og:image) at their own picture in previews/ once build/previews.mjs has
// drawn it, and at og.png until then. What each picture should show goes to PREVIEW_SPECS for previews.mjs to draw.
// The match and head-to-head pages carry no "updated on" date, so a page's file only changes when its content does.
// Each page links to the full interactive team page.   node build/pages.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadModel} from './lib/model.mjs';
import {isResting} from './lib/resting.mjs';
import {siteRoutes} from './lib/routes.mjs';
import {siteBase} from './site-url.mjs';

const ROOT = process.env.FORMLINE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const slugify = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th','st','nd','rd'][n % 10] || 'th');
const GAME = {men:"men's", women:"women's"};
const CSS = `
:root{--bg:#0e2117;--panel:#14291d;--line:#2a4a37;--chalk:#f1f4ec;--body:#d9e2da;--dim:#a7bba9;--amber:#f6b638;--win:#5fcf8a;--loss:#f08a7a}
@media (prefers-color-scheme: light){:root{--bg:#eef3ec;--panel:#fff;--line:#d3ddd2;--chalk:#112619;--body:#26392c;--dim:#4c6253;--amber:#935c00;--win:#1f7a45;--loss:#b3402f}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--body);font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:32px 18px 60px}a{color:var(--amber)}h1{color:var(--chalk);font-size:34px;line-height:1.15;margin:6px 0 4px}
.brand{font-weight:800;color:var(--chalk);text-decoration:none}.big{font-size:44px;font-weight:800;color:var(--amber)}.pm{color:var(--dim);font-size:18px}
.box{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:16px 18px;margin:18px 0}
table{width:100%;border-collapse:collapse}td{padding:7px 4px;border-top:1px solid var(--line);font-size:15px}td.n{text-align:right;white-space:nowrap}
.W{color:var(--win);font-weight:700}.L{color:var(--loss);font-weight:700}.D{color:var(--dim);font-weight:700}.N{color:var(--amber, #f6b638);font-weight:700}.muted{color:var(--dim)}
.btn{display:inline-block;background:var(--amber);color:var(--bg);font-weight:700;padding:10px 16px;border-radius:6px;text-decoration:none}
ul.cols{columns:3 180px;padding-left:18px}
.probs{display:flex;gap:10px;margin:10px 0 6px}.probs div{flex:1;text-align:center;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:10px 4px}
.probs b{display:block;font-size:30px;color:var(--chalk);line-height:1.1}.probs span{font-size:13px;color:var(--dim)}.probs .fav{border-color:var(--amber)}.probs .fav b{color:var(--amber)}
.bar{display:flex;height:10px;border-radius:5px;overflow:hidden;margin:8px 0}.bar .a{background:var(--win)}.bar .d{background:var(--dim)}.bar .b{background:var(--loss)}
.rec{display:flex;justify-content:space-between;text-align:center}.rec b{display:block;font-size:30px;color:var(--chalk)}.rec span{font-size:13px;color:var(--dim)}
h2{color:var(--chalk);font-size:22px;margin:28px 0 8px}td.yr{color:var(--amber);font-weight:700;border-top:0;padding-top:16px}
.src{font-size:13px;color:var(--dim);border-top:1px solid var(--line);margin-top:30px;padding-top:12px}
ul.opp{font-size:15px;line-height:1.7}
:root{--tier-1:#f6b638;--tier-2:#c9d2d9;--tier-3:#d0874a;--tier-4:#8ce6a0;--tier-5:#14a174;--tier-6:#58e9ce;--tier-7:#00a19e;--tier-8:#46e5f8;--tier-9:#009abf;--tier-10:#6ddbff;--tier-11:#418ed4;--tier-12:#a0cdff;--tier-13:#7680d7;--tier-14:#cebeff;--tier-15:#9c73c8}
@media (prefers-color-scheme: light){:root{--tier-1:#c98a12;--tier-2:#8d99a3;--tier-3:#9a5520;--tier-4:#43a65f;--tier-5:#006c3f;--tier-6:#00aa8f;--tier-7:#006b6a;--tier-8:#00a6b9;--tier-9:#00648a;--tier-10:#009bd7;--tier-11:#00579e;--tier-12:#608de4;--tier-13:#4449a1;--tier-14:#907edd;--tier-15:#683b92}}
/* Match pages (round 2): the site's font and header, a scoreboard, then one column. */
body.mp{font-family:'Archivo',system-ui,-apple-system,"Segoe UI",sans-serif}
.mp main{max-width:860px}
.mp-top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:0 0 14px;border-bottom:1px solid var(--line);margin-bottom:18px}
.mp-top .brand{display:inline-flex;align-items:center;gap:8px;font-size:22px;font-stretch:118%}.mp-top .brand svg{width:28px;height:28px;color:var(--chalk)}
.mp-top nav{display:flex;gap:16px;font-size:14.5px;font-weight:600}.mp-top nav a{text-decoration:none}
.mp .box{border-radius:16px;padding:18px 24px}
.mp h2{font-size:18px;font-weight:800;margin:0 0 4px}
.sb{text-align:center}.sb-comp{font-size:13px;color:var(--dim);text-transform:uppercase;letter-spacing:.06em;font-weight:600}
.sb-row{display:grid;grid-template-columns:minmax(0,1fr) 180px minmax(0,1fr);gap:16px;align-items:center}
.sb-flags{margin-top:14px;align-items:end}.sb-flags img{height:40px;width:auto;box-shadow:0 0 0 1px rgba(0,0,0,.14)}
.sb-row > :first-child{justify-self:end;text-align:right}.sb-row > :last-child{justify-self:start;text-align:left}
h1.sb-names{margin:8px 0 2px;font-size:28px;font-weight:800;font-stretch:112%;line-height:1.15}
.sb-names a{color:var(--chalk);text-decoration:none}.sb-names a:hover{color:var(--amber)}
.sb-score{font-size:52px;line-height:1;color:var(--chalk)}.sb-v{font-size:22px;color:var(--dim);font-weight:600}
.sb-info{font-size:13.5px;color:var(--dim)}
.sb-when{margin:12px 0 0;font-size:14.5px}
.sb-verdict{display:inline-block;margin:12px 0 0;padding:7px 14px;border-radius:999px;font-size:14px;font-weight:600}
.sb-verdict.ok{background:rgba(31,122,69,.12);color:var(--win)}.sb-verdict.no{background:rgba(179,64,47,.1);color:var(--loss)}.sb-verdict.even{background:rgba(127,140,130,.14);color:var(--body)}
.meter{display:flex;height:12px;border-radius:6px;overflow:hidden;margin:12px 0 8px}.meter span:nth-child(1){background:var(--win)}.meter span:nth-child(2){background:var(--dim);opacity:.6}.meter span:nth-child(3){background:var(--loss)}
.meter-l{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}.meter-l div{display:flex;flex-direction:column}.meter-l div:nth-child(2){align-items:center;text-align:center}.meter-l div:nth-child(3){align-items:flex-end;text-align:right}
.meter-l b{font-size:26px;line-height:1.2}.meter-l div:nth-child(1) b{color:var(--win)}.meter-l div:nth-child(2) b{color:var(--chalk)}.meter-l div:nth-child(3) b{color:var(--loss)}.meter-l span{font-size:13px;color:var(--dim)}
.cmp{display:grid;grid-template-columns:minmax(0,1fr) 110px minmax(0,1fr);gap:10px 16px;align-items:center;font-size:15px;margin-top:8px}
.cmp > :nth-child(3n+1){justify-self:end;text-align:right}.cmp > :nth-child(3n+2){text-align:center;font-size:13px;color:var(--dim)}.cmp > :nth-child(3n){justify-self:start}
.cmp-t{display:inline-flex;align-items:center;gap:9px;font-weight:700;font-size:17px}.cmp-t img{height:20px;width:auto;box-shadow:0 0 0 1px rgba(0,0,0,.14)}
.cmp-r{font-size:22px;font-weight:800;color:var(--amber)}.cmp-r small{font-size:13px;font-weight:400;color:var(--dim)}
.tchip{display:inline-block;min-width:32px;text-align:center;padding:2px 8px;border-radius:999px;font-size:12.5px;font-weight:700;line-height:1.35;color:#111a14;background:var(--tc)}
@media (prefers-color-scheme: light){.tchip:is(.tp3,.tp5,.tp7,.tp9,.tp11,.tp13,.tp15){color:#fff}.l5 span{color:#fff}}
.l5{display:inline-flex;gap:4px}.l5 span{width:22px;height:22px;border-radius:6px;color:var(--bg);font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
.l5 .W{background:var(--win)}.l5 .D{background:var(--dim)}.l5 .L{background:var(--loss)}
.h2h-n{display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:baseline;margin-top:12px}.h2h-n > :first-child{text-align:right}
.h2h-n b{font-size:26px;color:var(--chalk)}.h2h-n span span{font-size:13px;color:var(--dim)}
.mt{padding:9px 0;border-bottom:1px solid var(--line)}.mt:last-child{border-bottom:0}
.mt-l{display:grid;grid-template-columns:minmax(0,1fr) 56px minmax(0,1fr);gap:8px;align-items:center;font-size:15px}
.mt-l > span{display:flex;align-items:center;gap:8px;min-width:0}.mt-l > span:first-child{justify-content:flex-end;text-align:right}
.mt-l img{height:15px;width:auto;flex:none;box-shadow:0 0 0 1px rgba(0,0,0,.14)}.mt-l .win{font-weight:700;color:var(--chalk)}.mt-l b{text-align:center;color:var(--chalk)}
.mt-s{text-align:center;font-size:12.5px;color:var(--dim);margin-top:2px}
.mp-more{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.mp-more a{font-size:14px;font-weight:600}
.mp-cta{text-align:center}
/* Team and head-to-head pages (round 2, Desktop A / Phone A): a header card with the flag, shirt crest, association badge
   and confederation logo in labelled tiles; key numbers; Trophies; results and opponents. */
.tp-hero{display:flex;flex-direction:column;gap:14px}
.tp-top{display:flex;justify-content:space-between;align-items:center;gap:18px}
.tp-kick{font-size:12.5px;color:var(--dim);text-transform:uppercase;letter-spacing:.06em;font-weight:600}
.tp-id h1{margin:2px 0 0;font-size:40px;font-weight:800;font-stretch:112%;line-height:1.05;display:flex;align-items:center;gap:12px}
.tp-flag-sm{display:none}.tp-flag-sm img{height:28px;width:auto;box-shadow:0 0 0 1px rgba(0,0,0,.14)}
.tp-logos{display:flex;gap:8px;flex:none}
.tp-logo{margin:0;display:flex;flex-direction:column;align-items:center;gap:5px;width:84px}
.tp-slot{height:64px;width:84px;display:flex;align-items:center;justify-content:center;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:6px}
.tp-logo-flag .tp-slot{width:auto;min-width:84px}
.tp-logo-flag{width:auto}
.tp-slot img{max-height:50px;max-width:72px;width:auto;height:auto}.tp-logo-flag img{max-height:48px;max-width:none;height:48px;box-shadow:0 0 0 1px rgba(0,0,0,.14)}
.tp-logo figcaption{font-size:11.5px;color:var(--dim);text-align:center;line-height:1.2;max-width:96px}
.tp-slot a{display:flex;align-items:center;justify-content:center;width:100%;height:100%;text-decoration:none}
.tp-conf-txt{font-weight:800;font-size:13px;color:var(--chalk)}
@media (prefers-color-scheme: dark){.tp-conf{background:#fff;border-radius:6px;padding:3px}}
.badge-missing{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;border:2px dashed var(--line);color:var(--dim);font-weight:700}
.tp-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.tp-stats > div{background:var(--bg);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
.tp-stats > div > span{font-size:12.5px;color:var(--dim)}.tp-stats b{font-size:24px;font-weight:800;color:var(--chalk);line-height:1.25}
.tp-stats b.am{color:var(--amber)}.tp-stats small{font-size:13px;font-weight:600;color:var(--dim)}.tp-stats .tchip{font-size:14px;padding:3px 9px}
.tp-note,.tp-small{margin:0;font-size:13px;color:var(--dim)}.tp-small{margin-top:10px}
.tp-aside{font-size:13px;font-weight:500}
.tr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;padding:9px 0;border-bottom:1px solid var(--line);align-items:start}
.tr-n{color:var(--chalk);font-size:15px}.tr-sub{font-size:13px;color:var(--dim);margin-top:2px}.tr-b{text-align:right}.tr-b b{color:var(--chalk);white-space:nowrap}.tr-b b.up{color:var(--win)}
.tr-more{margin-top:10px}.tr-more summary{cursor:pointer;font-weight:700;color:var(--chalk);font-size:14.5px}
.tp-two{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:16px;align-items:start}.tp-two .box{margin:0}
.tp-two + .box{margin-top:18px}
.rchip{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:5px;font-size:11px;font-weight:700;color:var(--bg);margin-right:6px;vertical-align:-3px}
.rchip.W{background:var(--win)}.rchip.D{background:var(--dim)}.rchip.L{background:var(--loss)}
@media (prefers-color-scheme: light){.rchip{color:#fff}}
.op{display:grid;grid-template-columns:minmax(0,1fr) 160px 86px;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line);text-decoration:none;color:var(--body)}
.op-n{display:flex;align-items:center;gap:8px;min-width:0}.op-n img{height:14px;width:auto;flex:none;box-shadow:0 0 0 1px rgba(0,0,0,.14)}.op-n b{color:var(--chalk);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.op-n .muted{font-size:12.5px}
.op:hover b{color:var(--amber)}
.op-bar{display:flex;height:8px;border-radius:4px;overflow:hidden}.op-bar .a{background:var(--win)}.op-bar .d{background:var(--dim);opacity:.7}.op-bar .b{background:var(--loss)}
.op-r{text-align:right;font-weight:700;color:var(--chalk);font-variant-numeric:tabular-nums;white-space:nowrap}
.sb .h2h-n{grid-template-columns:1fr 1fr 1fr;align-items:start}.sb .h2h-n > *{text-align:center}.sb .h2h-n b{display:block;font-size:34px;line-height:1.15}
.sb .h2h-n > :first-child b{color:var(--win)}.sb .h2h-n > :last-child b{color:var(--loss)}
.tr-more ul.opp{margin:8px 0 0}
.facts{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:18px 0}
.mp .box.fact{margin:0;padding:10px 12px;border-radius:14px;display:flex;flex-direction:column;gap:2px}
.fact span{font-size:12px;color:var(--dim);line-height:1.35}.fact b{font-size:17px;font-weight:800;color:var(--chalk)}
.tp-next{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:14.5px}.tp-next a{font-weight:600}
.dec{margin-top:10px}.dec-h{display:flex;justify-content:space-between;font-size:13px;font-weight:700;color:var(--dim);text-transform:uppercase;letter-spacing:.05em;padding:6px 0;border-bottom:2px solid var(--line)}
.dec-h span:last-child{text-transform:none;font-weight:500}
@media (max-width:640px){
.tp-top{flex-direction:column;align-items:stretch;gap:10px}
.tp-id h1{font-size:28px;gap:10px}.tp-flag-sm{display:inline-flex}
.tp-logo-flag{display:none}.tp-logos{gap:8px}.tp-logo{width:auto}.tp-logo figcaption{display:none}
.tp-slot{height:48px;width:48px;padding:4px;border-radius:9px}.tp-slot img{max-height:38px;max-width:40px}
.tp-stats{grid-template-columns:1fr 1fr}.tp-stats b{font-size:21px}
.tp-two{grid-template-columns:1fr;gap:18px}
.op{grid-template-columns:minmax(0,1fr) 64px 74px;gap:8px}.tp-aside{font-size:12px}
.sb .h2h-n b{font-size:26px}
.facts{grid-template-columns:1fr 1fr}.facts > :last-child:nth-child(odd){grid-column:1 / -1}
.mp main{padding:16px 12px 48px}.mp .box{padding:14px;border-radius:14px}
.mp-top nav a:not(:last-child){display:none}
.sb-row{grid-template-columns:minmax(0,1fr) 96px minmax(0,1fr);gap:6px}.sb-flags img{height:30px}
.sb-row > :first-child, .sb-row > :last-child{justify-self:center;text-align:center}
h1.sb-names{font-size:18px}.sb-score{font-size:38px}.sb-v{font-size:18px}.sb-info{font-size:12px}
.sb-comp{font-size:11.5px}.sb-when{font-size:13px}.sb-verdict{font-size:13px;border-radius:10px}
.meter-l b{font-size:22px}
.cmp{grid-template-columns:minmax(0,1fr) 64px minmax(0,1fr);gap:9px 8px;font-size:14px}.cmp > :nth-child(3n+2){font-size:12px}
.cmp-t{font-size:15px;flex-direction:column;gap:5px}.cmp > :first-child.cmp-t{flex-direction:column-reverse}.cmp-r{font-size:18px}.l5{gap:3px}.l5 span{width:19px;height:19px;font-size:11px}
.mt-l{grid-template-columns:minmax(0,1fr) 44px minmax(0,1fr);font-size:14px}.mt-l > span{overflow:hidden;white-space:nowrap}
.h2h-n{gap:8px}.h2h-n b{font-size:22px}
}
`;
const STYLE = '<link rel="stylesheet" href="../../pages.css">';
const STYLE_UP = '<link rel="stylesheet" href="../pages.css">';
const H2H_MIN = 1;                               // meetings needed for a head-to-head page without a fixture coming up
const INDEX_MIN = 3;                             // meetings needed for a head-to-head page to be offered to search engines
const MATCH_KEEP_DAYS = 120;                     // scored forecasts keep their page this long, then drop out of the sitemap
const pct = x => Math.round(x * 100);
/* Link-preview pictures. A picture is redrawn only when what it shows changes; bump PREVIEW_VERSION when the design
   changes, so every picture is redrawn once. */
export const PREVIEW_VERSION = 1;
export const PREVIEW_SPECS = process.env.PREVIEW_SPECS || path.join(os.tmpdir(), 'formline-preview-specs.json');
export const previewHash = data => crypto.createHash('sha1').update(JSON.stringify([PREVIEW_VERSION, data])).digest('hex').slice(0, 10);
const ogImage = o => !o.base ? '' : `<meta property="og:type" content="website">${o.url ? `<meta property="og:url" content="${o.url}">` : ''}
<meta property="og:image" content="${o.base}${o.image || 'og.png'}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">${o.imageAlt ? `<meta property="og:image:alt" content="${esc(o.imageAlt)}">` : ''}
<meta name="twitter:card" content="summary_large_image">`;
const dayName = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
/* Short months as the site writes them (Sep, not the "Sept" some date libraries give). */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDay = d => { const t = new Date(d + 'T12:00:00Z'); return t.getUTCDate() + ' ' + MON[t.getUTCMonth()] + ' ' + t.getUTCFullYear(); };
const beacon = tok => tok ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${esc(tok)}"}'></script>` : '';
const SOURCES = `<p class="src">Results from the open archives maintained by Mart J&uuml;risoo (CC0), with recent results and fixtures from
API-Football and some venues from Wikipedia (CC BY-SA 4.0). Penalty shoot-outs count as wins. Every source is listed on
<a href="../../sources">Sources &amp; thanks</a>.</p>`;
function head(o){
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
${o.base ? `<link rel="canonical" href="${o.base}${o.path}">` : ''}${o.noindex ? '\n<meta name="robots" content="noindex">' : ''}
<meta property="og:title" content="${esc(o.ogTitle || o.title)}"><meta property="og:description" content="${esc(o.desc)}">
${ogImage({base:o.base, url:o.base ? o.base + o.path : '', image:o.image, imageAlt:o.imageAlt})}
${o.mp ? '<link rel="stylesheet" href="../../vendor/fonts.css">' : ''}${STYLE}${beacon(o.analytics)}</head><body${o.mp ? ' class="mp"' : ''}><main>
${o.mp ? `<header class="mp-top"><a class="brand" href="../../index.html" aria-label="Formline, home">${LOGO}Formline</a><nav aria-label="Formline"><a href="../../rankings">Rankings</a><a href="../../fixtures">Fixtures</a><a href="../../index.html">Open the full site &rarr;</a></nav></header>` : '<a class="brand" href="../../index.html">Formline</a>'}`;
}

/* A plain team page (round 2, Desktop A / Phone A, Seb 5 Dec 2026): the site's header; a header card with the name and,
   as on the full site, the flag, shirt crest, association badge and confederation logo in labelled tiles (on a phone the
   flag sits beside the name and the three marks become a row of icons); the key numbers; Trophies; the last five results
   and the next matches; the most-played opponents. extra: matches, rivals, all; meta.marks from model.badges, meta.troph
   from model.trophies, meta.flag(name) today's flag, meta.flagAt(name, date), meta.compName. */
const badgeTag = (b, alt, cls) => b ? `<img class="${cls || 'tp-mark'}" src="../../badges/${b.file}" alt="${esc(alt)}" title="${esc(b.label)}">`
  : `<span class="badge-missing" role="img" title="${esc(alt)} not found" aria-label="${esc(alt)} not found">?</span>`;
const bigFlag = (f, h) => f && !f.blur ? `<img src="${flagUrl(f.file, 48)}" srcset="${flagUrl(f.file, 240)} 2x" alt="" width="${Math.round(h * (f.ar || 1.5))}" height="${h}">` : '';
/* A finished match in one line: the winner left of the score, a draw in the order given; each side with its flag of that day. */
const resultLine = (l, lf, r, rf, mid, draw, sub) => `<div class="mt"><div class="mt-l"><span class="${draw ? '' : 'win'}">${l}${lf}</span><b>${mid}</b><span>${rf}${r}</span></div><div class="mt-s">${sub}</div></div>`;
function trophyWhen(w){
  if (!w) return '';
  const runs = list => list.map(g => g.eds.map(x => `<a href="../../index.html${esc(x.href)}">${esc(x.label)}</a>${x.shared ? ' (shared)' : ''}`).join(', ') + (g.as ? ` <span class="muted">as ${esc(g.as)}</span>` : '')).join('; ');
  return w.all ? runs(w.all) : `first ${runs(w.first)}; most recently ${runs(w.recent)}`;
}
const trophyRows = list => list.map(L => `<div class="tr"><div><b class="tr-n">${esc(L.name)}</b><div class="tr-sub">${L.apps} appearance${L.apps === 1 ? '' : 's'}${L.when ? ' &middot; ' + trophyWhen(L.when) : ''}</div></div>
<div class="tr-b">${L.best ? `<b class="${L.titles ? 'up' : ''}">${esc(L.best)}</b>` : '<span class="muted">&ndash;</span>'}${L.sub ? `<div class="tr-sub">${esc(L.sub)}</div>` : ''}</div></div>`).join('');
function teamPage(g, r, meta, href, extra){
  extra = extra || {matches:[], rivals:[]};
  const rankTxt = r.rank ? `ranked ${ord(r.rank)} in the world` : 'not ranked yet (too few recent matches)';   // no team count (Seb, 30 Dec 2026: say every/all)
  const desc = `${r.team} ${GAME[g]} national football team: rated ${r.rating} and ${rankTxt} in the Formline ratings, as of ${meta.asOf}.`;
  const G = GAME[g][0].toUpperCase() + GAME[g].slice(1), M = meta.marks || {}, C = M.conf, T = meta.troph;
  const flag = meta.flag ? meta.flag(r.team) : null, fAt = (n, d) => flagTag(meta.flagAt ? meta.flagAt(n, d) : null);
  const tile = (cls, body, cap) => `<figure class="tp-logo${cls}"><div class="tp-slot">${body}</div><figcaption>${cap}</figcaption></figure>`;
  const confTile = !C ? '' : tile('', `<a href="../../confederations?cx=${C.code}" title="${esc(C.full)}">${C.logo ? `<img class="tp-mark tp-conf" src="../../badges/${C.logo.file}" alt="${esc(C.name)} logo">` : `<span class="tp-conf-txt">${esc(C.name)}</span>`}</a>`, esc(C.name));
  const res = x => x.gf > x.ga ? 'W' : x.gf < x.ga ? 'L' : 'D';
  const last = r.last.slice().reverse().map(x => { const o = res(x), d = shortDay(x.date), comp = meta.compName ? meta.compName(x.comp) : x.comp;
    const me = [esc(r.team), fAt(r.team, x.date), x.gf], op = [esc(x.opp), fAt(x.opp, x.date), x.ga], [L, R] = o === 'L' ? [op, me] : [me, op];
    return resultLine(L[0], L[1], R[0], R[1], L[2] + '–' + R[2], o === 'D', `<span class="rchip ${o}">${o}</span>${d} &middot; ${esc(comp)}`); }).join('');
  const next = extra.matches.length ? extra.matches.map(x => `<div class="mt"><div class="mt-l"><span>${esc(x.home)}${flagTag(meta.flag ? meta.flag(x.home) : null)}</span><b>v</b><span>${flagTag(meta.flag ? meta.flag(x.away) : null)}${esc(x.away)}</span></div>
<div class="mt-s"><a href="../../matches/${g}/${x.slug}.html">${shortDay(x.day || x.date)} &middot; ${esc(x.comp)} &middot; prediction &rarr;</a></div></div>`).join('')
    : `<p style="margin:8px 0 0">No match on the calendar yet. Each one gets its own page with Formline’s prediction once it is announced.</p>`;
  const opp = extra.rivals.map(x => `<a class="op" href="../../h2h/${g}/${x.slug}.html"><span class="op-n">${flagTag(meta.flag ? meta.flag(x.opp) : null)}<b>${esc(x.opp)}</b><span class="muted">${x.n}</span></span>
<span class="op-bar" aria-hidden="true"><span class="a" style="width:${x.w / x.n * 100}%"></span><span class="d" style="width:${x.d / x.n * 100}%"></span><span class="b" style="width:${x.l / x.n * 100}%"></span></span><span class="op-r">${x.w}–${x.d}–${x.l}</span></a>`).join('');
  return head({title:`${r.team} ${GAME[g]} football rating – Formline`, desc, base:meta.base, path:`teams/${g}/${slugify(r.team)}.html`, analytics:meta.analytics,
      image:meta.image, imageAlt:meta.imageAlt, ogTitle:`${r.team} – ${GAME[g]} rating ${r.rating}`, mp:true}) + `
<section class="box tp-hero" aria-label="${esc(r.team)}">
<div class="tp-top">
<div class="tp-id"><div class="tp-kick">${G} national team${C ? ' &middot; ' + esc(C.name) : ''}</div>
<h1><span class="tp-flag-sm" aria-hidden="true">${bigFlag(flag, 28)}</span>${esc(r.team)}</h1></div>
<div class="tp-logos" role="group" aria-label="Flag and badges">
${tile(' tp-logo-flag', bigFlag(flag, 48), 'Flag')}
${tile('', badgeTag(M.crest, r.team + ' shirt crest'), 'Shirt crest')}
${tile('', badgeTag(M.fa, r.team + ' association badge'), 'Association')}
${confTile}
</div></div>
<div class="tp-stats">
<div><span>Rating</span><b class="am">${r.rating} <small>&plusmn;${r.band}</small></b></div>
<div><span>Rank</span><b>${r.rank ? `${ord(r.rank)} <small>in the world</small>` : '<small>not ranked yet</small>'}</b></div>
<div><span>Tier</span><b>${tierChip(r.tier)}</b></div>
<div><span>Last five</span><b>${lastFive(r)}</b></div>
</div>
<p class="tp-note">Ratings as of ${/^\d{4}-\d\d-\d\d$/.test(meta.asOf) ? shortDay(meta.asOf) : meta.asOf}, from the last 12 years of results. ${r.rank ? '' : 'Not ranked yet: the model has seen too few recent matches. '}The model is about 95% sure ${esc(r.team)}’s true strength lies between ${r.rating - r.band} and ${r.rating + r.band}.</p>
</section>
${T && (T.main.length || T.more.length) ? `<section class="box"><div class="mp-more"><h2>Trophies</h2><span class="muted tp-aside">${T.titles ? `${T.titles} title${T.titles === 1 ? '' : 's'} in ${T.comps} competition${T.comps === 1 ? '' : 's'}` : 'no titles yet'}</span></div>
${trophyRows(T.main)}
${T.more.length ? `<details class="tr-more"${T.main.length ? '' : ' open'}><summary>${T.more.length} more competition${T.more.length === 1 ? '' : 's'} <span class="muted">${T.moreTitles ? `${T.moreTitles} title${T.moreTitles === 1 ? '' : 's'} &middot; ` : ''}invitational cups, friendly series and others</span></summary>${trophyRows(T.more)}</details>` : ''}
<p class="tp-small">Finals only, all time. Shared titles count for each side, as the record books give them. Qualifying is not counted, nor the regional games (the Asian Games and the like), where the site has only some of the matches. A name after a year is the one the team played under then.</p>
</section>` : ''}
<div class="tp-two">
${r.last.length ? `<section class="box"><h2>Last ${r.last.length === 5 ? 'five' : r.last.length} result${r.last.length === 1 ? '' : 's'}</h2>${last}</section>` : ''}
<section class="box"><h2>Next matches</h2>${next}${r.drawn.length ? `<p class="tp-small">Drawn into: ${r.drawn.map(esc).join(', ')}.</p>` : ''}
<p style="margin:8px 0 0"><a href="../../fixtures${g === 'women' ? '?g=women' : ''}">Every upcoming match &rarr;</a></p></section>
</div>
${opp ? `<section class="box"><div class="mp-more"><h2>Most-played opponents</h2><span class="muted tp-aside">${esc(r.team)}’s wins, draws, defeats</span></div>
${opp}
${extra.all && extra.all.length > extra.rivals.length ? `<details class="tr-more"><summary>Every opponent (${extra.all.length})</summary>
<ul class="cols opp">${extra.all.map(x => `<li><a href="../../h2h/${g}/${x.slug}.html">${esc(x.opp)}</a> <span class="muted">${x.w}–${x.d}–${x.l}</span></li>`).join('')}</ul></details>` : ''}
</section>` : ''}
<p class="mp-cta"><a class="btn" href="${href}">Open the full team page</a></p>
<p class="muted">Every rating, chart and prediction on <a href="../../index.html">Formline</a> is worked out from open match data. <a href="../index.html">All teams</a></p>
${SOURCES}
</main></body></html>
`;
}

/* A plain page for an unofficial side (Seb, 28 Dec 2026), so search engines find them as they find the FIFA members:
   the header card with the flag, the shirt crest and, where a FIFA member shows its confederation, the bodies the side
   belongs to (ConIFA, WUFA, the Island Games, the N.F.-Board); its rating and band, rated one way and never ranked; its
   last five results. r from model.unofficial; meta.marks from model.badges (crest only), meta.flag, meta.flagAt. */
const andList = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
function unoffPage(g, r, meta, href){
  const G = GAME[g][0].toUpperCase() + GAME[g].slice(1), M = meta.marks || {};
  const flag = meta.flag ? meta.flag(r.team) : null, fAt = (n, d) => flagTag(meta.flagAt ? meta.flagAt(n, d) : null);
  const tile = (cls, body, cap) => `<figure class="tp-logo${cls}"><div class="tp-slot">${body}</div><figcaption>${cap}</figcaption></figure>`;
  const bodyTiles = r.bodies.map(b => tile('', `<span title="${esc(b.full + (b.former ? ' (former member)' : ''))}">${b.logo ? `<img class="tp-mark tp-conf" src="../../badges/${b.logo.file}" alt="${esc(b.name)} logo">` : `<span class="tp-conf-txt">${esc(b.name)}</span>`}</span>`,
    esc(b.name) + (b.former ? ' (former)' : ''))).join('\n');
  const nm = b => `the ${b.full}${b.name !== b.full && !/Island Games/.test(b.name) ? ' (' + b.name + ')' : ''}`;
  const now = r.bodies.filter(b => !b.former).map(nm), was = r.bodies.filter(b => b.former).map(nm);
  const member = [now.length ? `a member of ${andList(now)}` : '', was.length ? `a former member of ${andList(was)}` : ''].filter(Boolean).join(' and ');
  const yrs = r.allTime ? 'all its matches' : 'the last 12 years of results';
  const desc = `${r.team} ${GAME[g]} football team, an unofficial side${member ? ' (' + member + ')' : ''}: rated ${Math.round(r.rating)} in the Formline ratings from ${yrs}, as of ${meta.asOf}.`;
  const res = x => x.gf > x.ga ? 'W' : x.gf < x.ga ? 'L' : 'D';
  const last = r.last.slice().reverse().map(x => { const o = res(x), d = shortDay(x.date), comp = meta.compName ? meta.compName(x.comp) : x.comp;
    const me = [esc(r.team), fAt(r.team, x.date), x.gf], op = [esc(x.opp), fAt(x.opp, x.date), x.ga], [L, R] = o === 'L' ? [op, me] : [me, op];
    return resultLine(L[0], L[1], R[0], R[1], L[2] + '–' + R[2], o === 'D', `<span class="rchip ${o}">${o}</span>${d} &middot; ${esc(comp)}`); }).join('');
  return head({title:`${r.team} ${GAME[g]} football team rating – Formline`, desc, base:meta.base, path:`teams/${g}/${meta.slug}.html`, analytics:meta.analytics,
      image:meta.image, imageAlt:meta.imageAlt, ogTitle:`${r.team} – ${GAME[g]} unofficial side, rated ${Math.round(r.rating)}`, mp:true}) + `
<section class="box tp-hero" aria-label="${esc(r.team)}">
<div class="tp-top">
<div class="tp-id"><div class="tp-kick">${G} unofficial side${r.geoName ? ' &middot; ' + esc(r.geoName) + ' area' : ''}</div>
<h1><span class="tp-flag-sm" aria-hidden="true">${bigFlag(flag, 28)}</span>${esc(r.team)}</h1></div>
<div class="tp-logos" role="group" aria-label="Flag and badges">
${tile(' tp-logo-flag', bigFlag(flag, 48), 'Flag')}
${tile('', badgeTag(M.crest, r.team + ' shirt crest'), 'Shirt crest')}
${bodyTiles}
</div></div>
<div class="tp-stats">
<div><span>Rating</span><b class="am">${Math.round(r.rating)} <small>&plusmn;${r.band}</small></b></div>
<div><span>Rank</span><b><small>not ranked (unofficial)</small></b></div>
<div><span>Matches</span><b>${r.mp} <small>${r.allTime ? 'all time' : 'in 12 years'}</small></b></div>
<div><span>Last five</span><b>${lastFive(r)}</b></div>
</div>
<p class="tp-note">${esc(r.team)} is not a member of FIFA${member ? `; it is ${esc(member)}` : ''}. Its rating counts its matches against FIFA members and other unofficial sides, but never moves a FIFA member’s rating, and it is listed under the ${r.geoName ? esc(r.geoName) + ' ' : ''}table without a rank. ${r.allTime ? `It has played no match in the last 12 years, so this rating is from all its matches, the first in ${r.first.slice(0, 4)}. ` : `Ratings as of ${/^\d{4}-\d\d-\d\d$/.test(meta.asOf) ? shortDay(meta.asOf) : meta.asOf}, from the last 12 years of results. `}${r.island ? 'Its group of sides has no match against a FIFA member in that time, so its rating can be compared only within the group. ' : ''}The model is about 95% sure ${esc(r.team)}’s true level is within ${r.band} points either side.</p>
</section>
${r.last.length ? `<section class="box"><h2>Last ${r.last.length === 5 ? 'five' : r.last.length} result${r.last.length === 1 ? '' : 's'}</h2>${last}
<p class="tp-small">${r.mpAll} match${r.mpAll === 1 ? '' : 'es'} in all${r.first ? `, the first in ${r.first.slice(0, 4)}` : ''}.</p></section>` : ''}
<p class="mp-cta"><a class="btn" href="${href}">Open the full team page</a></p>
<p class="muted">Every rating, chart and prediction on <a href="../../index.html">Formline</a> is worked out from open match data. <a href="../index.html">All teams</a></p>
${SOURCES}
</main></body></html>
`;
}

const venuePlain = x => x.city ? x.city + (x.country && x.country !== x.city ? ', ' + x.country : '') : (x.country && x.venue !== 'assumed' ? x.country : '');
const venueTxt = x => esc(venuePlain(x));
const h2hHref = (g, a, b) => `../../index.html#/h2h/${encodeURIComponent(a)}/${encodeURIComponent(b)}?ha=1${g === 'women' ? '&g=women' : ''}`;
const recordBox = (a, b, w, d, l, ga, gb, n, extra) => `<div class="rec"><div><b>${w}</b><span>${esc(a)} win${w === 1 ? '' : 's'}</span></div>
<div><b>${d}</b><span>draw${d === 1 ? '' : 's'}</span></div><div><b>${l}</b><span>${esc(b)} win${l === 1 ? '' : 's'}</span></div></div>
<div class="bar"><span class="a" style="width:${w / n * 100}%"></span><span class="d" style="width:${d / n * 100}%"></span><span class="b" style="width:${l / n * 100}%"></span></div>
<p class="muted" style="margin:0">Goals: ${esc(a)} ${ga}, ${esc(b)} ${gb} · ${n} meeting${n === 1 ? '' : 's'}${extra || ''}</p>`;
const scoreLine = x => `${esc(x.home)} ${x.hs}–${x.as} ${esc(x.away)}${x.pen ? ' <span class="muted">(pens)</span>' : ''}`;
const winnerOf = (x, a, b) => x.r > 0 ? a : x.r < 0 ? b : null;
/* A result awarded afterwards, an abandoned match, or one awarded without being played, in the site's own words. */
const given = x => x.award && x.award.to ? `awarded ${x.award.score} to ${esc(x.award.to)}` : '';
const awardNote = x => x.dis ? `Not counted: records disagree. ${esc(x.dis.charAt(0).toUpperCase() + x.dis.slice(1))}.` : x.wo ? `Not played; ${given(x)}. Not rated` : x.ab ? `Abandoned at this score${given(x) ? '; later ' + given(x) : ''}. Not rated`
  : given(x) ? `The score on the pitch; later ${given(x)}` : '';
/* A meeting in a sentence: the score, or for a match never played, who it was awarded to. */
const meetLine = x => x.wo ? `${x.home} v ${x.away}, not played and awarded to ${x.award.to}` : `${x.home} ${x.hs}–${x.as} ${x.away}`;

/* One head-to-head page (round 2, Desktop A / Phone A, Seb 5 Dec 2026): the rivalry as a scoreboard (both flags, the
   record, the goals), five key facts, the next meeting, then every meeting by decade, latest first, the winner left of
   the score and each side with the flag it flew that day. P is a pair from model.pairs, with a and b the current
   names of P.k1 and P.k2; meta.flag(name) today's flag, meta.flagAt(name, date), meta.keyOf(name). */
function h2hPage(g, P, a, b, meta){
  /* The meetings counted, oldest first: the played ones and any awarded without being played. Abandoned matches are
     listed among the results below and counted nowhere. */
  const n = P.n, un = P.un || [], counted = P.meets.concat(un.filter(x => x.wo)).sort((x, y) => x.date.localeCompare(y.date));
  const first = counted[0], last = counted[n - 1];
  const extra = (P.nWo ? ` · ${P.nWo} awarded without being played` : '') + (P.nAb ? ` · ${P.nAb} abandoned, not counted` : '') +
    (P.nDis ? ` · ${P.nDis} not counted, records disagree` : '');
  const big = side => { let best = null; for (const x of P.meets){ const mg = side * (x.s1 - x.s2); if (mg > 0 && (!best || mg > best.mg)) best = {mg, x}; } return best; };
  const bA = big(1), bB = big(-1);
  const lead = P.w1 > P.w2 ? `${a} lead ${P.w1}–${P.w2}` : P.w2 > P.w1 ? `${b} lead ${P.w2}–${P.w1}` : `level at ${P.w1} wins each`;
  const desc = n === 1 ? `${a} and ${b} have met once (${GAME[g]} national teams): ${meetLine(first)} on ${shortDay(first.date)}.`
    : `${a} v ${b} head to head: ${n} ${GAME[g]} internationals since ${first.date.slice(0, 4)}. ${a} ${P.w1} wins, ${P.d} draws, ${b} ${P.w2} wins. Every result, with competition and venue.`;
  const G = GAME[g][0].toUpperCase() + GAME[g].slice(1);
  const tl = (name, slug) => slug ? `<a href="../../teams/${g}/${slug}.html">${esc(name)}</a>` : esc(name);
  const fl = name => meta.flag ? meta.flag(name) : null, fAt = (nm, d) => flagTag(meta.flagAt ? meta.flagAt(nm, d) : null);
  const homeIsA = x => meta.keyOf ? meta.keyOf(x.home) === P.k1 : x.s1 === x.hs;
  /* one meeting: the winner left (a shoot-out winner or the side it was awarded to as well); a draw or an abandoned match in the order played */
  const line = x => {
    const hA = homeIsA(x), homeWon = x.r !== 0 && (x.r > 0) === hA, draw = x.r === 0 || x.ab;
    const L = draw || homeWon ? 'home' : 'away', R = L === 'home' ? 'away' : 'home';
    const sL = L === 'home' ? x.hs : x.as, sR = L === 'home' ? x.as : x.hs, v = venueTxt(x), note = awardNote(x);
    const mid = x.wo ? 'v' : `${sL}–${sR}`;
    const sub = `${x.when ? esc(x.when) : shortDay(x.date)} &middot; ${esc(x.tournament)}${v ? ' &middot; ' + v : ''}${x.neutral ? ' (neutral)' : ''}${x.pen ? ` &middot; ${esc(x[L])} won on penalties` : ''}${note ? `<br>${note}` : ''}`;
    return resultLine(esc(x[L]), fAt(x[L], x.date), esc(x[R]), fAt(x[R], x.date), mid, draw, sub);
  };
  const all = P.meets.concat(un).sort((x, y) => y.date.localeCompare(x.date));
  const decs = []; for (const x of all){ const dc = x.date.slice(0, 3) + '0s'; let D = decs[decs.length - 1]; if (!D || D.dc !== dc){ D = {dc, list:[]}; decs.push(D); } D.list.push(x); }
  const decN = list => { const ab = list.filter(x => x.ab).length, dis = list.filter(x => x.dis).length, k = list.length - ab - dis;
    return `${k} meeting${k === 1 ? '' : 's'}${ab ? `, ${ab} abandoned` : ''}${dis ? `, ${dis} not counted` : ''}`; };
  const rows = decs.map(D => `<div class="dec"><div class="dec-h"><span>${D.dc}</span><span>${decN(D.list)}</span></div>${D.list.map(line).join('')}</div>`).join('');
  const sc = x => x.wo ? `${esc(x.home)} v ${esc(x.away)}` : `${esc(x.home)} ${x.hs}–${x.as} ${esc(x.away)}`;
  const facts = [
    n > 1 ? ['First meeting', shortDay(first.date), `${sc(first)}, ${esc(first.tournament)}${first.city && !first.wo ? ', ' + esc(first.city) : ''}`] : null,
    n > 1 ? ['Latest', shortDay(last.date), `${sc(last)}, ${esc(last.tournament)}${last.city && !last.wo ? ', ' + esc(last.city) : ''}`] : null,
    bA ? [`${esc(a)}’s biggest win`, `${Math.max(bA.x.hs, bA.x.as)}–${Math.min(bA.x.hs, bA.x.as)}`, `${sc(bA.x)}, ${bA.x.date.slice(0, 4)}`] : null,
    bB ? [`${esc(b)}’s biggest win`, `${Math.max(bB.x.hs, bB.x.as)}–${Math.min(bB.x.hs, bB.x.as)}`, `${sc(bB.x)}, ${bB.x.date.slice(0, 4)}`] : null,
    n > 1 ? ['Competitive', `${P.comp} of ${n}`, n - P.comp ? `${n - P.comp} friendl${n - P.comp === 1 ? 'y' : 'ies'}` : 'no friendlies'] : null
  ].filter(Boolean).map(([k, v, s]) => `<div class="box fact"><span>${k}</span><b>${v}</b><span>${s}</span></div>`).join('');
  const next = meta.next ? `<section class="box tp-next"><span><b>Next meeting:</b> ${esc(meta.next.home)} v ${esc(meta.next.away)}, ${shortDay(meta.next.day || meta.next.date)} <span class="muted">&middot; ${esc(meta.next.comp)}</span></span>
<a href="../../matches/${g}/${meta.next.slug}.html">Formline’s prediction &rarr;</a></section>` : '';
  return head({title:`${a} vs ${b} head to head: ${n === 1 ? 'the only meeting' : `all ${n} results`} | Formline`,
      ogTitle:`${a} v ${b}: ${n === 1 ? 'one meeting' : lead}`, desc, base:meta.base, path:`h2h/${g}/${meta.slug}.html`, analytics:meta.analytics,
      noindex:n < INDEX_MIN && !meta.next, mp:true}) + `
<section class="box sb" aria-label="The rivalry">
<div class="sb-comp">Head to head &middot; ${G} national teams</div>
<div class="sb-row sb-flags" aria-hidden="true"><span>${flagTag(fl(a), true)}</span><span></span><span>${flagTag(fl(b), true)}</span></div>
<h1 class="sb-row sb-names"><span>${tl(a, meta.slugA)}</span><span class="sb-v">v</span><span>${tl(b, meta.slugB)}</span></h1>
<p class="sb-when">${n === 1 ? `${esc(a)} and ${esc(b)} have met once.` : `${esc(a)} and ${esc(b)} have met ${n} times since ${first.date.slice(0, 4)}: ${esc(lead)}.`}</p>
<div class="h2h-n"><span><b>${P.w1}</b> <span>${esc(a)} win${P.w1 === 1 ? '' : 's'}</span></span><span><b>${P.d}</b> <span>draw${P.d === 1 ? '' : 's'}</span></span><span><b>${P.w2}</b> <span>${esc(b)} win${P.w2 === 1 ? '' : 's'}</span></span></div>
<div class="bar"><span class="a" style="width:${P.w1 / n * 100}%"></span><span class="d" style="width:${P.d / n * 100}%"></span><span class="b" style="width:${P.w2 / n * 100}%"></span></div>
<p class="muted" style="margin:0;font-size:13px">Goals: ${esc(a)} ${P.g1}, ${esc(b)} ${P.g2} &middot; ${n} meeting${n === 1 ? '' : 's'}${extra}</p>
</section>
${facts ? `<div class="facts">${facts}</div>` : ''}
${next}
${isResting('h2h') ? '' : `<p class="mp-cta"><a class="btn" href="${h2hHref(g, a, b)}">Compare their ratings over time</a></p>`}
<section class="box"><h2>Every meeting <span class="muted tp-aside">latest first, the winner on the left</span></h2>
${rows}
</section>
<p class="muted" style="margin-top:20px;text-align:center">${tl(a, meta.slugA)} &middot; ${tl(b, meta.slugB)} &middot; <a href="../index.html">More head-to-heads</a></p>
${SOURCES}
</main></body></html>
`;
}

/* One match page: an upcoming fixture with the prediction, or a played one with the prediction and the result. */
/* A match page (round 2, Desktop A / Phone A): the site's header, a scoreboard with both flags, the prediction as one
   bar, the two teams side by side with their flags, and the head to head with past meetings lined up (winner on the
   left of the score, each team with the flag it flew that day). */
const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 26.5 10.5 21 17 24.5 29 12.5V3.5L17 15 10.5 12 3 18Z" fill="currentColor" opacity=".2"/><path d="M3 22.5 10.5 16.5 17 19.8 29 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29" cy="8" r="3" fill="var(--amber)"/></svg>';
const flagUrl = (f, h) => `../../flags/h${h}/${f}.webp`;
const flagTag = (f, big) => f && !f.blur ? (big ? `<img src="${flagUrl(f.file, 48)}" srcset="${flagUrl(f.file, 240)} 2x" alt="" width="${Math.round(40 * (f.ar || 1.5))}" height="40">`
  : `<img src="${flagUrl(f.file, 16)}" srcset="${flagUrl(f.file, 32)} 2x, ${flagUrl(f.file, 48)} 3x" alt="" width="${Math.round(15 * (f.ar || 1.5))}" height="15">`) : '';
const TIER_N = 15, tierIdx = n => n <= TIER_N ? n : 4 + (n - 4) % (TIER_N - 3);
const tierChip = n => n ? `<span class="tchip tp${tierIdx(n)}" style="--tc:var(--tier-${tierIdx(n)})">T${n}</span>` : '<span class="muted">not ranked</span>';
const lastFive = r => r && r.last.length ? `<span class="l5">${r.last.slice().reverse().map(x => { const o = x.gf > x.ga ? 'W' : x.gf < x.ga ? 'L' : 'D';
  return `<span class="${o}" title="${esc(shortDay(x.date))}: ${x.gf}–${x.ga} v ${esc(x.opp)}">${o}</span>`; }).join('')}</span>` : '<span class="muted">none</span>';
function matchPage(g, x, meta){
  const [ph, pd, pa] = x.p.map(pct), played = !!x.result;
  const fav = x.p.indexOf(Math.max(...x.p)), when = dayName(x.day || x.date);
  const ko = x.kickoff ? new Date(x.kickoff).toISOString().slice(11, 16) + ' UTC' : '';
  const v = venueTxt(x);
  const res = played ? `${x.home} ${x.result[0]}–${x.result[1]} ${x.away}` : '';
  const title = played ? `${res}: result and prediction, ${shortDay(x.day || x.date)} | Formline` : `${x.home} vs ${x.away} prediction, ${shortDay(x.day || x.date)} | Formline`;
  const P = meta.pair, flip = P && P.k1 !== meta.keyH;
  const rec = P ? (flip ? {w:P.w2, l:P.w1, gh:P.g2, ga:P.g1} : {w:P.w1, l:P.w2, gh:P.g1, ga:P.g2}) : null;
  const h2hTxt = P ? ` Head to head: ${x.home} ${rec.w} wins, ${P.d} draws, ${x.away} ${rec.l} wins.` : ` Their first meeting on record.`;
  const desc = `${x.home} v ${x.away}, ${x.comp}, ${when}. ${played ? `Result ${x.result[0]}–${x.result[1]}. Formline's prediction was` : `Formline's prediction:`} ${x.home} ${ph}%, draw ${pd}%, ${x.away} ${pa}%.${h2hTxt}`;
  const G = GAME[g][0].toUpperCase() + GAME[g].slice(1);
  const tl = (name, slug) => slug ? `<a href="../../teams/${g}/${slug}.html">${esc(name)}</a>` : esc(name);
  const o = played ? (x.result[0] > x.result[1] ? 0 : x.result[0] < x.result[1] ? 2 : 1) : null;
  const verdict = played ? (o === fav ? ['ok', '&#10003; The result Formline had as most likely']
      : o === 1 && Math.max(x.p[0], x.p[2]) < 0.40 ? ['even', 'Formline had this as a toss-up, with neither side given 40%, and it ended level']
      : ['no', `Formline had ${['a ' + esc(x.home) + ' win', 'a draw', 'a ' + esc(x.away) + ' win'][fav]} as most likely, so this one went against the prediction`]) : null;
  const rh = meta.rh, ra = meta.ra;
  const info = r => r ? `${r.rating} &middot; ${r.rank ? ord(r.rank) : 'not ranked'}` : '';
  const likelyLbl = (() => { const m = /^(\d+)\D+(\d+)$/.exec(String(x.likely || '')); return !m || (+m[1] > +m[2] ? 0 : +m[1] === +m[2] ? 1 : 2) === fav ? 'Predicted score' : 'Likeliest single score'; })();
  /* Past meetings, latest first: the winner left of the score (a shoot-out winner too), a draw in the order played. */
  const meetLine = m => {
    const homeIsK1 = meta.keyOf ? meta.keyOf(m.home) === P.k1 : m.s1 === m.hs;
    const homeWon = m.r !== 0 && (m.r > 0) === homeIsK1, draw = m.r === 0;
    const left = draw || homeWon ? 'home' : 'away', right = left === 'home' ? 'away' : 'home';
    const sL = left === 'home' ? m.hs : m.as, sR = left === 'home' ? m.as : m.hs;
    const f = side => flagTag(meta.flagAt ? meta.flagAt(m[side], m.date) : null);
    return `<div class="mt"><div class="mt-l"><span class="${draw ? '' : 'win'}">${esc(m[left])}${f(left)}</span><b>${sL}–${sR}</b><span>${f(right)}${esc(m[right])}</span></div>` +
      `<div class="mt-s">${shortDay(m.date)} &middot; ${esc(m.tournament)}${m.pen ? ' &middot; ' + esc(m[left]) + ' won on penalties' : ''}</div></div>`; };
  const recent = P ? P.meets.slice(-5).reverse().map(meetLine).join('') : '';
  return head({title, desc, base:meta.base, path:`matches/${g}/${meta.slug}.html`, analytics:meta.analytics, image:meta.image, imageAlt:meta.imageAlt,
      ogTitle:played ? res : `${x.home} v ${x.away}: ${ph}% · ${pd}% · ${pa}%`, mp:true}) + `
<section class="box sb" aria-label="The match">
<div class="sb-comp">${esc(x.comp)} &middot; ${G}</div>
<div class="sb-row sb-flags" aria-hidden="true"><span>${flagTag(meta.fh, true)}</span><span></span><span>${flagTag(meta.fa, true)}</span></div>
<h1 class="sb-row sb-names"><span>${tl(x.home, meta.slugH)}</span>${played ? `<span class="sb-score">${x.result[0]}–${x.result[1]}</span>` : '<span class="sb-v">v</span>'}<span>${tl(x.away, meta.slugA)}</span></h1>
<div class="sb-row sb-info"><span>${info(rh)}</span><span>${played ? 'Full time' : ko ? 'Kick-off ' + ko : ''}</span><span>${info(ra)}</span></div>
<p class="sb-when">${when}${played && ko ? ', kick-off ' + ko : ''}${v ? ' &middot; ' + v : ''}${x.neutral ? ' (neutral venue)' : ''}</p>
${verdict ? `<p class="sb-verdict ${verdict[0]}">${verdict[1]}</p>` : ''}
</section>
<section class="box"><h2>${played ? "Formline's prediction before kick-off" : "Formline's prediction"}</h2>
<div class="meter" role="img" aria-label="${esc(x.home)} win ${ph}%, draw ${pd}%, ${esc(x.away)} win ${pa}%"><span style="width:${ph}%"></span><span style="width:${pd}%"></span><span style="width:${pa}%"></span></div>
<div class="meter-l"><div><b>${ph}%</b><span>${esc(x.home)} win</span></div><div><b>${pd}%</b><span>Draw</span></div><div><b>${pa}%</b><span>${esc(x.away)} win</span></div></div>
<p class="muted" style="margin:10px 0 0">${likelyLbl} ${esc(String(x.likely).replace('-', '–'))}${x.xg ? ` &middot; expected goals ${x.xg[0].toFixed(1)}–${x.xg[1].toFixed(1)}` : ''}</p>
</section>
${rh || ra ? `<section class="box"><h2>The two teams now</h2>
<div class="cmp">
<span class="cmp-t">${tl(x.home, meta.slugH)}${flagTag(meta.fh)}</span><span></span><span class="cmp-t">${flagTag(meta.fa)}${tl(x.away, meta.slugA)}</span>
<span class="cmp-r">${rh ? `${rh.rating} <small>&plusmn;${rh.band}</small>` : '&mdash;'}</span><span>Rating</span><span class="cmp-r">${ra ? `${ra.rating} <small>&plusmn;${ra.band}</small>` : '&mdash;'}</span>
<span>${rh && rh.rank ? ord(rh.rank) : 'not ranked'}</span><span>Rank</span><span>${ra && ra.rank ? ord(ra.rank) : 'not ranked'}</span>
<span>${tierChip(rh && rh.tier)}</span><span>Tier</span><span>${tierChip(ra && ra.tier)}</span>
<span>${lastFive(rh)}</span><span>Last five</span><span>${lastFive(ra)}</span>
</div>
<p class="muted" style="margin:10px 0 0;font-size:13px;text-align:center">Last five: latest first. Ratings use the last 12 years of results.</p>
</section>` : ''}
<section class="box"><div class="mp-more"><h2>Head to head</h2>${P && meta.h2hSlug ? `<a href="../../h2h/${g}/${meta.h2hSlug}.html">All ${P.n} meetings &rarr;</a>` : ''}</div>
${P ? `<div class="h2h-n"><span><b>${rec.w}</b> <span>${esc(x.home)} win${rec.w === 1 ? '' : 's'}</span></span><span><b>${P.d}</b> <span>draw${P.d === 1 ? '' : 's'}</span></span><span><b>${rec.l}</b> <span>${esc(x.away)} win${rec.l === 1 ? '' : 's'}</span></span></div>
<div class="bar"><span class="a" style="width:${rec.w / P.n * 100}%"></span><span class="d" style="width:${P.d / P.n * 100}%"></span><span class="b" style="width:${rec.l / P.n * 100}%"></span></div>
<p class="muted" style="margin:0 0 6px;text-align:center;font-size:13px">Goals: ${esc(x.home)} ${rec.gh}, ${esc(x.away)} ${rec.ga} &middot; ${P.n} meeting${P.n === 1 ? '' : 's'}${P.nWo ? ` &middot; ${P.nWo} awarded without being played` : ''}${P.nAb ? ` &middot; ${P.nAb} abandoned, not counted` : ''}</p>
${recent}` : `<p>No earlier meeting between ${esc(x.home)} and ${esc(x.away)} is on record.</p>`}
</section>
<p class="mp-cta"><a class="btn" href="../../fixtures${g === 'women' ? '?g=women' : ''}">See every upcoming match</a></p>
<p class="muted">Predictions come from Formline's ratings, worked out every night from every international result. <a href="../index.html">All match pages</a></p>
${SOURCES}
</main></body></html>
`;
}

/* ---------- records and window recaps ---------- */
const RECAP_MIN = 8;                              // scored predictions a window needs for its recap page
const RECAP_GAP_DAYS = 10;                        // a gap this long between matches starts a new window
const RECORDS = [
  ['biggest-upsets', 'Biggest upsets', g => `The biggest upsets in ${GAME[g]} international football history`],
  ['biggest-wins', 'Biggest wins', g => `The biggest wins in ${GAME[g]} international football history`],
  ['longest-runs', 'Longest winning and unbeaten runs', g => `The longest winning and unbeaten runs in ${GAME[g]} international football`],
  ['best-ever-teams', "Every country's best-ever team", g => `Every country's best-ever ${GAME[g]} national team`],
  ['fifa-ranking-vs-formline', 'FIFA ranking vs Formline', g => `FIFA ranking vs Formline vs World Elo: the ${GAME[g]} tables side by side`]];
const longDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
const recPct = p => p < 0.01 ? '<1%' : Math.round(p * 100) + '%';
function plainHead(o){   // a page two folders down, with og tags and the shared stylesheet
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
${o.base ? `<link rel="canonical" href="${o.base}${o.path}">` : ''}
<meta property="og:title" content="${esc(o.ogTitle || o.title)}"><meta property="og:description" content="${esc(o.desc)}">
${ogImage({base:o.base, url:o.base ? o.base + o.path : ''})}
${STYLE}${beacon(o.analytics)}</head><body><main>
<a class="brand" href="../../index.html">Formline</a>`;
}
const recNav = (g, here) => `<p class="muted">${RECORDS.filter(([id]) => id !== here).map(([id, label]) => `<a href="${id}.html">${esc(label)}</a>`).join(' · ')}
· <a href="../../records/${g === 'men' ? 'women' : 'men'}/${here}.html">${g === 'men' ? "Women's" : "Men's"} ${esc((RECORDS.find(r => r[0] === here) || [, 'records'])[1].toLowerCase())}</a> · <a href="../index.html">All records</a></p>`;
const recFoot = `<p class="src">Ratings and chances are Formline's, worked out from every international result in the open archives maintained by
Mart J&uuml;risoo (CC0), with recent results from API-Football. In the runs, a match settled on penalties counts as a draw. Every source is listed on
<a href="../../sources">Sources &amp; thanks</a>.</p>
</main></body></html>
`;
function recordPage(g, id, R, meta){
  const [, label, h] = RECORDS.find(r => r[0] === id), G = GAME[g][0].toUpperCase() + GAME[g].slice(1);
  const tl = k => meta.slugOf.get(k) ? `../../teams/${g}/${meta.slugOf.get(k)}.html` : null;
  const team = (name, k) => { const u = tl(k); return u ? `<a href="${u}">${esc(name)}</a>` : esc(name); };
  const span = `${R.matches.toLocaleString('en')} ${GAME[g]} internationals from ${longDay(R.first)} to ${longDay(R.asOf)}`;
  let title, desc, body;
  if (id === 'biggest-upsets'){
    const u = R.upsets;
    title = `Biggest upsets in ${GAME[g]} international football history | Formline`;
    desc = `The ${u.length} biggest shocks in ${GAME[g]} international football, ranked by the winner's chance before kick-off: ${u.slice(0, 3).map(x => `${x.w} ${x.s} ${x.l} (${x.date.slice(0, 4)}, ${recPct(x.p)})`).join('; ')}.`;
    body = `<p>Every one of the ${span}, ranked by how unlikely the result looked beforehand: the winner's chance of winning, from Formline's
ratings on the day. Both teams had to have played enough recent matches for the model to know them well, so sides with little history are left out.</p>
<div class="box"><table>${u.map((x, i) => `<tr><td class="muted">${i + 1}</td><td>${team(x.w, x.wk)} ${esc(x.s)} ${team(x.l, x.lk)}<br><span class="muted">${esc(x.comp)} · ${longDay(x.date)}</span></td><td class="n"><b>${recPct(x.p)}</b></td></tr>`).join('')}</table></div>
<p class="muted">The percentage is the winner's chance before kick-off.</p>`;
  } else if (id === 'biggest-wins'){
    const w = R.wins;
    title = `Biggest wins in ${GAME[g]} international football history | Formline`;
    desc = `The ${w.length} biggest winning margins in ${GAME[g]} international football: ${w.slice(0, 3).map(x => `${x.w} ${x.s} ${x.l} (${x.date.slice(0, 4)})`).join('; ')}.`;
    body = `<p>The widest winning margins in the ${span}.</p>
<div class="box"><table>${w.map((x, i) => `<tr><td class="muted">${i + 1}</td><td>${team(x.w, x.wk)} ${esc(x.s)} ${team(x.l, x.lk)}<br><span class="muted">${esc(x.comp)} · ${longDay(x.date)}</span></td></tr>`).join('')}</table></div>`;
  } else if (id === 'longest-runs'){
    const row = (x, i) => `<tr><td class="muted">${i + 1}</td><td>${team(x.team, x.k)}<br><span class="muted">${longDay(x.from)} to ${x.going ? 'now, still going' : longDay(x.to)}</span></td><td class="n"><b>${x.n}</b></td></tr>`;
    title = `Longest winning and unbeaten runs in ${GAME[g]} international football | Formline`;
    desc = `The longest runs in ${GAME[g]} international football: ${R.winRuns[0] ? `${R.winRuns[0].team} won ${R.winRuns[0].n} in a row` : ''}${R.unbeaten[0] ? `, and ${R.unbeaten[0].team} went ${R.unbeaten[0].n} matches unbeaten` : ''}.`;
    body = `<p>Matches in a row won, and matches in a row without defeat, across the ${span}. A penalty shoot-out counts as a draw.</p>
<h2>Longest winning runs</h2><div class="box"><table>${R.winRuns.map(row).join('')}</table></div>
<h2>Longest unbeaten runs</h2><div class="box"><table>${R.unbeaten.map(row).join('')}</table></div>`;
  } else if (id === 'best-ever-teams'){
    title = `Every country's best-ever ${GAME[g]} national team | Formline`;
    desc = `The strongest side each country has ever had, by Formline's rating at its peak: ${R.peaks.slice(0, 4).map(x => `${x.team} ${x.year}`).join(', ')} and ${R.peaks.length - 4} more.`;
    body = `<p>Each country once, at its highest Formline rating ever: the model's best estimate of how strong the side was at that moment, from the ${span}.
Each rating measures a side against the teams of its own time, and the early decades had far fewer teams to measure against.</p>
<div class="box"><table><tr><td class="muted">#</td><td class="muted">Team, and when it peaked</td><td class="n muted">Rating</td></tr>
${R.peaks.map((x, i) => `<tr><td class="muted">${i + 1}</td><td>${team(x.team, x.k)}<br><span class="muted">${longDay(x.date)}</span></td><td class="n"><b>${x.r}</b></td></tr>`).join('')}</table></div>`;
  } else {
    const C = R.compare, withF = C.filter(x => x.fifa);
    const up = withF.slice().sort((a, b) => (b.fifa - b.rank) - (a.fifa - a.rank)).slice(0, 10), down = withF.slice().sort((a, b) => (a.fifa - a.rank) - (b.fifa - b.rank)).slice(0, 10);
    const same10 = C.slice(0, 10).filter(x => x.fifa && x.fifa <= 10).length;
    const vsHead = `<tr><td class="muted">Team</td><td class="n muted">Formline</td><td class="n muted">FIFA method</td></tr>`;
    const vsRow = x => `<tr><td>${team(x.team, x.k)}</td><td class="n"><b>${ord(x.rank)}</b></td><td class="n">${ord(x.fifa)}</td></tr>`;
    title = `FIFA ranking vs Formline vs World Elo: ${GAME[g]} national teams | Formline`;
    desc = `Formline's ${GAME[g]} table next to FIFA's ranking formula and the World Football Elo formula, all three worked out from the same results. ${same10} of Formline's top 10 are also in the FIFA method's top 10.`;
    body = `<p>Three ways of ranking the same ${GAME[g]} national teams, all worked out here from the same results, as of ${longDay(R.asOf)}:</p>
<ul><li><b>Formline</b>: its own ratings, built on the last 12 years of results and how strong each opponent was.</li>
<li><b>FIFA method</b>: FIFA's own ranking formula, calculated by Formline${g === 'men' ? ' from FIFA\'s June 2018 ranking onwards, as FIFA did' : ' from every match since 1971'}. It is our calculation, not FIFA's published ranking.</li>
<li><b>World Elo</b>: the World Football Elo Ratings formula, best known from eloratings.net, calculated by Formline. It is not eloratings.net's published table.</li></ul>
<p>All three count places among the same ${C.length} teams, the ones Formline ranks. ${same10} of Formline's top 10 are also in the FIFA method's top 10. Where they disagree, it is mostly down to how each formula weighs friendlies and opponents, and how far back it looks.</p>
<h2>Formline rates higher than FIFA's formula</h2><div class="box"><table>${vsHead}${up.map(vsRow).join('')}</table></div>
<h2>FIFA's formula rates higher than Formline</h2><div class="box"><table>${vsHead}${down.map(vsRow).join('')}</table></div>
<h2>All ranked teams</h2><div class="box"><table><tr><td class="muted">Team</td><td class="n muted">Formline</td><td class="n muted">FIFA method</td><td class="n muted">World Elo</td></tr>
${C.map(x => `<tr><td>${team(x.team, x.k)}</td><td class="n"><b>${x.rank}</b></td><td class="n">${x.fifa || '–'}</td><td class="n">${x.elo || '–'}</td></tr>`).join('')}</table></div>
<p><a class="btn" href="../../compare${g === 'women' ? '?g=women' : ''}">Compare them on any date</a></p>`;
  }
  return plainHead({title, desc, base:meta.base, path:`records/${g}/${id}.html`, analytics:meta.analytics, ogTitle:h(g)}) + `
<p class="muted" style="margin:18px 0 0">Records · ${G} national teams</p>
<h1>${esc(h(g))}</h1>
${body}
${recNav(g, id)}
<p><a class="btn" href="../../all-time-records${g === 'women' ? '?g=women' : ''}">Explore the records by year</a></p>
${recFoot}`;
}

/* International windows from the scored forecasts: matches less than RECAP_GAP_DAYS apart belong together. */
export function recapWindows(entries, fixtures){
  const scored = entries.filter(e => e.result && e.p).sort((a, b) => a.date.localeCompare(b.date)), out = [];
  for (const e of scored){
    const w = out[out.length - 1];
    if (w && (Date.parse(e.date) - Date.parse(w.to)) / 864e5 < RECAP_GAP_DAYS){ w.list.push(e); w.to = e.date; }
    else out.push({from:e.date, to:e.date, list:[e]});
  }
  const ahead = ['men', 'women'].flatMap(g => (fixtures[g] || []).map(x => x.date)).sort();
  const used = new Set();
  return out.filter(w => w.list.length >= RECAP_MIN).map(w => {
    const d = new Date(w.from + 'T12:00:00Z'); let slug = d.toLocaleDateString('en-GB', {month:'long', timeZone:'UTC'}).toLowerCase() + '-' + d.getUTCFullYear();
    if (used.has(slug)) slug += '-' + w.from.slice(8); used.add(slug);
    const open = ahead.some(x => x >= w.from && (Date.parse(x) - Date.parse(w.to)) / 864e5 < RECAP_GAP_DAYS);
    return {...w, slug, open, label:d.toLocaleDateString('en-GB', {month:'long', year:'numeric', timeZone:'UTC'})};
  });
}
/* How a checked forecast reads, as on the site (callVerdict in index.html): right when the picked result happened;
   "close" when the match was drawn and Formline had it as a toss-up (neither side given 40%); wrong otherwise. */
export const TOSS_UP = 0.40;
export const callVerdict = (p, outcome) => outcome === p.indexOf(Math.max(...p)) ? 'right' : outcome === 1 && Math.max(p[0], p[2]) < TOSS_UP ? 'close' : 'wrong';
export function callCounts(list){
  const o = {n:list.length, decided:0, won:0, draws:0, close:0};
  for (const e of list){ const v = callVerdict(e.p, e.outcome);
    if (e.outcome === 1){ o.draws++; if (v === 'close') o.close++; } else { o.decided++; if (v === 'right') o.won++; } }
  return o;
}
export const drawsLine = C => C.draws ? `${C.draws} draw${C.draws === 1 ? '' : 's'}${C.close ? `, ${C.close === C.draws ? (C.draws === 1 ? 'which' : C.draws === 2 ? 'both of which' : 'all of which') : C.close + ' of which'} Formline had as ${C.close === 1 ? 'a toss-up' : 'toss-ups'}` : ''}` : 'no draws';
export function recapPage(w, meta){
  const L = w.list, n = L.length, CC = callCounts(L), wonTxt = CC.decided ? `${CC.won} of ${CC.decided}` : '–';
  const brier = L.reduce((a, e) => a + e.brier, 0) / n, byG = g => L.filter(e => e.g === g).length;
  const out = e => e.p[e.outcome], name = (e, i) => [e.home, 'Draw', e.away][i];
  const surprises = L.slice().sort((a, b) => out(a) - out(b)).slice(0, 5);
  const fav = e => e.p.indexOf(Math.max(...e.p));
  const range = w.from === w.to ? longDay(w.from) : `${longDay(w.from)} to ${longDay(w.to)}`;
  const title = `How Formline's predictions did: ${w.label} internationals${w.open ? ' (so far)' : ''} | Formline`;
  const desc = `${w.label} international window${w.open ? ', so far' : ''}: Formline predicted ${n} matches before kick-off and picked the winner in ${wonTxt} that had one; ${drawsLine(CC)}.`;
  const row = e => { const f = fav(e); return `<tr><td>${esc(e.home)} ${e.result[0]}–${e.result[1]} ${esc(e.away)}<br><span class="muted">${esc(e.tournament)} · ${shortDay(e.date)}${e.g === 'women' ? " · women's" : ''}</span></td>
<td class="n">${esc(f === 1 ? 'Draw' : name(e, f))} ${Math.round(e.p[f] * 100)}%<br>${{right:'<span class="W">Right</span>', close:'<span class="N">Called close</span>', wrong:'<span class="L">Wrong</span>'}[callVerdict(e.p, e.outcome)]}</td></tr>`; };
  return plainHead({title, desc, base:meta.base, path:`records/recaps/${w.slug}.html`, analytics:meta.analytics,
    ogTitle:`${w.label} internationals: Formline picked ${wonTxt} winners`}) + `
<p class="muted" style="margin:18px 0 0">Forecast record · international window</p>
<h1>How the predictions did: ${esc(w.label)}${w.open ? ', so far' : ''}</h1>
<p>${range}. Formline published a prediction for each of these ${n} matches${byG('women') && byG('men') ? ` (${byG('men')} men's, ${byG('women')} women's)` : ''} before kick-off, and they are scored here exactly as they were made.${w.open ? ' The window is still going, so this page updates each night.' : ''}</p>
<div class="probs"><div class="fav"><b>${wonTxt}</b><span>winners picked, in matches that had one</span></div><div><b>${CC.draws ? `${CC.close} of ${CC.draws}` : '0'}</b><span>${CC.draws ? 'draws it had as a toss-up' : 'draws'}</span></div><div><b>${brier.toFixed(2)}</b><span>Brier score</span></div></div>
<p class="muted">A draw is almost never the likeliest single result, so the first figure counts the matches that had a winner. "Called close" below marks a draw in a match Formline had labelled a toss-up before kick-off. The Brier score counts every match, draws included: it measures how close the chances were to what happened, 0 is perfect, and giving every outcome a third each time would score 0.67.</p>
<h2>Biggest surprises</h2><div class="box"><table>${surprises.map(e => `<tr><td>${esc(e.home)} ${e.result[0]}–${e.result[1]} ${esc(e.away)}<br><span class="muted">${esc(e.tournament)} · ${shortDay(e.date)}</span></td><td class="n">${e.outcome === 1 ? 'Draw' : esc(name(e, e.outcome)) + ' win'}: ${Math.round(out(e) * 100)}%</td></tr>`).join('')}</table></div>
<p class="muted">The percentage is the chance Formline gave the result that happened.</p>
<h2>Every prediction</h2><div class="box"><table>${L.slice().sort((a, b) => a.date.localeCompare(b.date) || a.home.localeCompare(b.home)).map(row).join('')}</table></div>
<p><a class="btn" href="../../record">Formline's full forecast record</a></p>
<p class="muted"><a href="../index.html">All records and recaps</a> · <a href="../../matches/index.html">Upcoming match predictions</a></p>
${recFoot}`;
}

/* A tournament's page: the chances from the Simulator, a button to play it, and a hand-off for shared scenarios. */
const SIM_PHRASE = {Winner:'chances of winning it', Champion:'chances of winning it', Promoted:'chances of going up', Qualified:'chances of qualifying', 'Group winner':'chances of winning the group'};
const simPct = p => p >= 0.9995 ? '100%' : p >= 0.995 ? '>99%' : p < 0.0005 ? '0%' : p < 0.005 ? '<1%' : Math.round(p * 100) + '%';
function simPage(g, S, meta){
  const app = `../index.html#/simulate?t=${encodeURIComponent(S.id)}${g === 'women' ? '&g=women' : ''}`;
  const rewind = S.status === 'rewind', phrase = SIM_PHRASE[S.col] || 'chances';
  const lead = S.rows.filter(r => !S.hosts.includes(r.team)).slice(0, 3);
  const title = rewind ? `${S.name}: who the model backed going in | Formline` : `${S.name} predictions: ${phrase} | Formline`;
  const desc = `Formline played the ${S.name} ${S.runs.toLocaleString('en')} times${rewind ? ', with the ratings from the day before kick-off' : ''}: ` +
    lead.map(r => `${r.team} ${simPct(r.p)}`).join(', ') + `. Every team's ${phrase}${rewind ? '' : ', updated every night'}.`;
  const st = {upcoming:'not started yet', 'in progress':'in progress', rewind:'already played'}[S.status] || S.status;
  const teamLink = r => r.key && meta.slugOf.get(r.key) ? `<a href="../teams/${g}/${meta.slugOf.get(r.key)}.html">${esc(r.team)}</a>` : esc(r.team);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${isResting('simulate') ? '' : `<script>if (/[?&]open=1/.test(location.search)){ const q = new URLSearchParams(location.search); q.delete('open'); q.delete('t');
  location.replace(${JSON.stringify(app)} + (q.toString() ? '&' + q.toString() : '')); }</script>`}
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${canonical(meta)}
<meta property="og:title" content="${esc(rewind ? `${S.name}: the chances going in` : `${S.name}: ${phrase}`)}"><meta property="og:description" content="${esc(desc)}">
${ogImage({base:meta.base, url:meta.base ? `${meta.base}sim/${S.id}.html` : '', image:meta.image, imageAlt:meta.imageAlt})}
${STYLE_UP}${beacon(meta.analytics)}</head><body><main>
<a class="brand" href="../index.html">Formline</a>
<p class="muted" style="margin:18px 0 0">Tournament simulator · ${GAME[g][0].toUpperCase() + GAME[g].slice(1)} national teams</p>
<h1>${esc(S.name)}</h1>
<p>${S.where ? esc(S.where) + ' · ' : ''}${st}</p>
<p>Formline played the whole ${esc(S.short || S.name)} ${S.runs.toLocaleString('en')} times, using its ratings${rewind ? ' from the day before kick-off' : ''} and the results already in.
${lead.length ? `${esc(lead[0].team)} ${S.col === 'Winner' || S.col === 'Champion' ? 'won it' : S.col === 'Promoted' ? 'went up' : S.col === 'Qualified' ? 'qualified' : 'came out on top'} in ${simPct(lead[0].p)} of them.` : ''}</p>
${S.hosts.length ? `<p class="muted">${esc(S.hosts.join(', ').replace(/, ([^,]*)$/, ' and $1'))} qualify as hosts.</p>` : ''}
${isResting('simulate') ? '<p><a class="btn" href="../competitions">Every competition, edition by edition</a></p>' : `<p><a class="btn" href="${app}">Play it yourself in the Simulator</a></p>`}
<div class="box"><b>${esc(phrase[0].toUpperCase() + phrase.slice(1))}</b><table>
${S.firstKo ? `<tr><td class="muted">Team</td><td class="n muted">${esc(S.firstKo)}</td><td class="n muted">${esc(S.col)}</td></tr>` : ''}
${S.rows.map(r => `<tr><td>${teamLink(r)}</td>${S.firstKo ? `<td class="n muted">${simPct(r.first)}</td>` : ''}<td class="n">${simPct(r.p)}</td></tr>`).join('')}
</table></div>
<p class="muted">${esc(S.note)}</p>
<p class="muted"><a href="../teams/index.html">All teams</a> · <a href="../matches/index.html">Match predictions</a> · <a href="../h2h/index.html">Head to head</a></p>
<p class="src">Results from the open archives maintained by Mart J&uuml;risoo (CC0), with recent results and fixtures from API-Football.
Every source is listed on <a href="../sources">Sources &amp; thanks</a>.</p>
</main></body></html>
`;
}
const canonical = m => m.base ? `<link rel="canonical" href="${m.base}${m.path}">` : '';

export function buildPages(root, base){
  const model = loadModel(path.join(root, 'index.html'));
  const analytics = model.analytics();
  const unoffOut = {men:[], women:[]};
  const out = {men:[], women:[]}, extraUrls = [], hub = {matches:{men:[], women:[]}, h2h:{men:[], women:[]}, sim:[]};
  const readJson = f => { try { return JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8')); } catch(e){ return null; } };
  let badgeIndex = {}; try { badgeIndex = JSON.parse(fs.readFileSync(path.join(root, 'badges', 'index.json'), 'utf8')); } catch(e){}
  const fixtures = readJson('fixtures.json') || {}, forecasts = (readJson('forecasts.json') || {}).entries || [];
  /* Pictures already drawn (previews/index.json: file → hash of what it shows). A page uses its picture whenever one
     exists, even if it is a few hours behind, and og.png otherwise. */
  let drawn = {}; try { drawn = JSON.parse(fs.readFileSync(path.join(root, 'previews', 'index.json'), 'utf8')); } catch(e){}
  const specs = [];
  const preview = (file, alt, data) => { const hash = previewHash(data); specs.push({file, hash, alt, data});
    const have = drawn[file] && fs.existsSync(path.join(root, file)) ? drawn[file] : null;
    return have ? {image:`${file}?v=${have}`, imageAlt:alt} : {}; };
  const today = new Date().toISOString().slice(0, 10), keepFrom = new Date(Date.now() - MATCH_KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  for (const g of ['men', 'women']){
    const f = path.join(root, 'data', g + '.json');
    if (!fs.existsSync(f)) continue;
    model.load(g, JSON.parse(fs.readFileSync(f, 'utf8')));
    const t = model.table(g);
    const byKey = new Map(t.rows.map(r => [r.key, r])), slugOf = new Map();
    { const used = new Set();
      for (const r of t.rows){ let slug = slugify(r.team); if (used.has(slug)) slug += '-' + slugify(r.key); used.add(slug); slugOf.set(r.key, slug); } }
    const nameOf = k => byKey.has(k) ? byKey.get(k).team : k;

    /* Matches: upcoming fixtures (fresh prediction) and scored forecasts (stored prediction plus result). */
    const id = x => x.date + '|' + x.home + '|' + x.away;
    const played = forecasts.filter(e => e.g === g && e.result && e.date >= keepFrom);
    const playedIds = new Set(played.map(id));
    const upcoming = (fixtures[g] || []).filter(x => x.date >= today && !playedIds.has(id(x)));
    const preds = upcoming.length ? model.forecast(g, upcoming) : [];
    const matches = [];
    upcoming.forEach((x, i) => { const pr = preds[i]; if (pr) matches.push({...x, p:pr.p, likely:pr.likely, xg:pr.xg}); });
    played.forEach(e => matches.push({date:e.date, kickoff:e.kickoff, home:e.home, away:e.away, tournament:e.tournament, p:e.p, likely:e.likely, xg:e.xg, result:e.result}));
    matches.forEach(x => { x.kh = model.keyOf(x.home); x.ka = model.keyOf(x.away); x.comp = model.compName(x.tournament);
      x.slug = `${x.date}-${slugOf.get(x.kh) || slugify(x.home)}-vs-${slugOf.get(x.ka) || slugify(x.away)}`;
      /* Dates are UTC. An evening kick-off in the Americas falls on the next UTC day, so show the local day there. */
      const conf = (byKey.get(x.kh) || {}).conf, hr = x.kickoff ? new Date(x.kickoff).getUTCHours() : 12;
      x.day = hr < 6 && (conf === 'CONCACAF' || conf === 'CONMEBOL') ? new Date(Date.parse(x.date + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10) : x.date; });

    /* Head-to-heads: every pair with H2H_MIN meetings, plus any pair with a match page. */
    const pairs = model.pairs(g, H2H_MIN, matches.map(x => x.kh + '|' + x.ka)).filter(P => slugOf.has(P.k1) && slugOf.has(P.k2));
    const pairOf = new Map(pairs.map(P => [P.k1 + '|' + P.k2, P]));
    const findPair = (a, b) => pairOf.get(a + '|' + b) || pairOf.get(b + '|' + a) || null;
    const h2hSlug = P => { const [x, y] = [slugOf.get(P.k1), slugOf.get(P.k2)].sort(); return `${x}-vs-${y}`; };
    const nextFor = new Map();
    matches.filter(x => !x.result).sort((a, b) => a.date.localeCompare(b.date)).forEach(x => {
      const P = findPair(x.kh, x.ka); if (P && !nextFor.has(P)) nextFor.set(P, x); });

    for (const dir of ['teams', 'matches', 'h2h']){ fs.rmSync(path.join(root, dir, g), {recursive:true, force:true}); fs.mkdirSync(path.join(root, dir, g), {recursive:true}); }
    if (g === 'men'){ fs.rmSync(path.join(root, 'sim'), {recursive:true, force:true}); fs.mkdirSync(path.join(root, 'sim'), {recursive:true}); }
    /* today's flag and the flag of a date, looked up once per name */
    const fc = new Map(), flag = nm => { if (!fc.has(nm)) fc.set(nm, model.flag(nm)); return fc.get(nm); };
    const flagAt = (nm, d) => model.flagAt(nm, d);
    for (const P of pairs){
      const slug = h2hSlug(P), a = nameOf(P.k1), b = nameOf(P.k2);
      fs.writeFileSync(path.join(root, 'h2h', g, slug + '.html'), h2hPage(g, P, a, b,
        {base, slug, analytics, slugA:slugOf.get(P.k1), slugB:slugOf.get(P.k2), next:nextFor.get(P), flag, flagAt, keyOf:nm => model.keyOf(nm)}));
      if (base && (P.n >= INDEX_MIN || nextFor.has(P))) extraUrls.push(`${base}h2h/${g}/${slug}.html`);
      hub.h2h[g].push({a, b, slug, n:P.n});
    }
    for (const x of matches){
      const P = findPair(x.kh, x.ka), rh = byKey.get(x.kh), ra = byKey.get(x.ka), [ph, pd, pa] = x.p.map(pct);
      const pic = preview(`previews/matches/${g}/${x.slug}.png`,
        x.result ? `${x.home} ${x.result[0]}–${x.result[1]} ${x.away}, with Formline's prediction before kick-off` : `${x.home} v ${x.away}: Formline gives ${x.home} ${ph}%, a draw ${pd}% and ${x.away} ${pa}%`,
        {kind:'match', g, comp:x.comp, day:x.day, ko:x.kickoff ? new Date(x.kickoff).toISOString().slice(11, 16) : '', venue:venuePlain(x),
         home:{name:rh ? rh.team : x.home, flag:model.flag(x.home), rank:rh ? rh.rank : null, tier:rh ? rh.tier : null},
         away:{name:ra ? ra.team : x.away, flag:model.flag(x.away), rank:ra ? ra.rank : null, tier:ra ? ra.tier : null},
         p:[ph, pd, pa], likely:String(x.likely || ''), result:x.result || null});
      fs.writeFileSync(path.join(root, 'matches', g, x.slug + '.html'), matchPage(g, x,
        {base, analytics, slug:x.slug, pair:P, keyH:x.kh, h2hSlug:P ? h2hSlug(P) : null, ...pic,
         rh, ra, slugH:slugOf.get(x.kh), slugA:slugOf.get(x.ka), fh:model.flag(x.home), fa:model.flag(x.away), flagAt:(n, d) => model.flagAt(n, d), keyOf:n => model.keyOf(n)}));
      if (base) extraUrls.push(`${base}matches/${g}/${x.slug}.html`);
      hub.matches[g].push(x);
    }

    /* Team pages, now with links to their next matches and most-played opponents. */
    for (const r of t.rows){
      const slug = slugOf.get(r.key);
      const href = `../../index.html#/team/${encodeURIComponent(r.team)}${g === 'women' ? '?g=women' : ''}`;
      const extra = {
        matches:matches.filter(x => !x.result && (x.kh === r.key || x.ka === r.key)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4),
        rivals:[]};
      const opps = pairs.filter(P => P.k1 === r.key || P.k2 === r.key).map(P => {
        const one = P.k1 === r.key; return {opp:nameOf(one ? P.k2 : P.k1), n:P.n, w:one ? P.w1 : P.w2, d:P.d, l:one ? P.w2 : P.w1, slug:h2hSlug(P)}; });
      extra.rivals = opps.slice().sort((a, b) => b.n - a.n || a.opp.localeCompare(b.opp)).slice(0, 8);
      extra.all = opps.sort((a, b) => a.opp.localeCompare(b.opp));
      const nx = extra.matches[0], res = x => x.gf > x.ga ? 'W' : x.gf < x.ga ? 'L' : 'D';
      const pic = preview(`previews/teams/${g}/${slug}.png`,
        `${r.team} ${GAME[g]} national team: ${r.rank ? `ranked ${ord(r.rank)} in the world, tier ${r.tier}, rated ${r.rating}` : 'not ranked yet'}`,
        {kind:'team', g, team:r.team, conf:r.conf, flag:model.flag(r.team), rank:r.rank || null, of:t.teams, tier:r.tier, rating:r.rating,
         last:r.last.map(res), next:nx ? {opp:nameOf(nx.kh === r.key ? nx.ka : nx.kh), day:nx.day || nx.date, comp:nx.comp} : null});
      fs.writeFileSync(path.join(root, 'teams', g, slug + '.html'), teamPage(g, r, {asOf:t.asOf, teams:t.teams, base, analytics, ...pic,
        marks:model.badges(r.team, badgeIndex), troph:model.trophies(r.key), flag, flagAt, compName:c => model.compName(c)}, href, extra));
      out[g].push({team:r.team, slug, rank:r.rank});
    }

    /* Unofficial sides' pages (Seb, 28 Dec 2026): every side with a match, under the same teams/<g>/ folder. */
    { const used = new Set(slugOf.values());
      for (const r of model.unofficial(g, badgeIndex)){
        let slug = slugify(r.team); if (used.has(slug)) slug += '-unofficial'; used.add(slug);
        const href = `../../index.html#/team/${encodeURIComponent(r.team)}${g === 'women' ? '?g=women' : ''}`;
        fs.writeFileSync(path.join(root, 'teams', g, slug + '.html'), unoffPage(g, r, {asOf:t.asOf, base, analytics, slug,
          marks:model.badges(r.team, badgeIndex), flag, flagAt, compName:c => model.compName(c)}, href));
        unoffOut[g].push({team:r.team, slug, geo:r.geoName});
      } }

    /* Tournament pages from the Simulator. */
    for (const S of model.simulations(g)){
      if (!S.rows.length) continue;
      const shown = S.rows.filter(r => !S.hosts.includes(r.team)).slice(0, 8).map(r => ({team:r.team, flag:r.flag, p:Math.round(r.p * 1000) / 10}));
      const pic = preview(`previews/sim/${S.id}.png`, `${S.name}: ${SIM_PHRASE[S.col] || 'chances'} from ${S.runs.toLocaleString('en')} simulations, led by ` +
        shown.slice(0, 3).map(r => `${r.team} ${r.p}%`).join(', '),
        {kind:'sim', g, name:S.name, where:S.where, status:S.status, col:S.col, runs:S.runs, rows:shown, hosts:S.hosts});
      fs.writeFileSync(path.join(root, 'sim', S.id + '.html'), simPage(g, S, {base, path:`sim/${S.id}.html`, analytics, slugOf, ...pic}));
      if (base) extraUrls.push(`${base}sim/${S.id}.html`);
      hub.sim.push({g, id:S.id, name:S.name, status:S.status});
    }

    /* All-time records. */
    fs.rmSync(path.join(root, 'records', g), {recursive:true, force:true}); fs.mkdirSync(path.join(root, 'records', g), {recursive:true});
    const R = model.records(g, 30);
    for (const [id] of RECORDS){
      fs.writeFileSync(path.join(root, 'records', g, id + '.html'), recordPage(g, id, R, {base, analytics, slugOf}));
      if (base) extraUrls.push(`${base}records/${g}/${id}.html`);
    }
  }
  /* Window recaps, from the predictions recorded before kick-off. */
  fs.rmSync(path.join(root, 'records', 'recaps'), {recursive:true, force:true}); fs.mkdirSync(path.join(root, 'records', 'recaps'), {recursive:true});
  const recaps = recapWindows(forecasts.map(e => ({...e, tournament:model.compName(e.tournament)})), fixtures);
  for (const w of recaps){
    fs.writeFileSync(path.join(root, 'records', 'recaps', w.slug + '.html'), recapPage(w, {base, analytics}));
    if (base) extraUrls.push(`${base}records/recaps/${w.slug}.html`);
  }
  fs.writeFileSync(path.join(root, 'records', 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>International football records and forecast recaps – Formline</title>
<meta name="description" content="All-time records for men's and women's international football (biggest upsets, biggest wins, longest runs, every country's best-ever team) and how Formline's predictions did in each window.">
${base ? `<link rel="canonical" href="${base}records/index.html">` : ''}${STYLE_UP}${beacon(analytics)}</head><body><main>
<a class="brand" href="../index.html">Formline</a><h1>Records</h1>
<p class="muted"><a href="../teams/index.html">All teams</a> · <a href="../matches/index.html">Match predictions</a> · <a href="../h2h/index.html">Head to head</a></p>
${['men', 'women'].map(g => `<h2>${GAME[g][0].toUpperCase() + GAME[g].slice(1)} internationals</h2><ul>${RECORDS.map(([id, label]) => `<li><a href="${g}/${id}.html">${esc(label)}</a></li>`).join('')}</ul>`).join('')}
<h2>How the predictions did</h2>${recaps.length ? `<ul>${recaps.slice().reverse().map(w => `<li><a href="recaps/${w.slug}.html">${esc(w.label)} internationals</a>${w.open ? ' <span class="muted">(so far)</span>' : ''}</li>`).join('')}</ul>` :
  `<p class="muted">The first window recap appears once ${RECAP_MIN} predictions made before kick-off have been scored. Meanwhile, see the <a href="../record">forecast record</a>.</p>`}
</main></body></html>
`);
  hub.recaps = recaps.length;
  fs.writeFileSync(path.join(root, 'pages.css'), CSS);
  fs.writeFileSync(PREVIEW_SPECS, JSON.stringify(specs));
  const hubHead = (title, desc, rel) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">${STYLE_UP}${beacon(analytics)}</head><body><main>
<a class="brand" href="${rel}index.html">Formline</a><h1>${esc(title.replace(/ – Formline$/, ''))}</h1>
<p class="muted"><a href="${rel}teams/index.html">All teams</a> · <a href="${rel}matches/index.html">Match predictions</a> · <a href="${rel}h2h/index.html">Head to head</a> · <a href="${rel}records/index.html">Records</a></p>`;
  const uList = g => unoffOut[g].slice().sort((a, b) => a.team.localeCompare(b.team))
    .map(x => `<li><a href="${g}/${x.slug}.html">${esc(x.team)}</a>${x.geo ? ` <span class="muted">${esc(x.geo)} area</span>` : ''}</li>`).join('');
  const list = g => out[g].slice().sort((a, b) => a.team.localeCompare(b.team))
    .map(x => `<li><a href="${g}/${x.slug}.html">${esc(x.team)}</a>${x.rank ? ` <span class="muted">#${x.rank}</span>` : ''}</li>`).join('');
  fs.writeFileSync(path.join(root, 'teams', 'index.html'), hubHead('All national teams – Formline', "Ratings for every men's and women's national football team.", '../') +
`<h2>Men</h2><ul class="cols">${list('men')}</ul><h2>Women</h2><ul class="cols">${list('women')}</ul>
<h2>Unofficial sides</h2><p class="muted">Sides outside FIFA (ConIFA and Island Games members, regional and other sides), rated one way and never ranked.</p>
<h3>Men</h3><ul class="cols">${uList('men')}</ul><h3>Women</h3><ul class="cols">${uList('women')}</ul></main></body></html>
`);
  const mList = (g, up) => { const xs = hub.matches[g].filter(x => !x.result === up).sort((a, b) => up ? a.day.localeCompare(b.day) : b.day.localeCompare(a.day));
    let d = null; return xs.length ? '<table>' + xs.map(x => { const hd = x.day !== d ? `<tr><td class="yr" colspan="2">${dayName(x.day)}</td></tr>` : ''; d = x.day;
      return hd + `<tr><td><a href="${g}/${x.slug}.html">${esc(x.home)} ${x.result ? x.result[0] + '–' + x.result[1] : 'v'} ${esc(x.away)}</a> <span class="muted">· ${esc(x.comp)}</span></td>
<td class="n muted">${x.p.map(pct).join(' · ')}</td></tr>`; }).join('') + '</table>' : '<p class="muted">None at the moment.</p>'; };
  fs.mkdirSync(path.join(root, 'matches'), {recursive:true});
  fs.writeFileSync(path.join(root, 'matches', 'index.html'), hubHead('Match predictions – Formline',
    "Predictions for every upcoming men's and women's international, with head-to-head records, and how recent predictions turned out.", '../') +
`<p>Chances shown as home win · draw · away win (%).</p><h2>Men: coming up</h2>${mList('men', true)}<h2>Women: coming up</h2>${mList('women', true)}
<h2>Men: recent results</h2>${mList('men', false)}<h2>Women: recent results</h2>${mList('women', false)}</main></body></html>
`);
  const hList = (g, n) => '<table>' + hub.h2h[g].slice().sort((a, b) => b.n - a.n || a.a.localeCompare(b.a)).slice(0, n)
    .map(x => `<tr><td><a href="${g}/${x.slug}.html">${esc(x.a)} v ${esc(x.b)}</a></td><td class="n muted">${x.n} meetings</td></tr>`).join('') + '</table>';
  fs.mkdirSync(path.join(root, 'h2h'), {recursive:true});
  fs.writeFileSync(path.join(root, 'h2h', 'index.html'), hubHead('Head to head – Formline',
    "Head-to-head records for every pair of national teams that have ever met: every result since 1872.", '../') +
`<p>The most-played pairs. Every team page lists all its opponents, each with its own head-to-head page.</p><h2>Men</h2>${hList('men', 200)}<h2>Women</h2>${hList('women', 100)}</main></body></html>
`);
  if (base){
    const urls = [base, base + 'teams/index.html', base + 'matches/index.html', base + 'h2h/index.html', base + 'records/index.html',
      /* the site's own pages, each at its address (build/lib/routes.mjs); a team or an edition has its plain page instead */
      ...(SR => SR.live.filter(r => r !== 'team' && r !== 'embed').map(r => base + SR.pathOf(r)))(siteRoutes(root)),
      ...['men', 'women'].flatMap(g => out[g].concat(unoffOut[g]).map(x => `${base}teams/${g}/${x.slug}.html`)), ...extraUrls];
    fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map(u => `  <url><loc>${esc(u)}</loc></url>`).join('\n') + `\n</urlset>\n`);
    fs.writeFileSync(path.join(root, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${base}sitemap.xml\n`);
  }
  return {men:out.men.length, women:out.women.length, matches:hub.matches.men.length + hub.matches.women.length,
    h2h:hub.h2h.men.length + hub.h2h.women.length, sim:hub.sim.length, recaps:hub.recaps || 0, previews:specs.length};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)){
  const base = siteBase(ROOT, process.env.GITHUB_REPOSITORY);
  const n = buildPages(ROOT, base);
  console.log(`Static pages: ${n.men} men's and ${n.women} women's teams, ${n.matches} matches, ${n.h2h} head-to-heads, ${n.sim} tournaments` + (base ? `, sitemap for ${base}` : ' (address unknown: no sitemap)'));
}
