const names = ['REST APIs with Swagger', 'Oracle PL/SQL', 'Redis caching', 'Docker', 'Google Cloud VMs', 'Plate recognition', 'Sentiment analysis', 'Python ETL', 'GitHub Actions'];
const big = ['CryptoPal', 'VoltWise'];

// Lettering grows with the distance, so from the reading spot every title is the same size.
export default [
  { ink(pen) { pen.title('i2i Academy', 0.12, 0.3).text('29 June to 29 July 2026', 0.12, 0.54, 0.11).text('18 individual projects', 0.12, 0.72, 0.11); } },
  ...names.map((name, i) => ({ ink(pen, p, read) { const s = 0.0142 * (read + 0.5 * (i + 1)); pen.text(name, 0.12, s * 1.36, s, { weight: 500 }); } })),
  ...big.map((name, i) => ({ ink(pen, p, read) { const s = 0.0168 * (read + 0.5 * (i + 10)); pen.title(name, 0.14, s * 1.2, s); } })),
];
