// Runs the site's own rating model in Node, so the forecasts the nightly job records are exactly the ones the site
// shows. The page's script is loaded into a sandbox with just enough of a browser around it to start.
import fs from 'node:fs';
import vm from 'node:vm';

function stubElement(){
  const el = {innerHTML:'', textContent:'', value:'', dataset:{}, style:{},
    classList:{toggle(){}, add(){}, remove(){}}, setAttribute(){}, removeAttribute(){}, getAttribute(){ return null; },
    addEventListener(){}, getContext(){ return {}; }, closest(){ return null; }, querySelector(){ return stubElement(); },
    querySelectorAll(){ return []; }, remove(){}, focus(){}, setSelectionRange(){}, appendChild(){}};
  return el;
}

export function loadModel(htmlPath){
  const html = fs.readFileSync(htmlPath, 'utf8');
  const js = html.split('<script>').pop().split('</script>')[0];
  const els = {};
  const ctx = vm.createContext({
    console, Math, Date, JSON, Map, Set, Array, Object, Number, String, Promise, URLSearchParams, Intl,
    Float64Array, Int32Array, Uint8Array, Uint16Array,
    setTimeout: () => 0, clearTimeout: () => {},
    window: {addEventListener(){}, scrollTo(){}}, location: {hash:'#/', href:'http://localhost/#/'}, navigator: {},
    getComputedStyle: () => ({getPropertyValue: () => ''}),
    localStorage: {getItem(){ return null; }, setItem(){}},
    fetch: () => Promise.resolve({ok:false, json: async () => null}),
    Papa: {parse(){}}, Chart: function(){ this.destroy = () => {}; },
    document: {getElementById: id => els[id] || (els[id] = stubElement()), querySelectorAll: () => [], querySelector: () => stubElement(),
      createElement: () => stubElement(), head: stubElement(), body: stubElement(), addEventListener(){},
      documentElement: {dataset:{}, style:{}}, title:''}
  });
  vm.runInContext(js, ctx, {filename:'index.html'});
  const run = code => vm.runInContext(code, ctx);
  return {
    run,
    /* Load one archive from the compact file the job writes. */
    load(g, compact){
      ctx.__compact = compact; ctx.__g = g;
      run(`(() => { const g = __g, src = decodeCompact(__compact);
        const m = normalize(src.rows, g);
        state.eras[g] = setWeights(m, g); state.matches[g] = m;
        state.bounds[g] = {min:m[0].ts, max:m[m.length-1].ts};
        state.dataInfo[g] = {source:'build', meta:src.meta};
        state.upstreamNames[g] = src.former && src.former.length ? 'ok' : 'unavailable';
        state.former[g] = buildFormer(src.former);
        state.shootouts[g] = new Map();
        (src.shootouts || []).forEach(r => { if (r.date && r.winner) state.shootouts[g].set(r.date+'|'+teamAlias(r.home_team, g)+'|'+teamAlias(r.away_team, g), teamAlias(r.winner, g)); });
      })()`);
    },
    /* The current table at default settings, for the static team pages: every rated team with its rank, tier, band,
       last five results and any tournament it is drawn in. */
    table(g){
      ctx.__g = g;
      return run(`(() => {
        state.gender = __g; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.confs = new Set();
        state.fifaFilter = DEFAULTS.fifaFilter; state.historicalNames = DEFAULTS.historicalNames; state.maxBand = DEFAULTS.maxBand;
        state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds[__g].max; state.cache = {key:null};
        const c = getRatings();
        const drawn = key => TOURNAMENTS.filter(T => T.gender === __g && T.status !== 'rewind' && (!T.end || Date.parse(T.end+'T23:59:59Z') >= state.asOf))
          .filter(T => Object.values(T.groups).some(ts => ts.some(t => keyOfName(t) === key))).map(T => T.name);
        return {asOf:fmtDate(state.asOf), teams:c.table.length, rows:c.all.filter(r => !r.island).map(r => ({team:r.team, key:r.key,
          rating:Math.round(r.rating), band:Math.round(r.band), rank:r.rank, tier:r.tier || null, conf:r.conf, mp:r.mp,
          confName:CONF[r.conf] ? CONF[r.conf].full : '', provisional:r.provisional,
          last:(c.history.get(r.key) || []).slice(-5).map(x => ({date:fmtDate(x.ts), opp:x.oppName, gf:x.gf, ga:x.ga, comp:x.tournament})),
          drawn:drawn(r.key)}))};
      })()`);
    },
    /* The unofficial sides at default settings, for their plain pages (Seb, 28 Dec 2026): each side's rating and band
       (rated one way, never ranked), its matches in the window, its last five results, the confederation it would
       belong to by geography and the bodies it belongs to today, each with its logo under badges/ (B is
       badges/index.json). island: a side whose group has no match against a FIFA member in the window, so its rating
       means nothing against anyone else. Call table(g) first. */
    unofficial(g, B){
      ctx.__g = g; ctx.__B = B || {};
      return run(`(() => {
        BADGE_ERAS = __B.eras || {}; BADGE_WIKI = __B.wiki || {};
        const ts = state.asOf, u = unoffRun(), w0 = state.windowYears;
        state.windowYears = 0; state.cache = {key:null}; const all = unoffRun(); state.windowYears = w0; state.cache = {key:null};
        /* every side with a match: today's rating where it played inside the window, else its all-time one (allTime) */
        const rows = u.rows.concat(all.rows.filter(r => !u.byKey.has(r.key)).map(r => Object.assign({}, r, {allTime:true})));
        return rows.map(r => { const src = r.allTime ? all : u, h = src.history.get(r.key) || [], geo = geoConf(r.key), A = all.byKey.get(r.key);
          return {team:r.team, key:r.key, rating:Math.round(r.rating*10)/10, band:Math.round(r.band), mp:r.mp, mpAll:A ? A.mp : r.mp, island:!!r.island, allTime:!!r.allTime,
            first:A && (all.history.get(r.key) || [])[0] ? fmtDate(all.history.get(r.key)[0].ts) : '',
            geo, geoName:geo && CONF[geo] ? CONF[geo].name : '', groupWith:(r.groupWith || []).map(dn),
            last:h.slice(-5).map(x => ({date:fmtDate(x.ts), opp:x.oppName, gf:x.gf, ga:x.ga, comp:x.tournament})),
            bodies:bodiesOf(r.key, ts, true).map(({b, former}) => { const e = badgeEraOf('conf-' + b.key, 'conf', ts);
              return {key:b.key, name:b.name, full:b.full, former, logo:e ? {file:'eras/' + e.file, label:e.label} : null}; })}; });
      })()`);
    },
    /* Every pair of teams that has met, all time, counted the way the site's Head to head page counts them: lineages
       (West Germany is Germany), penalty shoot-outs as wins, every competition. A match awarded without being played
       is a meeting and a win for the side it was awarded to, with no goals; an abandoned match, or one the records
       disagree on (dis, with when for its day), is listed (un) and not counted. n is the meetings counted (played plus awarded), meets the played ones, un the unrated ones in
       date order. Call table(g) first. Pairs with fewer than min meetings are left out unless listed in keep
       (["keyA|keyB", ...], either order); a pair with no meeting counted is always left out. */
    pairs(g, min, keep){
      ctx.__g = g; ctx.__min = min; ctx.__keep = keep || [];
      return run(`(() => {
        const keep = new Set(__keep), ms = state.matches[__g] || [], P = new Map();
        for (const m of ms){
          if (m.ts > state.asOf || !state.comps.has(m.cat)) continue;   // unrated matches too: they are sorted out below
          namesFor(m);
          const h = m._h, a = m._a; if (!h || !a || h === a) continue;
          const [k1, k2] = h < a ? [h, a] : [a, h], id = k1+'|'+k2;
          let p = P.get(id); if (!p){ p = {k1, k2, list:[], un:[]}; P.set(id, p); }
          (m.unrated ? p.un : p.list).push(m);
        }
        const awardTo = m => m.awarded ? (m.awarded[0] > m.awarded[1] ? m._hn : m.awarded[1] > m.awarded[0] ? m._an : '') : '';
        const award = m => m.awarded ? {score:Math.max(...m.awarded)+'–'+Math.min(...m.awarded), to:awardTo(m)} : null;
        const out = [];
        for (const p of P.values()){
          const wo = m => m.walkover && m.awarded && m.awarded[0] !== m.awarded[1] ? ((m.awarded[0] > m.awarded[1]) === (m._h === p.k1) ? 1 : -1) : 0;
          const nWo = p.un.filter(wo).length, n = p.list.length + nWo;
          if (!n || (n < __min && !keep.has(p.k1+'|'+p.k2) && !keep.has(p.k2+'|'+p.k1))) continue;
          let w1 = 0, w2 = 0, d = 0, g1 = 0, g2 = 0, comp = 0;
          const meets = p.list.map(m => {
            const oneHome = m._h === p.k1, s1 = oneHome ? m.hs : m.as, s2 = oneHome ? m.as : m.hs;
            const pen = shootoutWinner(m), pk = pen ? keyOfName(pen) : null;
            const r = s1 > s2 ? 1 : s1 < s2 ? -1 : pk ? (pk === p.k1 ? 1 : -1) : 0;
            if (r > 0) w1++; else if (r < 0) w2++; else d++;
            g1 += s1; g2 += s2; if (m.tournament !== 'Friendly') comp++;
            return {date:fmtDate(m.ts), home:m._hn, away:m._an, hs:m.hs, as:m.as, r, pen:!!pk, s1, s2,
              tournament:compName(m.tournament), city:m.city, country:m.country, neutral:venueSide(m) === 0, award:award(m)};
          });
          const un = p.un.map(m => { const r = wo(m);
            if (r > 0) w1++; else if (r < 0) w2++; if (r && m.tournament !== 'Friendly') comp++;
            return {date:fmtDate(m.ts), home:m._hn, away:m._an, hs:m.hs, as:m.as, r, wo:!!r, ab:!!m.ab, dis:m.disputed || '', when:m.when || '',
              tournament:compName(m.tournament), city:m.city, country:m.country, neutral:venueSide(m) === 0, award:award(m)};
          });
          const nDis = un.filter(x => x.dis).length;
          out.push({k1:p.k1, k2:p.k2, n, w1, w2, d, g1, g2, comp, meets, un, nWo, nAb:un.length - nWo - nDis, nDis});
        }
        return out;
      })()`);
    },
    /* Lineage key and display name of a team as the fixtures name it, and the site's name for a competition. Call
       table(g) first, so the right game is set. */
    keyOf(name){ ctx.__n = name; return run('keyOfName(__n)'); },
    compName(t){ ctx.__n = t; return run('compName(__n)'); },
    analytics(){ return run('SITE.analytics || ""'); },
    /* Every tournament on the Simulator, played 10,000 times exactly as the Simulator page plays it with no results
       fixed (same ratings, same seed), so a static page shows the same chances a visitor sees. Each one returns its
       teams sorted by the chance in the last column (winning it, going up or qualifying). The page's script
       normally yields between batches of runs with setTimeout; here batches run back to back. */
    simulations(g, runs){
      ctx.__g = g; ctx.__runs = runs || 10000;
      const saved = ctx.setTimeout; ctx.setTimeout = f => { f(); return 0; };
      try {
        return run(`(() => {
          state.gender = __g; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.confs = new Set();
          state.fifaFilter = DEFAULTS.fifaFilter; state.historicalNames = DEFAULTS.historicalNames; state.maxBand = DEFAULTS.maxBand;
          state.rankBy = DEFAULTS.rankBy;
          const today = state.bounds[__g].max, out = [];
          for (const T of TOURNAMENTS.filter(t => t.gender === __g)){
            state.asOf = T.status === 'rewind' ? Date.parse(T.start+'T00:00:00Z') - DAY : today; state.cache = {key:null};
            const c = getRatings(), P = prepareTournament(T, c, {});
            state.asOf = today; state.cache = {key:null};
            const seed = T.id+'|'+JSON.stringify({})+'|'+fmtDate(state.asOf)+'|'+state.windowYears+'|'+[...state.comps].sort().join(',');
            let R = null; simulate(P, __runs, seed, r => { R = r; });
            if (!R) continue;
            const N = R.nStage, KO = T.knockout || [];
            const col = T.league ? 'Champion' : KO.length ? 'Winner' : (T.winnerCol || 'Group winner');
            const rows = R.names.map((t, i) => { const inf = P.info.get(t); const f = flagOf(inf.name, Infinity);
              return {team:dn(inf.name), key:inf.row ? inf.row.key : null, flag:f ? {file:f.file, ar:flagAr(f.file)} : null,
                p:R.reach[i][N - 1] / R.runs, first:KO.length ? R.reach[i][0] / R.runs : null}; })
              .sort((a, b) => b.p - a.p || (b.first || 0) - (a.first || 0) || a.team.localeCompare(b.team));
            out.push({id:T.id, name:T.name, short:T.short, where:T.where || '', status:T.status, start:T.start || '', end:T.end || '',
              note:T.note || '', col, firstKo:KO.length ? KO[0].name : '', runs:R.runs, rows,
              hosts:((T.qualify && T.qualify.hosts) || []).map(dn)});
          }
          return out;
        })()`);
      } finally { ctx.setTimeout = saved; }
    },
    /* The all-time records the Records page shows (upsets, biggest wins, runs, each country's highest rating), plus
       today's table next to the FIFA method and World Elo as the Compare page works them out. Names are as they were
       at the time, with today's side in brackets (West Germany (Germany)). Call table(g) first. */
    records(g, n){
      ctx.__g = g; ctx.__n = n || 30;
      return run(`(() => {
        state.historicalNames = true; state.cache = {key:null};
        const D = recordsData(__g), N = __n, iso = ts => new Date(ts).toISOString().slice(0, 10);
        const nm = t => nameText(t), key = t => keyOfName(archiveName(t));
        const upsets = D.rows.filter(x => x.m.hs !== x.m.as && x.hRd < 100 && x.aRd < 100).map(x => { const p = probsFromE(x.exp), hw = x.m.hs > x.m.as;
            return {x, p:hw ? p.home : p.away, w:hw ? x.hn : x.an, l:hw ? x.an : x.hn, s:hw ? x.m.hs+'–'+x.m.as : x.m.as+'–'+x.m.hs}; })
          .sort((a, b) => a.p - b.p).slice(0, N)
          .map(u => ({date:iso(u.x.ts), w:nm(u.w), l:nm(u.l), wk:key(u.w), lk:key(u.l), s:u.s, comp:compName(u.x.m.tournament), p:u.p, home:u.x.m.hs > u.x.m.as ? u.w : u.l}));
        const wins = D.rows.map(x => ({x, d:Math.abs(x.m.hs - x.m.as), w:x.m.hs > x.m.as ? x.hn : x.an, l:x.m.hs > x.m.as ? x.an : x.hn,
            s:Math.max(x.m.hs, x.m.as)+'–'+Math.min(x.m.hs, x.m.as), top:Math.max(x.m.hs, x.m.as)})).filter(u => u.d > 0)
          .sort((a, b) => b.d - a.d || b.top - a.top).slice(0, N)
          .map(u => ({date:iso(u.x.ts), w:nm(u.w), l:nm(u.l), wk:key(u.w), lk:key(u.l), s:u.s, comp:compName(u.x.m.tournament)}));
        const lastTs = new Map(); D.rows.forEach(x => { lastTs.set(x.h, x.ts); lastTs.set(x.a, x.ts); });
        /* A match awarded without being played counts in the runs, so it can be a team's latest match there too. */
        (state.matches[__g] || []).forEach(m => { if (!m.walkover || !m.awarded || !state.comps.has(m.cat)) return; namesFor(m);
          for (const k of [m._h, m._a]) if (k && !(lastTs.get(k) > m.ts)) lastTs.set(k, m.ts); });
        const run = kind => D.streaks.filter(s => s.kind === kind).sort((a, b) => b.n - a.n || a.from - b.from).slice(0, N)
          .map(s => ({team:nm(s.nm), k:s.k, n:s.n, from:iso(s.from), to:iso(s.to), going:lastTs.get(s.k) === s.to}));
        const peaks = D.peak.slice().sort((a, b) => b.r - a.r).map(u => ({team:nm(u.nm), k:u.k, r:Math.round(u.r), date:iso(u.ts), year:new Date(u.ts).getUTCFullYear()}));
        const c = getRatings(), F = fifaMethod(__g, state.asOf), E = plainElo(__g, state.asOf);
        const rows = c.all.filter(r => r.rank && !infoFor(r.key).defunct && E.has(r.key));
        const eloRank = new Map(rows.slice().sort((a, b) => E.get(b.key) - E.get(a.key)).map((r, i) => [r.key, i + 1]));
        /* FIFA-method places among the same teams Formline ranks, so the three columns count the same field. */
        const inF = rows.filter(r => F && F.byKey.get(r.key) && F.byKey.get(r.key).rank).sort((a, b) => F.byKey.get(a.key).rank - F.byKey.get(b.key).rank);
        const fifaRank = new Map(inF.map((r, i) => [r.key, i + 1]));
        const compare = rows.map(r => ({team:dn(r.key), k:r.key, rank:r.rank, rating:Math.round(r.rating), fifa:fifaRank.get(r.key) || null, elo:eloRank.get(r.key)}))
          .sort((a, b) => a.rank - b.rank);
        return {upsets, wins, winRuns:run('w'), unbeaten:run('u'), peaks, compare, asOf:iso(state.asOf), first:iso(D.rows[0].ts), matches:D.rows.length};
      })()`);
    },
    /* Today's flag for a team, for the link-preview images: the file name in flags/ and its width-to-height ratio. */
    flag(name){ ctx.__n = name; return run(`(() => { const f = flagOf(__n, Infinity); return f ? {file:f.file, ar:flagAr(f.file)} : null; })()`); },
    /* The flag a team flew on a date (yyyy-mm-dd), for the plain match pages' past meetings. blur: a flag the site
       shows blurred (FLAG_BLUR), which the plain pages leave out. Call table(g) first, so the right game is set. */
    flagAt(name, date){ ctx.__n = name; ctx.__d = date; return run(`(() => { const f = flagOf(__n, Date.parse(__d + 'T12:00:00Z')); return f ? {file:f.file, ar:flagAr(f.file), blur:FLAG_BLUR.has(f.file)} : null; })()`); },
    /* Today's marks for the plain team pages (5 Dec 2026, Seb: the flag, shirt crest, association badge and
       confederation logo all there, as on the full site): each {file, label} with file under badges/, or null when
       none is found. B is badges/index.json. Call table(g) first. */
    badges(name, B){
      ctx.__n = name; ctx.__B = B || {};
      return run(`(() => {
        BADGE_ERAS = __B.eras || {}; BADGE_WIKI = __B.wiki || {};
        const key = keyOfName(__n), slug = teamBadgeSlug(__n), ts = state.asOf;
        const era = (s, kinds) => { let hit; for (const k of kinds){ hit = badgeEraOf(s, k, ts); if (hit !== undefined) break; }
          return hit ? {file:'eras/' + hit.file, label:hit.label} : hit; };
        const wiki = (t, label) => t && BADGE_WIKI[t] ? {file:'wiki/' + BADGE_WIKI[t], label} : null;
        let crest = era(slug, state.gender === 'women' ? ['crest-women', 'crest'] : ['crest']);
        if (crest === undefined) crest = wiki(badgeTitle(__n), dn(__n) + ' crest');
        let fa = era(slug, ['fa']);
        if (fa === undefined) fa = wiki(assocWikiTitle(__n) || assocImgUrl(__n), dn(__n) + ' association logo');   // an unofficial side's body (ASSOC_WIKI)
        fa = fa || null;
        const i0 = infoFor(key), conf = i0.conf === 'UNKNOWN' ? null : poolOf(key, ts), C = conf && CONF[conf] ? CONF[conf] : null;
        let cl = C ? era('conf-' + badgeSlug(conf), ['conf']) : null;
        if (C && cl === undefined) cl = wiki(CONF_WIKI[conf], C.full + ' logo');
        return {crest:crest || null, fa, conf:C ? {code:conf, name:C.name, full:C.full, logo:cl || null} : null};
      })()`);
    },
    /* Trophies and best finishes for the plain team pages, as on the full site's team page (teamTrophies): the main
       competitions and the rest, each line with its titles or best finish and the editions behind it (links to the
       full site). Call table(g) first. */
    trophies(key){
      ctx.__k = key;
      return run(`(() => {
        let L = []; try { L = teamTrophies(__k); } catch(err){ L = []; }
        const now = dn(__k), times = n => n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times';
        const runs = list => { const G = []; list.forEach(x => { const as = x.as && x.as !== now ? x.as : '';
            if (G.length && G[G.length - 1].as === as) G[G.length - 1].eds.push(x); else G.push({as, eds:[x]}); });
          return G.map(g => ({as:g.as, eds:g.eds.map(x => ({label:x.e.label, href:editionHref(x.e), shared:!!x.shared}))})); };
        const when = list => list.length <= 6 ? {all:runs(list)} : {first:runs(list.slice(0, 1)), recent:runs(list.slice(-4))};
        const row = Ln => { const t = Ln.titles.length, sh = Ln.titles.filter(x => x.shared).length;
          return {name:Ln.names.slice().reverse().map(compName).join(' / '), apps:Ln.apps, titles:t,
            best:t ? 'Champions' : Ln.best ? Ln.best.label : '',
            sub:t ? times(t) + (sh ? ', ' + (sh === t ? (t === 1 ? 'shared' : 'all shared') : sh + ' shared') : '') : Ln.best && Ln.best.eds.length > 1 ? times(Ln.best.eds.length) : '',
            when:t ? when(Ln.titles) : Ln.best ? when(Ln.best.eds) : null}; };
        const MAIN = ['wc', 'cont', 'olympics', 'intercont', 'nl', 'premier', 'subreg'];
        const main = L.filter(Ln => MAIN.includes(Ln.cat)), more = L.filter(Ln => !main.includes(Ln))
          .sort((a, b) => b.titles.length - a.titles.length || (b.best ? b.best.v : 0) - (a.best ? a.best.v : 0) || b.apps - a.apps);
        return {titles:L.reduce((n, Ln) => n + Ln.titles.length, 0), comps:L.filter(Ln => Ln.titles.length).length,
          main:main.map(row), more:more.map(row), moreTitles:more.reduce((n, Ln) => n + Ln.titles.length, 0)};
      })()`);
    },
    /* Forecasts for a list of fixtures with the site's default settings and the latest ratings. */
    forecast(g, fixtures){
      ctx.__g = g; ctx.__fx = fixtures;
      return run(`(() => {
        state.gender = __g; state.windowYears = DEFAULTS.windowYears; state.comps = new Set(COMP_ORDER); state.confs = new Set();
        state.fifaFilter = DEFAULTS.fifaFilter; state.historicalNames = DEFAULTS.historicalNames; state.maxBand = DEFAULTS.maxBand;
        state.rankBy = DEFAULTS.rankBy; state.asOf = state.bounds[__g].max; state.cache = {key:null};
        const c = getRatings();
        return __fx.map(fx => { const pr = fixturePrediction(c, fx);
          if (!pr.p) return null;
          return {p:[pr.p.home, pr.p.draw, pr.p.away], xg:pr.sl.xg, likely:(pr.sl.pick || pr.sl.top[0])[0]+'-'+(pr.sl.pick || pr.sl.top[0])[1], side:pr.side,
            ratings:[pr.rh.rating, pr.ra.rating], bands:[pr.rh.band, pr.ra.band], asOf:fmtDate(state.asOf)}; });
      })()`);
    }
  };
}
