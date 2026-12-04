/* The site's pages resting for now (Seb, 4 Dec 2026): index.html's RESTING list, read here so that the static pages
   and the posts the build writes link elsewhere while a page rests, and back to it once it is taken off the list. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const cache = new Map();

export function restingRoutes(root = path.join(HERE, '..', '..')){
  if (cache.has(root)) return cache.get(root);
  let out = new Set();
  try {
    const s = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), m = s.match(/const RESTING = new Set\(\[([^\]]*)\]\)/);
    if (m) out = new Set([...m[1].matchAll(/'([a-z0-9]+)'/g)].map(x => x[1]));
  } catch(e){}
  cache.set(root, out);
  return out;
}

export const isResting = (route, root) => restingRoutes(root).has(route);
