export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

// A smooth line through every [x, y] that never overshoots. `ease` below 1 makes it slower around the points and quicker between them.
export function track(points, ease = 1) {
  const n = points.length, slope = new Float64Array(n), rate = (i) => (points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]);
  for (let i = 1; i < n - 1; i++) { const a = rate(i - 1), b = rate(i); slope[i] = a * b > 0 ? ((2 * a * b) / (a + b)) * ease : 0; }
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (x > points[i + 1][0]) i++;
    const h = points[i + 1][0] - points[i][0], t = (x - points[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * points[i][1] + (t3 - 2 * t2 + t) * h * slope[i] + (3 * t2 - 2 * t3) * points[i + 1][1] + (t3 - t2) * h * slope[i + 1];
  };
}
