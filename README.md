# nuhregaibunsal.github.io

My portfolio: https://nuhregaibunsal.github.io

The page is a walk through a line of dark rooms, and scrolling moves you forward. Each project has a room. Its screen stands in front, set into a steel plate, and the parts that do the work stand behind it: for CryptoPal those are Spring Boot, Redis and PostgreSQL.

## Run it

```
npm install
npm run dev
```

`npm run build` writes the site to `dist/`. Every push to `main` builds it and publishes it on GitHub Pages, whose source has to be set to GitHub Actions.

## How it is put together

The page is HTML, CSS and [three.js](https://threejs.org), built with Vite.

- `index.html` has all the text. It reads as a normal page without JavaScript.
- `src/plan.js` is the building as data: rooms, doors, plates and lamps, in metres.
- `src/house.js` turns the plan into geometry, and `src/surfaces.js` has the shaders for walls, floor, steel and screens.
- `src/gallery.js` runs the walk: scroll position, camera, and which room you are in.
- `src/plates/` draws what is on the plates, with the lettering from `src/pen.js`. `src/hand.js` is the steel hand of the finger counter.

The light is worked out ahead of time. `scripts/bake.html` is a small path tracer in WebGL 2 that follows light from the lamps through the plan. The result is two pictures: `public/light.webp` says how much light reaches each spot, `public/tint.webp` says in which colour. After changing the plan, run `npm run bake`. It takes about 40 seconds.

If your system asks for less motion, if data saver is on, or if there is no graphics card to draw with, you get the same page with a still picture per project. After changing a room, retake those pictures with `npm run stills`.

Both scripts need Chrome and a running dev server. If the server is not on port 5173, put its address in the `PAGE` variable.

## Fonts

Besley and Libre Franklin, both under the [SIL Open Font License](public/fonts/OFL.txt).
