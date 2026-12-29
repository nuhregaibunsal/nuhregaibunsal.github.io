// One frame of the game, taken apart. Each layer was photographed on its own, from the running game.
const names = ['HUD', 'Ship and walls', 'Track', 'Sun and sky'], files = ['hud', 'play', 'track', 'sky'];
export default names.map((name, i) => ({ glass: `/plates/driftline-${files[i]}.webp`, ink(pen, p) { const k = p.w / 3.2; pen.title(name, 0.16 * k, 0.33 * k, 0.19 * k); } }));
