// Prices on the plates start where the photographed screen stops, and move by the rule in TickerEnginePriceProvider:
// every second a step of about 0.4%. MarketScheduler copies them to Redis every two seconds.
const price = { AVAX: 34.6, BNB: 632.07, BTC: 66410.35, ETH: 3472.38, SOL: 152.1 };
const money = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
const tick = () => { for (const s in price) for (let i = 0; i < 2; i++) price[s] *= 1 + gauss() * 0.004; };

const calls = [
  ['POST', '/auth/login'], ['GET', '/market/prices'], ['GET', '/market/prices/BTC/history'],
  ['POST', '/trading/orders'], ['GET', '/trading/portfolio'], ['POST', '/trading/conditional-orders'], ['POST', '/wallet/deposit'], ['POST', '/ai/query'],
];

const sales = [['BUY', 'BTC', 0.045], ['BUY', 'ETH', 0.8], ['BUY', 'AVAX', 12], ['SELL', 'SOL', 4], ['BUY', 'BNB', 0.35], ['SELL', 'ETH', 0.25], ['BUY', 'SOL', 6.5]];
const rows = sales.map(([type, coin, volume]) => ({ type, coin, volume, price: price[coin] }));
let next = 0;
const trade = () => { const [type, coin, volume] = sales[next++ % sales.length]; rows.unshift({ type, coin, volume, price: price[coin] }); rows.length = 8; };
const LINE = 0.245;

export default [
  { title: 'React', picture: '/plates/cryptopal.webp', window: [0.16, 0.5, 2.88, 2.199] },
  {
    title: 'Spring Boot',
    ink(pen) {
      let y = 0.68;
      for (const [method, path] of calls) {
        const order = path === '/trading/orders', tone = order ? 1 : 0.62;
        pen.text(method, 0.16, y, 0.105, { tone, weight: 600 }).text(path, 0.56, y, 0.105, { tone, weight: order ? 600 : 450 });
        if (order) { y += 0.185; pen.text('{ "symbol": "BTC", "side": "BUY", "volume": 0.015 }', 0.56, y, 0.088); }
        y += 0.235;
      }
    },
  },
  {
    title: 'Redis',
    ink(pen) {
      pen.text('market:prices', 0.16, 0.62, 0.105, { tone: 0.62 }).rule(0.16, 3.04, 0.75);
      Object.keys(price).forEach((s, i) => { pen.text(s, 0.16, 1.02 + i * 0.36, 0.16, { weight: 500 }).rule(0.16, 3.04, 1.13 + i * 0.36); });
    },
    live: { at: [1.2, 0.8, 1.84, 1.8], every: 2, step: tick, draw(pen) { Object.values(price).forEach((p, i) => pen.figures(money(p), 1.84, 0.22 + i * 0.36, 0.16, { weight: 500 })); } },
  },
  {
    title: 'PostgreSQL',
    ink(pen) {
      pen.text('transactions', 0.16, 0.62, 0.105, { tone: 0.62 });
      for (const [s, x] of [['type', 0.16], ['asset', 0.62]]) pen.text(s, x, 0.82, 0.085, { tone: 0.62 });
      for (const [s, x] of [['volume', 1.5], ['price', 2.25], ['total', 3.04]]) pen.text(s, x, 0.82, 0.085, { tone: 0.62, align: 'right' });
      pen.rule(0.16, 3.04, 0.9);
    },
    live: {
      at: [0.16, 0.92, 2.88, 1.76], every: 5, step: trade, slide: LINE,
      draw(pen) {
        rows.forEach(({ type, coin, volume, price: p }, i) => {
          const y = 0.17 + i * LINE, o = { weight: i ? 450 : 600 };
          pen.text(type, 0, y, 0.105, o).text(coin, 0.46, y, 0.105, o).figures(String(volume), 1.34, y, 0.105, o).figures(money(p), 2.09, y, 0.105, o).figures(money(p * volume), 2.88, y, 0.105, o);
        });
      },
    },
  },
];
