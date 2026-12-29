// The three demo homes from DemoDataSeeder: budget in lira, price per kWh, and appliances with their normal watts and safe limit.
const homes = [
  { name: 'Yıldız Apt. 3', budget: 350, unit: 2.5, spent: 301.35, things: [[150, 300], [1200, 1800], [100, 200], [800, 1500]] },
  { name: 'Papatya Sitesi B-7', budget: 250, unit: 2.8, spent: 141.2, things: [[2000, 2500], [1200, 1800], [150, 300]] },
  { name: 'Lale Konağı 12', budget: 180, unit: 3, spent: 186.4, things: [[1200, 1800], [1800, 2200], [100, 200]] },
];
const between = (a, b) => a + (b - a) * Math.random();
// TelemetryGenerator: usually 55% to 110% of normal, and 15% of the time over the safe limit.
const watt = ([normal, safe]) => (Math.random() < 0.15 ? safe * between(1.05, 1.5) : Math.min(normal * between(0.55, 1.1), safe));
const all = homes.flatMap((home, h) => home.things.map((thing) => ({ home, h, thing }))).map((a, i) => ({ ...a, id: i + 1 }));
const read = (i) => { const a = all[i % all.length]; return { home: a.h + 1, thing: a.id, watt: watt(a.thing), of: a.home }; };
let next = 9;
const rows = Array.from({ length: 9 }, (_, i) => read(8 - i));
const send = () => { const r = read(next++); r.of.spent += r.watt * 0.00006 * r.of.unit; rows.unshift(r); rows.length = 9; };
const LINE = 0.245, WIDE = 2.88, FULL = 1.15; // the bars end at 115% of the budget

export default [
  { title: 'React', picture: '/plates/voltwise.webp', window: [0.16, 0.5, 2.88, 2.199] },
  {
    title: 'Kafka',
    ink(pen) {
      pen.text('voltwise.telemetry', 0.16, 0.62, 0.105, { tone: 0.62 });
      for (const [s, x] of [['homeId', 0.72], ['applianceId', 1.72], ['watt', 3.04]]) pen.text(s, x, 0.82, 0.085, { tone: 0.62, align: 'right' });
      pen.rule(0.16, 3.04, 0.9);
    },
    live: {
      at: [0.16, 0.92, WIDE, 1.76], every: 1.4, step: send, slide: LINE,
      draw(pen) { rows.forEach((r, i) => { const y = 0.17 + i * LINE, o = { weight: i ? 450 : 600 }; pen.figures(String(r.home), 0.56, y, 0.105, o).figures(String(r.thing), 1.56, y, 0.105, o).figures(r.watt.toFixed(2), WIDE, y, 0.105, o); }); },
    },
  },
  {
    title: 'Apache Ignite',
    ink(pen) { pen.text('homeLiveState', 0.16, 0.62, 0.105, { tone: 0.62 }); },
    live: {
      at: [0.16, 0.7, WIDE, 2.0], every: 1.4,
      draw(pen) {
        homes.forEach(({ name, budget, spent }, i) => {
          const y = 0.3 + i * 0.66, share = spent / budget;
          pen.text(name, 0, y, 0.12, { weight: 500 }).figures(`${Math.floor(share * 100)}%`, WIDE, y, 0.12, { weight: 600 });
          pen.block(0, y + 0.09, WIDE, 0.1, 0.16).block(0, y + 0.09, WIDE * Math.min(1, share / FULL), 0.1, share >= 1 ? 1 : 0.78);
          for (const mark of [0.8, 1]) pen.block((WIDE * mark) / FULL - 0.004, y + 0.055, 0.008, 0.17, 0.9);
        });
        pen.text('80%', (WIDE * 0.8) / FULL, 1.95, 0.085, { tone: 0.62, align: 'center' }).text('100%', WIDE / FULL, 1.95, 0.085, { tone: 0.62, align: 'center' });
      },
    },
  },
  {
    title: 'Gemini and e-mail',
    ink(pen) {
      // PromptComposer sends these lines, AiNotificationService sends the mail.
      const o = { tone: 0.62 };
      pen.text('What Gemini is told', 0.16, 0.62, 0.105, o).rule(0.16, 3.04, 0.72);
      const lines = [['Bütçe limiti', '350.00 TL'], ['Biriken tutar', '301.35 TL'], ['Kullanım oranı', '%86'], ['Ceza tarifesi', 'hayır'], ['Anomali', 'Klima']];
      lines.forEach(([a, b], i) => pen.text(a, 0.16, 0.95 + i * 0.235, 0.105).text(b, 3.04, 0.95 + i * 0.235, 0.105, { align: 'right', weight: 600 }));
      pen.text('What the resident gets', 0.16, 2.3, 0.105, o).rule(0.16, 3.04, 2.4);
      pen.text('VoltWise Enerji Uyarısı - Yıldız Apt. 3', 0.16, 2.63, 0.12, { weight: 600 });
    },
  },
];
