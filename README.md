# SkyNetics website

The website for the [SkyNetics rescue drone](https://github.com/asronal/SkyNetics-RAS-drone).

React, Vite, Tailwind CSS, Three.js (React Three Fiber, Drei), GSAP ScrollTrigger, Motion, Lenis and Recharts.

```bash
npm install
npm run dev      # local development
npm run build    # production build in dist/
npm run preview  # serve the build
```

## Where things are

| Path | What |
|---|---|
| `src/data/parts.js` | Every drone part: text, specs, exploded position, camera angle. Also the scroll story. |
| `src/three/` | The 3D scene. `Drone.jsx` moves the parts, `materials.js` holds the view modes, `Stage.jsx` the camera. |
| `src/sections/` | Page content |
| `src/store.js` | UI state, plus `S` for values that change every frame |
| `blender/build_drone.py` | Builds the drone model |

## The 3D model

`blender/build_drone.py` creates `blender/drone.glb` and `blender/drone.blend`. `scripts/pack-model.mjs` then shrinks the GLB into `public/models/drone.glb`, which is what the site loads. This runs both (Blender has to be on your PATH):

```bash
npm run model
```

The boards follow their real sizes. The airframe, motors, propellers and speed controller are illustrative. To use a CAD model of the real frame, export it as `blender/drone.glb`, with the object names listed under `nodes` in `src/data/parts.js`, and run `node scripts/pack-model.mjs`.

## Hosting

- **GitHub Pages:** `.github/workflows/website.yml` publishes every push to `main` at https://anujd21.github.io/Skynetics_web/. It needs Settings > Pages > Source set to "GitHub Actions".
- **Cloudflare Pages:** build command `npm run build`, output directory `dist`.

If the address changes, update `og:url` and `og:image` in `index.html`.
