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

`blender/build_drone.py` creates `public/models/drone.glb` and `blender/drone.blend`:

```bash
blender --background --python blender/build_drone.py
```

The boards follow their real sizes. The airframe, motors, propellers and speed controller are illustrative. To use a CAD model of the real frame, export a GLB whose objects have the names listed under `nodes` in `src/data/parts.js`.

## Hosting

- **GitHub Pages:** `.github/workflows/website.yml` publishes every push to `main` at https://anujd21.github.io/Skynetics_web/. It needs Settings > Pages > Source set to "GitHub Actions".
- **Cloudflare Pages:** build command `npm run build`, output directory `dist`.

If the address changes, update `og:url` and `og:image` in `index.html`.
