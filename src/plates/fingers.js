import { RULES, seen } from '../hand.js';

// The plate behind the hand reads it the way counter.ts does, so the number is always what the steel points give.
const X = 1.72, R = 3.04;
let shown = -1;
export default [{
  ink(pen) {
    pen.title('Fingers up', X, 0.33);
    RULES.forEach(([, tip, joint], i) => pen.text(i < 4 ? `tip ${tip} above joint ${joint}` : `tip ${tip} past joint ${joint}`, R, 1.42 + i * 0.2, 0.085, { align: 'right', tone: 0.62 }));
  },
  live: {
    at: [X, 0.42, R - X, 1.95], due: () => seen.turn !== shown,
    draw(pen) {
      shown = seen.turn;
      pen.text(String(seen.count), -0.02, 0.62, 0.72, { font: 'Besley', weight: 520 });
      RULES.forEach(([name], i) => pen.text(name, 0, 1 + i * 0.2, 0.1, { tone: seen.up[i] ? 1 : 0.4, weight: 600 }));
    },
  },
}];
