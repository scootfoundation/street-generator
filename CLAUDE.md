# Working here alongside other threads

Several threads change this app at once. README.md says what each file does; this says how not to slow each other down.

## Before you merge
1. Merge the latest `main` into your branch.
2. `npm run check`, plus `npm run check:scene` if you touched anything that builds or draws the street, and `npm run check:trace` if you touched how pictures are traced. While fixing, run only the one that failed: `node tools/check.mjs clashes`.
3. Wait for the pull request's own checks to go green. They run on your change combined with everyone else's, which is where breakages between threads show.

## Where to put things
- Something new gets its own file. Call it with one line from the shared file (`generate.js`, `view3d.js`, `materials.js`, `places/auckland.js`). Those four cause most merge conflicts. What stands on a footpath, a junction or a kerb is in `js/street/`. What the 3D view does with it is in `js/view/`, and Auckland's shops and houses are in `js/places/auckland-*.js`.
- The busiest files and everything in `js/street/` and `js/view/` are laid out one step per line: run `node tools/tidy.mjs` before you commit to one. A branch started before that was done catches up with `node tools/tidy.mjs catch-up`.
- Every new model, surface, strip, building type or sign set gets one line in `js/suits/` saying where in the world it is right. `js/suits.js` explains the form.
- Every new model also gets one line in `js/objects.js`: from how far off it is drawn, and how much room it takes. Don't pick objects out by a pattern in their name.
- Anything that is only right in some places asks `R.where` (`js/where.js`: `nz`, `auckland`, `newYork`, `nzKit`). Never work out the place from `st.place`, a country code or the side people drive on.
- Anything that is only right in some kinds of area (houses, sheds, malls) asks `R.area` (`js/area.js`), and its line in `js/suits/` names the kind, as in `'nz @suburb'`.
- In any file, put one step on each line. Git can't combine two edits to the same line, however far apart they are.
- Anything a street needs before it can be looked at goes in `js/open.js`, and `View.ready()` if the app needs it too. Never copy those steps into a test page.
- A bug that reached `main` gets a check in `tools/`, listed in `tools/check.mjs` or added to `check-scene.mjs`.

## Looking at your change
- Moving or rewriting code that should give the same result: `node tools/unchanged.mjs` builds six streets with your code and with main's, and names every kind of thing that differs, in about 30 seconds. Add `look` to compare pictures too. After a change that is meant to show, it tells you whether anything else moved with it.
- One view, in a browser without a graphics card: `dev.html?st=dominion&p=184,0,5,225,0.3,2.2`, about 12 seconds. Add `&n=2` for a rough still.
- A real street: `dev.html?place=-36.8758,174.8638&p=100,-3,1.8,135,9,2.5`. Save the map's answer in `.maps/` (not committed) and add `&map=/.maps/<name>.json`: the services are run by volunteers.
- One model on its own, much quicker: `tools/model.html?k=taxi`.
- A finished path-traced picture, in about a minute and a half and without a graphics card (`--n 8` for a quicker look): `node native/picture.mjs "st=dominion&v=after&cam=...&people=soft" out.png`. Set it up once as native/README.md says.
- How quick things are on a real graphics card needs Scott's PC. Ask the coordinator, and carry on with other work while you wait.
