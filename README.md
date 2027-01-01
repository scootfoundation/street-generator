# Street generator

Draw a street in plan, set cross sections along it in metres, see it in 3D, render a still.

## Run
No build step. Serve this folder over HTTP (`npm start`) and open `index.html`. `npm run check` runs the numeric checks.
`dev.html` shows only the 3D view: `?v=before|after&l=balcony|eye|bird&s=<metres>&n=<render samples>`, or `p=s,x,y,s,x,y` for eye and target.

## Deploy
Every push to `main` runs the checks and publishes to GitHub Pages at https://scootfoundation.github.io/street-generator/ (`.github/workflows/pages.yml`). Only `index.html`, `CREDITS.txt`, `js/`, `vendor/` and `assets/` are published, so add any new top-level file or folder the app loads to that workflow.

## Files
- `js/model.js` strip types, templates, path, blending of cross sections. No DOM, no renderer.
- `js/generate.js`, `js/buildings.js` street to scene data (meshes by material, instances by name). No renderer.
- `js/sim.js` traffic and people. `js/geoms.js` vehicles and furniture. `js/textures.js` drawn textures.
- `js/view3d.js` three.js view and the render step. `js/plan.js`, `js/section.js`, `js/main.js` the editor.
- `vendor/` three.js r187 (three.module.js, three.core.js, OrbitControls.js), unmodified.
- `assets/` ready to use. `models.txt` is a base64 pack of binary meshes, indexed by `models.json`.
- `tools/` the scripts that made the assets. They hold absolute paths from the original machine and expect `npm i three@0.187.0 meshoptimizer`, a clone of microsoft/Microsoft-Rocketbox, and the npm packages `@dgreenheck/ez-tree` and `fitout-assets`. Needed only to rebuild assets.

Asset origins and licences: `CREDITS.txt`.

## Adding a place
Add a building pattern to `K` and a mix to `MIX` in `buildings.js`, list it in `PATTERNS` in `model.js`, add strip types to `TYPES` and templates to `PRESETS`.
Each new strip type also needs a surface in `SURF` and any objects in `generate.js`, and a figure in `section.js`.
