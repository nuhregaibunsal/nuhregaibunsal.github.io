import { clamp, mix, smooth } from '../curves.js';

// Six smaller plates, 1.55 by 2.15 m. Everything on them comes from the code of the project it stands for.
const L = 0.12, R = 1.43, WIDE = R - L;
const dim = { tone: 0.62 }, strong = { weight: 600 };
const pair = (pen, a, b, y, size = 0.062, o = {}) => pen.text(a, L, y, size, { ...strong, ...o }).text(b, R, y, size, { align: 'right', ...o });

// router.py and rate_limiter.py: three prefixes, and at most 100 requests a minute from one address.
const people = ['10.0.0.12', '10.0.0.7', '10.0.0.31'];
const calls = [['/users/42', 200], ['/messages', 200], ['/users/42', 401], ['/auth/login', 200], ['/messages/8', 200], ['/users', 429], ['/messages', 200], ['/auth/register', 200], ['/messages', 401]];
let call = 7;
const log = Array.from({ length: 7 }, (_, i) => 6 - i);
const gateway = {
  title: 'API gateway',
  ink(pen) {
    [['/auth', 'auth-service:5002'], ['/users', 'user-service:5001'], ['/messages', 'message-service:5003']].forEach(([a, b], i) => pair(pen, a, b, 0.48 + i * 0.13));
    pen.rule(L, R, 0.84);
    pen.text('401 means no valid token.', L, 1.78, 0.052, dim).text('429 means over 100 requests a minute.', L, 1.86, 0.052, dim);
  },
  live: {
    at: [L, 0.87, WIDE, 0.79], every: 1.8, slide: 0.13, step() { log.unshift(call++); log.length = 7; },
    draw(pen) {
      log.forEach((n, i) => {
        const [path, status] = calls[n % calls.length], o = { tone: status === 200 ? 0.8 : 1, weight: status === 200 ? 450 : 600 }, y = 0.11 + i * 0.13;
        pen.figures(status === 429 ? '10.0.0.99' : people[n % 3], 0, y, 0.058, { ...o, align: 'left' }).text(path, 0.46, y, 0.058, o).figures(String(status), WIDE, y, 0.058, o);
      });
    },
  },
};

// extract.py reads the strings on the left of the page, transform.py turns them into the values below.
const books = [['A Light in the Attic', 51.77, 'Three', 3], ['Tipping the Velvet', 53.74, 'One', 1], ['Sharp Objects', 47.82, 'Four', 4], ['The Requiem Red', 22.65, 'One', 1], ['The Black Maria', 52.15, 'One', 1], ["Shakespeare's Sonnets", 20.66, 'Four', 4]];
let book = 0;
const etl = {
  title: 'Books ETL',
  ink(pen) {
    pen.text('On the page', L, 0.7, 0.052, dim).rule(L, R, 0.75).text('In the table', L, 1.3, 0.052, dim).rule(L, R, 1.35);
    [['price', 0.88], ['stars', 1], ['stock', 1.12], ['price', 1.48], ['rating', 1.6], ['in_stock', 1.72]].forEach(([s, y]) => pen.text(s, L, y, 0.062));
    pen.text('60 rows scraped, 60 cleaned, 60 upserted.', L, 1.86, 0.052, dim);
  },
  live: {
    at: [L, 0.38, WIDE, 1.4], every: 4.5, fade: true, step() { book = (book + 1) % books.length; },
    draw(pen) {
      const [title, price, word, stars] = books[book], o = { align: 'right', weight: 600 };
      pen.text(title, 0, 0.13, 0.08, { weight: 500 });
      [[`£${price.toFixed(2)}`, 0.5], [word, 0.62], ['In stock', 0.74], [price.toFixed(2), 1.1], [String(stars), 1.22], ['true', 1.34]].forEach(([s, y]) => pen.text(s, WIDE, y, 0.062, o));
    },
  },
};

// The steps of ci-cd.yml. Every other run breaks in the browser test, and the last step stays where it is.
const steps = ['Check out repository', 'Set up Python', 'Install dependencies', 'Run unit test (pytest)', 'Run Selenium UI test', 'Deploy to production'];
const rowAt = (i) => 0.52 + i * 0.19 + (i === 5 ? 0.12 : 0);
let beat = 5, fails = false;
const gate = {
  title: 'Gated CI/CD',
  ink(pen) { steps.forEach((s, i) => pen.text(s, L, rowAt(i), 0.066, i === 5 ? strong : {})); },
  live: {
    at: [L, 0.4, WIDE, 1.5], every: 1.2,
    step() { beat++; if (beat > (fails ? 8 : 9)) { beat = -1; fails = !fails; } },
    draw(pen) {
      const right = WIDE - 0.09;
      steps.forEach((_, i) => {
        const y = rowAt(i) - 0.425;
        if (i > beat || (fails && i > 4)) return;
        if (fails && i === 4) pen.path([[right, y - 0.045], [right + 0.075, y + 0.03]], 0.013).path([[right + 0.075, y - 0.045], [right, y + 0.03]], 0.013);
        else pen.path([[right - 0.01, y - 0.005], [right + 0.022, y + 0.03], [right + 0.08, y - 0.045]], 0.013);
      });
      // The gate is a bar across the plate. It opens in the middle once both tests are through.
      const open = !fails && beat >= 4 ? 0.42 : 0, y = 0.965;
      pen.block(0, y, WIDE / 2 - open, 0.014).block(WIDE / 2 + open, y, WIDE / 2 - open, 0.014);
      if (fails && beat >= 4) pen.text('The test failed, so nothing is deployed.', 0, 1.38, 0.052, dim);
    },
  },
};

// SAX: thirty readings, brought to mean 0 and deviation 1, averaged in six pieces, and one letter for the band each piece falls in.
const reading = (i) => 2.4 + 0.9 * Math.sin(i / 4) + 0.6 * Math.sin(i / 11) + 0.1 * Math.sin(7.3 * i) + 0.06 * Math.sin(3.1 * i);
const between = (x) => { const i = Math.floor(x); return mix(reading(i), reading(i + 1), x - i); };
const CUTS = [-0.6745, 0, 0.6745], N = 30, PIECES = 6;
let at = 0;
const sax = {
  title: 'Anomaly detection',
  ink(pen) { pen.text('Thirty readings become a word of six letters.', L, 1.78, 0.052, dim).text('The automaton walks from word to word.', L, 1.86, 0.052, dim); },
  live: {
    at: [L, 0.38, WIDE, 1.3], flow: true,
    draw(pen, dt = 0) {
      at += dt * 0.7;
      const all = Array.from({ length: N * 4 + 1 }, (_, i) => between(at + i / 4)), mean = all.reduce((a, b) => a + b) / all.length, spread = Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / all.length);
      const x = (i) => (i / N) * WIDE, y = (z) => 0.54 - z * 0.215, z = all.map((v) => (v - mean) / spread);
      for (const c of CUTS) pen.rule(0, WIDE, y(c), 0.22);
      pen.path(z.map((v, i) => [x(i / 4), y(v)]), 0.008, 0.6);
      for (let k = 0; k < PIECES; k++) {
        const piece = z.slice(k * 20, k * 20 + 21), m = piece.reduce((a, b) => a + b) / piece.length, letter = 'abcd'[CUTS.filter((c) => m > c).length];
        pen.block(x(k * 5) + 0.012, y(m) - 0.008, x(5) - 0.024, 0.016).text(letter, x(k * 5 + 2.5), 1.17, 0.14, { align: 'center', font: 'Besley', weight: 520 });
      }
    },
  },
};

// K-Means at work on sample points: every point joins the nearest centre, every centre moves to the middle of its points.
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const middle = [[0.3, 0.32], [0.98, 0.42], [0.62, 1.0]];
const points = middle.flatMap(([x, y], g) => Array.from({ length: 15 }, () => { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * [0.24, 0.27, 0.25][g]; return [x + Math.cos(a) * r, y + Math.sin(a) * r, 0]; }));
const nearest = (p, list) => list.reduce((best, c, i) => (Math.hypot(p[0] - c[0], p[1] - c[1]) < Math.hypot(p[0] - list[best][0], p[1] - list[best][1]) ? i : best), 0);
const starts = [[[0.2, 0.9], [0.34, 1.12], [1.16, 1.0]], [[0.62, 0.1], [0.72, 0.3], [0.5, 0.62]], [[1.1, 0.75], [1.2, 0.2], [0.98, 1.1]]];
let round = 0, tick = 99, from = middle.map((c) => [...c]), to = middle.map((c) => [...c]), still = 0;
points.forEach((p) => { p[2] = nearest(p, to); });
const kmeans = {
  title: 'Image grouping',
  ink(pen) { pen.text('MobileNetV2 describes a photo in 1280 numbers.', L, 1.78, 0.052, dim).text('PCA keeps 50, and K-Means sorts them.', L, 1.86, 0.052, dim); },
  live: {
    at: [L, 0.36, WIDE, 1.3], flow: true,
    draw(pen, dt = 0) {
      tick += dt;
      if (tick > (still > 1 ? 4 : 1.7)) {
        tick = 0; from = to;
        if (still > 1) { to = starts[round++ % starts.length].map((c) => [...c]); still = 0; }
        else {
          points.forEach((p) => { p[2] = nearest(p, to); });
          to = to.map((c, i) => { const own = points.filter((p) => p[2] === i); return own.length ? [0, 1].map((k) => own.reduce((a, p) => a + p[k], 0) / own.length) : c; });
          still = to.every((c, i) => Math.hypot(c[0] - from[i][0], c[1] - from[i][1]) < 0.004) ? still + 1 : 0;
        }
      }
      const t = smooth(tick / 0.9);
      for (const [x, y, g] of points) {
        if (g === 0) pen.dot(x, y, 0.022, 0.92);
        else if (g === 1) pen.dot(x, y, 0.024, 0.92).dot(x, y, 0.013, 0);
        else pen.block(x - 0.019, y - 0.019, 0.038, 0.038, 0.5);
      }
      from.forEach(([x, y], i) => { const X = mix(x, to[i][0], t), Y = mix(y, to[i][1], t); pen.path([[X - 0.06, Y], [X + 0.06, Y]], 0.014).path([[X, Y - 0.06], [X, Y + 0.06]], 0.014); });
    },
  },
};

// proje.sql: nine tables, held together by the keys of a user and a product.
const shop = {
  title: 'TechStore',
  ink(pen) {
    const A = L + 0.07, B = 0.9, name = (s, x, y) => pen.text(s, x, y + 0.02, 0.06, { weight: 500 });
    const rows = [0.5, 0.77, 1.04, 1.31, 1.58];
    [['kullanicilar', 0], ['sepetogeleri', 1], ['urunyorumlari', 2], ['urunler', 3], ['kategoriler', 4]].forEach(([s, i]) => name(s, A, rows[i]));
    [['adresler', 0], ['siparisler', 1], ['siparisogeleri', 2], ['urun_kategoriler', 4]].forEach(([s, i]) => name(s, B, rows[i]));
    const line = (...p) => pen.path(p, 0.007, 0.6), end = (s) => A + pen.wide(s) + 0.025, wide = (s) => { pen.set(0.06, { weight: 500 }); return end(s); };
    // Left: everything that belongs to a user. Middle: everything that belongs to a product.
    line([A - 0.02, rows[0]], [L, rows[0]], [L, rows[3]], [A - 0.02, rows[3]]);
    for (const i of [1, 2]) line([L, rows[i]], [A - 0.02, rows[i]]);
    const M = 0.76;
    line([wide('sepetogeleri'), rows[1]], [M, rows[1]], [M, rows[4]], [B - 0.02, rows[4]]);
    line([wide('urunyorumlari'), rows[2]], [B - 0.02, rows[2]]); line([wide('urunler'), rows[3]], [M, rows[3]]);
    line([wide('kullanicilar'), rows[0]], [B - 0.02, rows[0]]); line([wide('kategoriler'), rows[4]], [B - 0.02, rows[4]]);
    line([B - 0.08, rows[0]], [B - 0.08, rows[1]], [B - 0.02, rows[1]]);
    for (const [a, b] of [[0, 1], [1, 2]]) line([B + 0.1, rows[a] + 0.05], [B + 0.1, rows[b] - 0.055]);
    pen.text('Nine tables and the keys between them.', L, 1.86, 0.052, dim);
  },
};

export default [gateway, etl, gate, sax, kmeans, shop];
