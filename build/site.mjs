// Puts together the folder that is published as the site (Seb, 12 Nov 2026: the nightly job builds the finished site
// and puts it online directly; claude/private-method-decisions.md).
//
// Until now the site was the repository itself: whatever was committed was served, the build scripts included. This
// script copies only what a visitor's browser needs into _site/, and adds the ratings files worked out by
// build/precompute.mjs under r/. Those files are never committed.
//
// Usage: node build/site.mjs
//   SITE_OUT=<dir>         where to write (default _site/)
//   PRECOMPUTE_OUT=<dir>   where the ratings files are (default _precompute/); left out with a note if missing
//
// What is copied: every file git tracks, except the ones listed in NOT_SITE. Going by git's list rather than by what
// is lying in the folder means a stray file on the build machine can never end up online.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {siteRoutes} from './lib/routes.mjs';
import {loadModel} from './lib/model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* Folders and files that are part of the project but not of the site. */
export const NOT_SITE = ['.github/', 'build/', 'tools/', 'docs/', 'Claude outputs/', 'node_modules/', '_site/', '_precompute/', '_social_tmp/',
  '.gitignore', '.gitattributes', 'README.md', 'package.json', 'package-lock.json'];   // LICENSE stays: the footer points at it
/* Where the ratings files sit on the site. */
export const RATINGS_DIR = 'r';
/* index.html's script that sets the page's base address (see buildSite) */
export const BASE_JS = /<script>[^<]*document\.write\('<base href="\/">'\);\s*<\/script>\n?/;

export const isSiteFile = f => !NOT_SITE.some(x => x.endsWith('/') ? f.startsWith(x) : f === x) && !f.startsWith(RATINGS_DIR + '/');

/* The files git tracks, or (outside a git checkout, as in the tests) every file under the folder. */
export function trackedFiles(root){
  try { return execFileSync('git', ['-C', root, 'ls-files', '-z'], {maxBuffer:64 * 1024 * 1024, stdio:['ignore', 'pipe', 'ignore']}).toString().split('\0').filter(Boolean); }
  catch (e){
    const out = [], walk = d => { for (const e of fs.readdirSync(path.join(root, d), {withFileTypes:true})){
      const rel = d ? d + '/' + e.name : e.name; if (e.name === '.git') continue;
      if (e.isDirectory()) walk(rel); else if (e.isFile()) out.push(rel); } };
    walk(''); return out; }
}

/* Copies the site into `out` (emptied first) and the ratings files into out/r. Returns what was done. */
/* The published page without the rating engine. In index.html the engine sits between the marks ENGINE< and >ENGINE
   (written as comments), whole functions and the fallbacks inside functions that read the build's files; a note
   ENGINE-OFF: ... :ENGINE-OFF holds the code that takes a fallback's place. Here every marked part is cut out, every
   note becomes code, and the page's ENGINE switch is set to false. Then the check: no name that was declared inside a
   cut part may still be used by what is left (comments and text in quotes aside).
   And the other way round, `orphans`: a setting or function that is still on the page, that the cut parts used, and
   that nothing left on the page uses. It is there only for the engine (a table of weights, say), so it belongs
   inside the marks; the checks in build/test.mjs hold the real page to having none.
   Returns {html, regions, bytes, names, left, orphans, comments}. */
export function stripEngine(html, keepComments){
  const B = '/*ENGINE<*/', X = '/*>ENGINE*/', on = 'const ENGINE = true;';
  if (html.split(on).length !== 2) throw new Error('STRIP_ENGINE: the page has no ENGINE switch');
  let out = '', at = 0, regions = 0, bytes = 0, comments = 0; const cut = [];
  for (;;){ const a = html.indexOf(B, at); if (a < 0) break; const b = html.indexOf(X, a);
    if (b < 0) throw new Error('STRIP_ENGINE: an ENGINE< mark without its >ENGINE');
    if (html.slice(a + B.length, b).includes(B)) throw new Error('STRIP_ENGINE: one marked part inside another');
    out += html.slice(at, a); cut.push(html.slice(a + B.length, b)); regions++; bytes += b + X.length - a; at = b + X.length; }
  out += html.slice(at);
  out = out.replace(/<!--ENGINE<-->[\s\S]*?<!--ENGINE>-->/g, () => { regions++; return ''; }).replace(/<!--ENGINE-OFF:([\s\S]*?):ENGINE-OFF-->/g, (m, text) => text);   // the same marks in the page's own HTML (a menu link)
  if (out.includes(X) || out.includes('<!--ENGINE>-->')) throw new Error('STRIP_ENGINE: a >ENGINE mark without its ENGINE<');
  /* "<!-->" ends a comment on the spot in a browser, so a mark written that way would show its last word on the page */
  if (html.includes('<!-->')) throw new Error('STRIP_ENGINE: the page holds "<!-->", which a browser shows as text');
  out = out.replace(/\/\*ENGINE-OFF:([\s\S]*?):ENGINE-OFF\*\//g, (m, code) => code.trim()).replace(on, 'const ENGINE = false;');
  /* The comments of the page's own script go too: they explain the method in plain words. Only comments that cannot
     be mistaken for anything else are taken: a block that starts a line and ends one, and a remark after the end of a
     statement that holds no quote mark. (A remark elsewhere stays; none of those describes the method.) */
  if (!keepComments){ const s0 = out.lastIndexOf('<script>'), s1 = out.indexOf('</script>', s0); let js = out.slice(s0, s1), n = 0;
    js = js.replace(/^[ \t]*\/\*(?:(?!\*\/)[\s\S])*\*\/[ \t]*\n/gm, () => { n++; return ''; });
    js = js.replace(/([;{}])[ \t]{2,}\/\/[^\n'"`]*$/gm, (m, c) => { n++; return c; });
    out = out.slice(0, s0) + js + out.slice(s1); comments = n; }
  out = out.replace(/\n[ \t]*\n([ \t]*\n)+/g, '\n\n');   // the gaps the cut parts leave
  /* what the cut parts declared: functions and top-level settings (a line that starts with the declaration) */
  const names = [...new Set(cut.flatMap(s => [...s.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/gm)].map(m => m[1] || m[2])))];
  /* the script that is left, without comments and without text in quotes (names inside those are words, not uses) */
  const start = out.lastIndexOf('<script>'), live = out.slice(start).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
  const code = live.replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''");
  /* left behind with no user: counted with the text in quotes kept, because a button's onclick="..." is a use */
  const count = text => { const c = new Map(); for (const m of text.matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*/g)) c.set(m[0], (c.get(m[0]) || 0) + 1); return c; };
  const uses = count(live), cutUses = count(cut.join('\n'));
  const orphans = [...new Set([...live.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/gm)].map(m => m[1] || m[2]))]
    .filter(n => uses.get(n) === 1 && cutUses.has(n));
  const left = names.filter(n => new RegExp('(?<![\\w$.])' + n.replace(/\$/g, '\\$') + '(?![\\w$])').test(code));
  /* and it must still be a script the browser can read */
  try { new vm.Script(out.slice(out.lastIndexOf('<script>') + 8, out.indexOf('</script>', out.lastIndexOf('<script>')))); }
  catch(e){ throw new Error('STRIP_ENGINE: what is left of the page\'s script does not parse: ' + e.message); }
  return {html:out, regions, bytes, names, left, orphans, comments};
}
export function buildSite(root, out, ratings, files, strip = process.env.STRIP_ENGINE === '1'){
  const list = (files || trackedFiles(root)).filter(isSiteFile).filter(f => fs.existsSync(path.join(root, f)));
  if (!list.includes('index.html')) throw new Error('index.html is not among the files to publish');
  fs.rmSync(out, {recursive:true, force:true});
  let bytes = 0;
  for (const f of list){ const to = path.join(out, f);
    fs.mkdirSync(path.dirname(to), {recursive:true}); fs.copyFileSync(path.join(root, f), to); bytes += fs.statSync(to).size; }
  /* The ratings files: only .json, and only when their index is there (a half-written set is left out whole). */
  let rFiles = 0, rBytes = 0;
  if (ratings && fs.existsSync(path.join(ratings, 'index.json'))){
    const walk = d => { for (const e of fs.readdirSync(path.join(ratings, d), {withFileTypes:true})){
      const rel = d ? d + '/' + e.name : e.name;
      if (e.isDirectory()) walk(rel);
      else if (e.isFile() && e.name.endsWith('.json') && e.name !== 'manifest.json'){ const to = path.join(out, RATINGS_DIR, rel);
        fs.mkdirSync(path.dirname(to), {recursive:true}); fs.copyFileSync(path.join(ratings, rel), to); rFiles++; rBytes += fs.statSync(to).size; } } };
    walk('');
  }
  /* With today's table among them, the published page is told to read it (its RATINGS_FILES switch). The project's
     own index.html is never changed. A page without the switch (an older one) is published as it is. */
  let reads = false;
  if (rFiles && ['men', 'women'].every(g => fs.existsSync(path.join(out, RATINGS_DIR, `table-${g}.json`)))){
    const file = path.join(out, 'index.html'), html = fs.readFileSync(file, 'utf8'), off = 'const RATINGS_FILES = false;';
    if (html.split(off).length === 2){ fs.writeFileSync(file, html.replace(off, 'const RATINGS_FILES = true;')); reads = true; }
  }
  /* The last stage of keeping the method private: with STRIP_ENGINE=1 the published page is written without the
     rating engine (stripEngine). Only a page that reads the files can do without it. */
  let stripped = null;
  if (strip){
    if (!reads) throw new Error('STRIP_ENGINE: the published page does not read the ratings files, so it cannot do without the engine');
    const file = path.join(out, 'index.html'), S = stripEngine(fs.readFileSync(file, 'utf8'));
    if (S.left.length) throw new Error('STRIP_ENGINE: the page still refers to parts of the engine that were cut out: ' + S.left.slice(0, 12).join(', '));
    fs.writeFileSync(file, S.html); stripped = {regions:S.regions, bytes:S.bytes, names:S.names.length, comments:S.comments, orphans:S.orphans};
  }
  /* The site's addresses (5 Dec 2026): a copy of the finished page under each page's own address (rankings.html is
     served at /rankings), with its address as the canonical one, and 404.html, which GitHub Pages serves for every
     other address (/team/Mexico), so the page opens there too and shows the right thing. No copy may take the place
     of a file or folder of the site. */
  /* Online the page always sits at the top of the site, so the script that sets its base address (kept in index.html
     for a copy opened from a folder) becomes a plain <base> tag: the browser then finds every file from the start,
     even under /team/Mexico, instead of first asking for /team/vendor/... */
  { const f = path.join(out, 'index.html'), h = fs.readFileSync(f, 'utf8');
    if (BASE_JS.test(h)) fs.writeFileSync(f, h.replace(BASE_JS, '<base href="/">\n')); }
  const R = siteRoutes(root), page = fs.readFileSync(path.join(out, 'index.html'), 'utf8'), taken = new Set(list.map(f => f.split('/')[0]));
  const base = (() => { try { return 'https://' + fs.readFileSync(path.join(root, 'CNAME'), 'utf8').trim() + '/'; } catch(e){ return null; } })();
  const copies = [];
  for (const r of R.live){ const p = R.pathOf(r);
    if (taken.has(p) || taken.has(p + '.html')) throw new Error(`addresses: the page "${r}" would take the place of ${p} on the site; give it another address in PATH_ALIAS`);
    let html = page;
    if (base){ html = html.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${base}${p}">`)
      .replace('</title>', `</title>\n<link rel="canonical" href="${base}${p}">`); }
    fs.writeFileSync(path.join(out, p + '.html'), html); copies.push(p); }
  fs.writeFileSync(path.join(out, '404.html'), page);
  const teams = R.live.includes('team') ? teamFiles(out, base, R.pathOf('team')) : [];
  const pairs = R.live.includes('h2h') ? h2hFiles(out, base, R.pathOf('h2h')) : 0;
  const matchCards = rFiles && !R.resting.has('match') ? matchFiles(out, base, root, ratings) : {n:0};
  const editionCards = editionFiles(out, base, root);
  return {files:list.length, bytes, ratings:rFiles, copies, teams, pairs, matchCards, editionCards, ratingsBytes:rBytes, reads, stripped, left:[...new Set((files || trackedFiles(root)).filter(f => !isSiteFile(f)).map(f => f.split('/')[0]))].sort()};
}

/* The small file served at a page's own address (a team, a head to head): the card from its plain page (title, description,
   picture), the address as the canonical one, and a few lines that load the site's page in its place. t.women: a women's
   page only, sent to its ?g=women address. */
function loaderPage(t, url, label, who){
  const js = s => JSON.stringify(s).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t.title || label + ' – Formline'}</title>
<meta name="description" content="${t.desc}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${t.ogt || t.title}"><meta property="og:description" content="${t.desc}">
<meta property="og:type" content="website"><meta property="og:url" content="${url}">
${t.img ? `<meta property="og:image" content="${t.img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">${t.alt ? `<meta property="og:image:alt" content="${t.alt}">` : ''}\n<meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
<base href="/">
<script>
/* the site's page, shown here with this address as its own (build/site.mjs, ${who}) */
(function(){ var c = ${js(url)};${t.women ? `
  /* a women's page only: show it as the women's one */
  if (!/[?&]g=/.test(location.search)) try { history.replaceState(null, '', location.pathname + (location.search ? location.search + '&' : '?') + 'g=women' + location.hash); } catch(e){}` : ''}
  fetch('/index.html').then(function(r){ if (!r.ok) throw r.status; return r.text(); }).then(function(h){
    if (/[?&]g=women/.test(location.search)) c = c.split('?')[0] + '?g=women';   // the women's page of a shared address
    h = h.replace('</title>', '</title>\\n<link rel="canonical" href="' + c + '">');
    document.open(); document.write(h); document.close();
  }).catch(function(){ var p = document.getElementById('plain'); if (p) p.hidden = false; });
})();
</script>
</head><body><p id="plain" hidden><a href="/${t.plain}">${label}</a> &middot; <a href="/">Formline</a></p></body></html>
`;
}

/* A page file for each team (Seb, 29 Dec 2026, instead of Cloudflare's proxy). /team/Mexico used to come from 404.html,
   so it answered with status 404: search engines skipped it and some link previews showed no card. Now team/Mexico.html
   is there (GitHub Pages serves it at /team/Mexico with status 200). A copy of the whole page for each of some 550 teams
   would be about a gigabyte, so each file is small: the team's own title, description, address and preview picture
   (from its plain page, teams/<g>/<slug>.html, which says which address it belongs to), and a few lines that load the
   site's page in its place, with the team address as the canonical one. The page then reads the address and shows the
   team, as it did from 404.html. A name shared by the men's and women's teams gets the men's card (the address without
   ?g=women is the men's page); a women's team only is sent to its ?g=women address. Returns the names written. */
export function teamFiles(out, base, dir = 'team'){
  const found = new Map(), attr = (h, re) => { const m = h.match(re); return m ? m[1] : ''; };
  for (const g of ['men', 'women']){ const d = path.join(out, 'teams', g); if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).filter(f => f.endsWith('.html') && f !== 'index.html').sort()){
      const h = fs.readFileSync(path.join(d, f), 'utf8'), m = h.match(/index\.html#\/team\/([^"?#]+)(\?g=women)?/); if (!m) continue;
      let name; try { name = decodeURIComponent(m[1]); } catch(e){ continue; }
      if (!name || /[\/\\?#%]/.test(name) || name.startsWith('.') || (found.has(name) && found.get(name).g === 'men')) continue;
      found.set(name, {g, women:!!m[2], plain:`teams/${g}/${f}`, title:attr(h, /<title>([^<]*)<\/title>/), desc:attr(h, /<meta name="description" content="([^"]*)"/),
        ogt:attr(h, /<meta property="og:title" content="([^"]*)"/), img:attr(h, /<meta property="og:image" content="([^"]*)"/),
        alt:attr(h, /<meta property="og:image:alt" content="([^"]*)"/)}); } }
  if (!found.size) return [];
  fs.mkdirSync(path.join(out, dir), {recursive:true});
  /* /team itself, where a folder of that name now sits beside team.html */
  if (fs.existsSync(path.join(out, dir + '.html'))) fs.copyFileSync(path.join(out, dir + '.html'), path.join(out, dir, 'index.html'));
  const names = [];
  for (const [name, t] of found){
    const url = (base || '/') + dir + '/' + encodeURIComponent(name) + (t.women ? '?g=women' : '');
    const html = loaderPage(t, url, name, 'teamFiles');
    fs.writeFileSync(path.join(out, dir, name + '.html'), html); names.push(name); }
  return names;
}

/* A page file for each head to head (Seb, 31 Dec 2026), like the team files: /head-to-head/England/Germany used to come
   from 404.html, so it answered with status 404 and link previews showed no card. For every plain head-to-head page
   (h2h/<g>/<a>-vs-<b>.html, every pair that has met) it writes <dir>/<A>/<B>.html with that page's title and
   description, and the same file the other way round (<dir>/<B>/<A>.html), both with the plain page's order as the
   canonical address. A pair both the men's and women's teams have played gets the men's card; a women's pair only is
   sent to its ?g=women address. /head-to-head itself keeps working. Returns how many pairs. */
export function h2hFiles(out, base, dir = 'head-to-head'){
  const found = new Map(), attr = (h, re) => { const m = h.match(re); return m ? m[1] : ''; }, bad = n => !n || /[\/\\?#%]/.test(n) || n.startsWith('.') || n === 'index';
  const escA = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  for (const g of ['men', 'women']){ const d = path.join(out, 'h2h', g); if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).filter(f => f.endsWith('.html') && f !== 'index.html').sort()){
      const h = fs.readFileSync(path.join(d, f), 'utf8'), m = h.match(/index\.html#\/h2h\/([^"?#\/]+)\/([^"?#\/]+)(\?[^"#]*)?/); if (!m) continue;
      let a, b; try { a = decodeURIComponent(m[1]); b = decodeURIComponent(m[2]); } catch(e){ continue; }
      const key = [a, b].sort().join('/');
      if (bad(a) || bad(b) || a === b || (found.has(key) && found.get(key).g === 'men')) continue;
      found.set(key, {a, b, g, women:/[?&]g=women/.test(m[3] || ''), plain:`h2h/${g}/${f}`, title:attr(h, /<title>([^<]*)<\/title>/),
        desc:attr(h, /<meta name="description" content="([^"]*)"/), ogt:attr(h, /<meta property="og:title" content="([^"]*)"/),
        img:attr(h, /<meta property="og:image" content="([^"]*)"/), alt:attr(h, /<meta property="og:image:alt" content="([^"]*)"/)}); } }
  if (!found.size) return 0;
  fs.mkdirSync(path.join(out, dir), {recursive:true});
  if (fs.existsSync(path.join(out, dir + '.html'))) fs.copyFileSync(path.join(out, dir + '.html'), path.join(out, dir, 'index.html'));
  for (const t of found.values()){
    const url = (base || '/') + dir + '/' + encodeURIComponent(t.a) + '/' + encodeURIComponent(t.b) + (t.women ? '?g=women' : '');
    const html = loaderPage(t, url, t.a + ' v ' + t.b, 'h2hFiles');
    for (const [x, y] of [[t.a, t.b], [t.b, t.a]]){ const f = path.join(out, dir, x, y + '.html');
      if (fs.existsSync(f)) continue;
      fs.mkdirSync(path.dirname(f), {recursive:true}); fs.writeFileSync(f, html); } }
  /* /head-to-head/<one team> (a team page's "Head to head" link): a card of its own, as <name>.html and <name>/index.html,
     since the folder of that team's pairs sits beside it and GitHub Pages may send the address to the folder. */
  const one = new Map();
  for (const t of found.values()) for (const n of [t.a, t.b]) if (!one.has(n) || (one.get(n) && !t.women)) one.set(n, t.women);
  for (const [n, women] of one){
    const url = (base || '/') + dir + '/' + encodeURIComponent(n) + (women ? '?g=women' : '');
    const html = loaderPage({women, plain:'h2h/index.html', img:fs.existsSync(path.join(out, 'og.png')) ? (base || '/') + 'og.png' : '', title:`${escA(n)} head to head – Formline`,
      desc:`${escA(n)} against any other national team: every meeting, and both sides\u2019 ratings, ranks and form side by side.`}, url, escA(n), 'h2hFiles');
    for (const f of [path.join(out, dir, n + '.html'), path.join(out, dir, n, 'index.html')]){ if (fs.existsSync(f)) continue;
      fs.mkdirSync(path.dirname(f), {recursive:true}); fs.writeFileSync(f, html); } }
  return found.size;
}

/* A link card for every match (Seb, 30 Dec 2026: "Card per match please"). The match page lives at /match/<date>/<home>-v-<away>,
   which used to come from 404.html, so a link pasted into a post showed the site's general card. Now each match has a
   small file there, like the team files above: its own title ("Argentina 1–2 Saudi Arabia · FIFA World Cup 2022") and a
   line saying who was favoured and what the result changed, from the page's own matchCard and the ratings files of
   each year (r/matches/<g>/<year>.json, as published), then the same few lines that load the site's page in its place.
   The picture is the match's own preview where the plain match pages have one (recent and coming matches), else the
   site's icon on a small card: a picture for each of some 60,000 matches would be well over a gigabyte. A path shared
   by a men's and a women's match gets the men's card; a women's match only is sent to its ?g=women address. */
export function matchFiles(out, base, root, ratings){
  const dir = path.join(ratings || '', 'matches');
  if (!ratings || !fs.existsSync(dir)) return {n:0};
  const t0 = Date.now(), model = loadModel(path.join(root, 'index.html')), done = new Map();
  const escA = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  try { const rec = fs.readFileSync(path.join(root, 'data', 'forecasts.json'), 'utf8'); model.run(`state.record = JSON.parse(${JSON.stringify(rec)})`); } catch(e){}
  /* The few lines every card file shares: load the site's page in its place, with the card's address as the canonical one
     (a women's match only gets ?g=women added, as its page is the women's one). */
  fs.writeFileSync(path.join(out, 'match-card.js'), `(function(){
  var l = document.querySelector('link[rel=canonical]'), c = l ? l.getAttribute('href') : location.href;
  if (document.documentElement.getAttribute('data-g') === 'women' && !/[?&]g=/.test(location.search))
    try { history.replaceState(null, '', location.pathname + (location.search ? location.search + '&' : '?') + 'g=women' + location.hash); } catch(e){}
  fetch('/index.html').then(function(r){ if (!r.ok) throw r.status; return r.text(); }).then(function(h){
    c = c.split('?')[0] + (/[?&]g=women/.test(location.search) ? '?g=women' : '');
    h = h.replace('</title>', '</title>\\n<link rel="canonical" href="' + c + '">');
    document.open(); document.write(h); document.close();
  }).catch(function(){ var p = document.getElementById('plain'); if (p) p.hidden = false; });
})();
`);
  const icon = fs.existsSync(path.join(out, 'apple-touch-icon.png')) ? (base || '/') + 'apple-touch-icon.png' : '';
  for (const g of ['men', 'women']){
    const gd = path.join(dir, g), dataFile = path.join(root, 'data', g + '.json');
    if (!fs.existsSync(gd) || !fs.existsSync(dataFile)) continue;
    model.load(g, JSON.parse(fs.readFileSync(dataFile, 'utf8')));
    model.run(`(() => { const g = ${JSON.stringify(g)}; state.gender = g; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.confs = new Set();
      state.fifaFilter = DEFAULTS.fifaFilter; state.historicalNames = DEFAULTS.historicalNames; state.maxBand = DEFAULTS.maxBand; state.rankBy = DEFAULTS.rankBy;
      state.asOf = state.bounds[g].max; state.cache = {key:null}; state.useTableFiles = true; state.ledgerFiles = {}; state.rankFiles = {}; getEditions(); })()`);
    const years = fs.readdirSync(gd).filter(f => /^\d{4}\.json$/.test(f)).map(f => +f.slice(0, 4)).sort((a, b) => a - b);
    for (const y of years){
      /* this year's file and the four before it, for each side's rank after its match before this one */
      model.run(`(() => { const F = JSON.parse(${JSON.stringify(fs.readFileSync(path.join(gd, y + '.json'), 'utf8'))}); state.ledgerFiles[${JSON.stringify(g)} + '|' + ${y}] = ledgerIndex(F);
        delete state.ledgerFiles[${JSON.stringify(g)} + '|' + ${y - 5}]; })()`);
      const cards = JSON.parse(model.run(`JSON.stringify(state.matches[${JSON.stringify(g)}].filter(m => new Date(m.ts).getUTCFullYear() === ${y}).map(m => {
        const c = matchCard(m); c.pv = [slugText(m._h), slugText(m._a), slugText(dn(m._h)), slugText(dn(m._a))]; return c; }))`));
      for (const c of cards){
        if (done.has(c.path)) continue;   // the men's card for a path both have
        done.set(c.path, g);
        const url = (base || '/') + c.path + (g === 'women' ? '?g=women' : ''), day = c.path.split('/')[1];
        const pv = [[c.pv[0], c.pv[1]], [c.pv[2], c.pv[3]]].map(([h, a]) => `previews/matches/${g}/${day}-${h}-vs-${a}.png`).find(f => fs.existsSync(path.join(out, f)));
        const img = pv ? (base || '/') + pv : icon, big = !!pv;
        const html = `<!doctype html><html lang="en"${g === 'women' ? ' data-g="women"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escA(c.title)} – Formline</title>
<meta name="description" content="${escA(c.desc)}">
<link rel="canonical" href="${escA(url)}">
<meta property="og:title" content="${escA(c.title)}"><meta property="og:description" content="${escA(c.desc)}">
<meta property="og:type" content="website"><meta property="og:url" content="${escA(url)}"><meta property="og:site_name" content="Formline">
${img ? `<meta property="og:image" content="${escA(img)}">` + (big ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : '') + '\n' : ''}<meta name="twitter:card" content="${big ? 'summary_large_image' : 'summary'}">
<base href="/">
<script src="/match-card.js"></script>
</head><body><p id="plain" hidden>${escA(c.title)}: ${escA(c.desc)} <a href="/">Formline</a></p></body></html>
`;
        const f = path.join(out, c.path + '.html'); fs.mkdirSync(path.dirname(f), {recursive:true}); fs.writeFileSync(f, html); }
    }
  }
  return {n:done.size, women:[...done.values()].filter(g => g === 'women').length, ms:Date.now() - t0};
}

/* A link card for every edition of every competition (Seb, 31 Dec 2026: tournament pages as files of their own). The
   edition page lives at /competition/<competition>/<first day>, which came from 404.html, so search engines skipped it and
   a pasted link showed the site's general card. Now each edition has a small file there, like the match cards: its own
   title ("2026 FIFA World Cup") and a line saying when and where it was played and who won it, from the page's own
   editionCard, then match-card.js, which loads the site's page in its place. Written from the match lists alone, so it
   needs no ratings files. A path both have gets the men's card; a women's edition only is sent to its ?g=women address. */
const CARD_JS = `(function(){
  var l = document.querySelector('link[rel=canonical]'), c = l ? l.getAttribute('href') : location.href;
  if (document.documentElement.getAttribute('data-g') === 'women' && !/[?&]g=/.test(location.search))
    try { history.replaceState(null, '', location.pathname + (location.search ? location.search + '&' : '?') + 'g=women' + location.hash); } catch(e){}
  fetch('/index.html').then(function(r){ if (!r.ok) throw r.status; return r.text(); }).then(function(h){
    c = c.split('?')[0] + (/[?&]g=women/.test(location.search) ? '?g=women' : '');
    h = h.replace('</title>', '</title>\\n<link rel="canonical" href="' + c + '">');
    document.open(); document.write(h); document.close();
  }).catch(function(){ var p = document.getElementById('plain'); if (p) p.hidden = false; });
})();
`;
export function editionFiles(out, base, root){
  /* a site without real match lists (the tests' small sites) gets no edition cards rather than a failed build */
  try { return editionFilesIn(out, base, root); } catch(e){ return {n:0, error:String(e && e.message || e)}; }
}
function editionFilesIn(out, base, root){
  if (!['men', 'women'].some(g => fs.existsSync(path.join(root, 'data', g + '.json')))) return {n:0};
  let model; try { model = loadModel(path.join(root, 'index.html')); } catch(e){ return {n:0}; }   // a page without the engine (a test site)
  const t0 = Date.now(), done = new Map();
  const escA = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  if (!fs.existsSync(path.join(out, 'match-card.js'))) fs.writeFileSync(path.join(out, 'match-card.js'), CARD_JS);
  const icon = fs.existsSync(path.join(out, 'apple-touch-icon.png')) ? (base || '/') + 'apple-touch-icon.png' : '';
  for (const g of ['men', 'women']){
    const dataFile = path.join(root, 'data', g + '.json'); if (!fs.existsSync(dataFile)) continue;
    model.load(g, JSON.parse(fs.readFileSync(dataFile, 'utf8')));
    const cards = JSON.parse(model.run(`(() => { const g = ${JSON.stringify(g)}; state.gender = g; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER);
      state.confs = new Set(); state.fifaFilter = DEFAULTS.fifaFilter; state.historicalNames = DEFAULTS.historicalNames; state.asOf = state.bounds[g].max; state.cache = {key:null};
      return JSON.stringify(getEditions().list.map(e => { try { return editionCard(e); } catch(err){ return null; } }).filter(Boolean)); })()`));
    for (const c of cards){
      const [, comp, key] = c.path.split('/');
      if (!comp || /[\/\\?#%]/.test(comp) || comp.startsWith('.') || !/^[\w-]+$/.test(key || '') || done.has(c.path)) continue;
      done.set(c.path, g);
      const url = (base || '/') + 'competition/' + encodeURIComponent(comp) + '/' + key + (g === 'women' ? '?g=women' : '');
      const html = `<!doctype html><html lang="en"${g === 'women' ? ' data-g="women"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escA(c.title)} – Formline</title>
<meta name="description" content="${escA(c.desc)}">
<link rel="canonical" href="${escA(url)}">
<meta property="og:title" content="${escA(c.title)}"><meta property="og:description" content="${escA(c.desc)}">
<meta property="og:type" content="website"><meta property="og:url" content="${escA(url)}"><meta property="og:site_name" content="Formline">
${icon ? `<meta property="og:image" content="${escA(icon)}">\n` : ''}<meta name="twitter:card" content="summary">
<base href="/">
<script src="/match-card.js"></script>
</head><body><p id="plain" hidden>${escA(c.title)}: ${escA(c.desc)} <a href="/">Formline</a></p></body></html>
`;
      const f = path.join(out, 'competition', comp, key + '.html'); fs.mkdirSync(path.dirname(f), {recursive:true}); fs.writeFileSync(f, html); }
  }
  return {n:done.size, women:[...done.values()].filter(g => g === 'women').length, ms:Date.now() - t0};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)){
  const out = process.env.SITE_OUT || path.join(ROOT, '_site'), ratings = process.env.PRECOMPUTE_OUT || path.join(ROOT, '_precompute');
  const R = buildSite(ROOT, out, ratings), mb = n => (n / 1048576).toFixed(1) + ' MB';
  console.log(`Site: ${R.files} files, ${mb(R.bytes)} in ${path.relative(ROOT, out) || out}`);
  console.log(R.ratings ? `Ratings files: ${R.ratings}, ${mb(R.ratingsBytes)} under ${RATINGS_DIR}/` : 'Ratings files: none found, so none published (run build/precompute.mjs first)');
  console.log(R.reads ? "The published page reads today's table from its file." : 'The published page works the table out itself (no table file, or no switch in the page).');
  console.log(R.stripped ? `The rating engine is not on the published page: ${R.stripped.regions} marked parts cut out (${(R.stripped.bytes / 1024).toFixed(0)} KB, ${R.stripped.names} functions and settings) with ${R.stripped.comments} comments, and nothing left refers to them.` : 'The rating engine is on the published page (STRIP_ENGINE=1 leaves it out).');
  console.log(`Addresses: ${R.copies.length} pages under their own address (${R.copies.join(', ')}), ${R.teams.length} team files under team/, ${R.pairs} head-to-head pairs under head-to-head/ (both ways round), ${R.editionCards ? R.editionCards.n : 0} edition cards under competition/, ${R.matchCards.n} match cards under match/ (${((R.matchCards.ms || 0) / 1000).toFixed(0)} s), and 404.html for the rest`);
  console.log('Not published: ' + R.left.join(', '));
}
