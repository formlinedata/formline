/* The site's addresses (Seb, 5 Dec 2026): index.html's PAGE_FILES (the pages published under an address of their own,
   formlinedata.com/rankings) and PATH_ALIAS (the pages whose name belongs to a folder of the site), read here
   so that the build publishes those copies (build/site.mjs) and the plain pages and sitemap link to them
   (build/pages.mjs). A page resting for now (build/lib/resting.mjs) gets no copy and no link. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export function siteRoutes(root = path.join(HERE, '..', '..')){
  let pages = [], alias = {}, resting = new Set();
  try {
    const s = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const m = s.match(/const PAGE_FILES = \[([^\]]*)\]/), a = s.match(/const PATH_ALIAS = \{([^}]*)\}/);
    if (m) pages = [...m[1].matchAll(/'([a-z0-9]+)'/g)].map(x => x[1]);
    if (a) for (const x of a[1].matchAll(/([a-z0-9]+):'([a-z0-9-]+)'/g)) alias[x[1]] = x[2];
    const r = s.match(/const RESTING = new Set\(\[([^\]]*)\]\)/);   // as build/lib/resting.mjs reads it
    if (r) resting = new Set([...r[1].matchAll(/'([a-z0-9]+)'/g)].map(x => x[1]));
  } catch(e){}
  return {pages, alias, resting, pathOf:r => alias[r] || r, live:pages.filter(r => !resting.has(r))};
}
