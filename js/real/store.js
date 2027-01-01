// Map data for the real places in use, kept beside the street rather than in it, so that undo and autosave stay small.
const ALL = new Map(), KEY = 'street-generator-place-';
export const placeOf = st => st?.real ? ALL.get(st.real) || null : null;
export const addPlace = (key, geo) => { ALL.set(key, geo); return key };
/** remember one place between visits; older ones make room */
export function keepPlace(key) { try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY) && k !== KEY + key) localStorage.removeItem(k); if (ALL.has(key) && !localStorage.getItem(KEY + key)) localStorage.setItem(KEY + key, JSON.stringify(ALL.get(key))) } catch { } }
export function recallPlace(key) { if (!key || ALL.has(key)) return ALL.has(key); try { const g = JSON.parse(localStorage.getItem(KEY + key)); if (good(g)) { ALL.set(key, g); return true } } catch { } return false }
export const good = g => { const ring = a => Array.isArray(a) && a.every(q => Array.isArray(q.p) && q.p.every(p => isFinite(p[0]) && isFinite(p[1]))); return !!g && g.v === 1 && g.half > 0 && ['roads', 'bld', 'green', 'water'].every(k => ring(g[k])) && Array.isArray(g.trees) };
