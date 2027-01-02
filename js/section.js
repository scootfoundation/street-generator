// Cross-section editor: an elevation drawn to scale. Drag an edge to change a width, click a strip to edit it.
import { TYPES, width, checks } from './model.js';
const P = {
  person: (x, h = 1.72, c = '#3c4347') =>
    `<g fill="${c}" transform="translate(${x} 0) scale(${h / 1.72})"><circle cy="-1.58" r=".13"/><path d="M-.22-1.36Q0-1.46.22-1.36L.25-.78.16-.76.14 0H.02L0-.7-.02 0H-.14L-.16-.76-.25-.78Z"/></g>`,
  bike: x =>
    P.person(x, 1.5, '#2f5d45').replace('translate(' + x + ' 0)', `translate(${x} -.38)`) +
    `<rect x="${x - 0.03}" y="-.72" width=".06" height=".72" rx=".03" fill="#1f2224"/><rect x="${x - 0.28}" y="-1.08" width=".56" height=".05" fill="#1f2224"/>`,
  car: (x, c = '#5d7489') =>
    `<g transform="translate(${x} 0)"><rect x="-.86" y="-.34" width=".2" height=".34" fill="#1b1d1f"/><rect x=".66" y="-.34" width=".2" height=".34" fill="#1b1d1f"/><path d="M-.92-.22V-.8Q-.9-.92-.76-.95L-.58-1.4Q-.55-1.46-.45-1.46H.45Q.55-1.46.58-1.4L.76-.95Q.9-.92.92-.8V-.22Z" fill="${c}"/><path d="M-.66-.95-.5-1.36H.5L.66-.95Z" fill="#23303a"/><rect x="-.84" y="-.72" width=".28" height=".13" fill="#fff8dc"/><rect x=".56" y="-.72" width=".28" height=".13" fill="#fff8dc"/></g>`,
  bus: x =>
    `<g transform="translate(${x} 0)"><rect x="-1.1" y="-.4" width=".28" height=".4" fill="#1b1d1f"/><rect x=".82" y="-.4" width=".28" height=".4" fill="#1b1d1f"/><rect x="-1.27" y="-3.1" width="2.54" height="2.85" rx=".18" fill="#27418c"/><rect x="-1.12" y="-2.55" width="2.24" height="1.4" rx=".06" fill="#1d2833"/><rect x="-.85" y="-2.95" width="1.7" height=".25" fill="#ffb63a"/></g>`,
  tree: (x, h = 6.4) =>
    `<rect x="${x - 0.11}" y="${-h * 0.55}" width=".22" height="${h * 0.55}" fill="#6d5743"/><g fill="#5f8d47"><circle cx="${x}" cy="${-h * 0.7}" r="1.55"/><circle cx="${x - 0.95}" cy="${-h * 0.6}" r="1.05"/><circle cx="${x + 0.95}" cy="${-h * 0.62}" r="1.1"/><circle cx="${x + 0.1}" cy="${-h * 0.86}" r="1.15" fill="#6c9b52"/></g>`,
  shrub: (x, w) => {
    let s = '';
    for (let i = x + 0.25; i < x + w - 0.1; i += 0.42)
      s += `<circle cx="${i}" cy="-.3" r=".33" fill="${((i * 10) | 0) % 2 ? '#6f9d4f' : '#588342'}"/>`;
    return s;
  },
  tram: x =>
    `<g transform="translate(${x} 0)"><path d="M-1.2-.2H1.2L1.32-.6V-1Q1.3-2.9.95-3.15L.6-3.28H-.6L-.95-3.15Q-1.3-2.9-1.32-1V-.6Z" fill="#e4e7e5"/><path d="M-1.12-1.05H1.12L1-2.6H-1Z" fill="#1d2833"/><rect x="-1.2" y="-.62" width="2.4" height=".34" fill="#f2dc12"/><rect x="-.6" y="-2.95" width="1.2" height=".24" fill="#ffb63a"/><path d="M-.4-3.3L.3-4.2-.1-5.5M-.8-5.5H.8" stroke="#4c5256" stroke-width=".06" fill="none"/></g>`,
  table: x =>
    `<path d="M${x - 0.35}-.74H${x + 0.35}M${x}-.74V0M${x - 0.75}-.45H${x - 0.45}M${x - 0.75}-.9V0M${x + 0.75}-.45H${x + 0.45}M${x + 0.75}-.9V0" stroke="#3c4347" stroke-width=".06" fill="none"/>`,
};
function fig(q, x0) {
  const x = x0 + q.w / 2,
    w = q.w;
  switch (q.t) {
    case 'foot': {
      let s = '';
      for (let i = x0 + 0.8; i < x0 + w - 0.4; i += 1.6) s += P.person(i, 1.6 + ((i * 7) % 3) * 0.08);
      return s;
    }
    case 'furn':
      return P.tree(x);
    case 'plaza': {
      let s = w > 3.2 ? P.tree(x0 + w - 0.7, 5.4) : '';
      for (let i = x0 + 1; i < x0 + w - 0.7; i += 2) s += P.table(i);
      return s;
    }
    case 'berm':
      return w > 2 ? P.tree(x, 4.6) : '';
    case 'green':
      return P.tree(x, 5.8) + P.shrub(x0, w);
    case 'gmed':
      return w > 2 ? P.tree(x) : '';
    case 'turn':
      return P.car(x, '#6f7f8b');
    case 'bike':
      return w > 2.3 ? P.bike(x0 + w * 0.3) + P.bike(x0 + w * 0.7) : P.bike(x);
    case 'slane':
      return P.person(x - w * 0.25) + P.bike(x + w * 0.2);
    case 'lane':
      return P.car(x, ['#5d7489', '#e0a81c', '#8d2f2c', '#737b80'][Math.round(x * 3) & 3]);
    case 'park':
      return P.car(x, '#8f979b');
    case 'bus':
    case 'busway':
      return P.bus(x);
    case 'buf':
      return `<path d="M${x}-.95V0" stroke="#eee" stroke-width=".1"/>`;
    case 'stop':
      return (
        `<path d="M${x - w * 0.42}-2.5H${x + w * 0.42}M${x - w * 0.32}-2.5V0" stroke="#4c5256" stroke-width=".09"/>` +
        P.person(x + 0.2)
      );
    case 'track':
      return P.tram(x);
    case 'peak':
      return P.car(x, '#8f979b');
    case 'plat':
      return (
        `<path d="M${x - 1.25}-2.9H${x + 1.25}M${x}-2.9V0" stroke="#3b4144" stroke-width=".1"/>` +
        P.person(x - w * 0.3) +
        P.person(x + w * 0.3, 1.66)
      );
    case 'dine':
      return (
        `<path d="M${x - w * 0.46} 0V-2.1L${x}-2.85 ${x + w * 0.46}-2.1V0" stroke="#8d9a97" stroke-width=".08" fill="rgba(200,225,230,.35)"/>` +
        P.table(x)
      );
    default:
      return '';
  }
}
export class Section {
  constructor(el, app) {
    this.el = el;
    this.app = app;
    this.i = null;
    el.addEventListener('pointerdown', e => {
      const h = e.target.closest('[data-edge]'),
        s = e.target.closest('[data-i]');
      if (h) {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        const k = +h.dataset.edge,
          S = this.sec();
        this.d = { k, x: e.clientX, a: S.strips[k].w, b: S.strips[k + 1]?.w, v: this.px };
        this.app.begin();
      } else if (s) {
        this.i = +s.dataset.i;
        this.app.refresh();
      }
    });
    el.addEventListener('pointermove', e => {
      const d = this.d;
      if (!d) return;
      let m = Math.round(((e.clientX - d.x) / d.v) * 10) / 10;
      d.on = d.on || m;
      m = Math.max(0.3 - d.a, d.b != null ? Math.min(d.b - 0.3, m) : m);
      this.app.live(() => {
        const S = this.sec().strips;
        S[d.k].w = +(d.a + m).toFixed(2);
        if (d.b != null) S[d.k + 1].w = +(d.b - m).toFixed(2);
      });
    });
    const end = () => {
      if (this.d) {
        const o = this.d.on;
        this.d = null;
        this.app.commit(!!o);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  sec() {
    const st = this.app.st,
      l = st.ver[st.active];
    return l.find(s => s.id === this.app.sel?.sec) || l[0];
  }
  draw() {
    const S = this.sec(),
      st = S.strips,
      W = width(st),
      cw = this.el.clientWidth || 600,
      pad = 15,
      px = (this.px = (cw - pad * 2) / W),
      H = Math.round(Math.min(300, Math.max(130, 7.5 * px + 62))),
      g = H - 48,
      warn = new Set(checks(st).map(c => c.i));
    if (this.i != null && this.i >= st.length) this.i = null;
    let x = 0,
      body = '',
      hs = '',
      lab = '';
    st.forEach((q, i) => {
      const T = TYPES[q.t],
        up = T.h ? 0.15 : 0,
        X = pad + x * px,
        w = q.w * px,
        on = this.i === i;
      body += `<g data-i="${i}" style="cursor:pointer"><rect x="${X}" y="0" width="${w}" height="${H}" fill="${on ? 'var(--accsoft)' : 'transparent'}"/><g transform="translate(0 ${g - up * px}) translate(${pad} 0) scale(${px})">${fig(q, x)}</g><rect x="${X}" y="${g - up * px}" width="${w}" height="${10 + up * px}" fill="${T.c}"/>${T.dir ? `<path transform="translate(${X + w / 2} ${g + 5}) ${q.d > 0 ? '' : 'rotate(180)'}" d="M0-4 4 3H-4Z" fill="#fff"/>` : ''}<text x="${X + w / 2}" y="${g + 26}" text-anchor="middle" class="${warn.has(i) ? 'bad' : ''}" font-size="13" font-weight="${on ? 700 : 500}">${q.w.toFixed(1)}</text>${w > T.name.length * 6.3 ? `<text x="${X + w / 2}" y="${g + 42}" text-anchor="middle" font-size="13" opacity=".75">${T.name}</text>` : ''}</g>`;
      x += q.w;
      if (i < st.length - 1)
        hs += `<g data-edge="${i}" style="cursor:ew-resize;touch-action:none"><rect x="${pad + x * px - 8}" y="0" width="16" height="${H}" fill="transparent"/><path d="M${pad + x * px} ${g - 14}V${g + 12}" stroke="var(--ink)" stroke-width="2"/><circle cx="${pad + x * px}" cy="${g - 14}" r="4.5" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/></g>`;
    });
    this.el.innerHTML = `<svg width="${cw}" height="${H}" role="img" aria-label="Cross section drawn to scale"><rect x="0" y="6" width="${pad - 2}" height="${g}" fill="var(--block)"/><rect x="${cw - pad + 2}" y="6" width="${pad - 2}" height="${g}" fill="var(--block)"/>${body}${hs}</svg>`;
  }
}
