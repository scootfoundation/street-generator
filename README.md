# Street generator

Draw a street in plan, set cross sections along it in metres, see it in 3D, render a still.

## Run
No build step. Serve this folder over HTTP (`npm start`) and open `index.html`. `npm run check` runs the numeric checks side by side (`node tools/check.mjs clashes` runs one). `npm run check:scene` opens both sample streets in a browser and fails on errors, a missing skyline or stand-in shapes left in a picture. `npm run check:save` presses Render and every Save button in a browser (needs `playwright-core` and Chrome).
`dev.html` shows only the 3D view: `?v=before|after&l=balcony|eye|bird&s=<metres>&n=<render samples>`, or `p=s,x,y,s,x,y` for eye and target. `trace.html` path traces the same views. Add `place=-36.8758,174.8638` for a real street (`js/real/direct.js`) instead of a sample, with `pack=tram` for a proposal; `map=/.maps/here.json` reads a saved answer from the map service in place of asking again. Both open the street through `js/open.js`, so a new step needed before a street can be seen goes there.

## Deploy
Every push to `main` runs the checks and publishes to GitHub Pages at https://scootfoundation.github.io/street-generator/ (`.github/workflows/pages.yml`). Only `index.html`, `CREDITS.txt`, `js/`, `vendor/` and `assets/` are published, so add any new top-level file or folder the app loads to that workflow.

## Files
- `js/model.js` strip types, templates, path, blending of cross sections. No DOM, no renderer.
- `js/generate.js` street to scene data (meshes by material, instances by name), in the order it is built. No renderer. Each part is in `js/street/`:
  - `tools.js` what every part lays and places things with; `out.js` the scene itself
  - `raised.js` footways and islands with their kerbs; `markings.js` the paint on the road
  - `strips.js` what stands on each type of strip; `kerbside.js` lights, signals and kerb trees
  - `junctions.js` crossings, corners and side streets; `rows.js` the rows of buildings
- `js/buildings.js` New York building patterns.
- `js/matter.js` what walls are made of: one entry per material with its scan, real size, roughness and weathering. Generators ask for a surface (`brick({ tone, paint, age })`) and get a material name and colour; the live view (`materials.js`) and path-traced pictures (`surfaces.js`) are both built from the same entry. Change a material here, not in a place's own file.
- `js/skins.js` the pictures for those materials: colour, roughness and relief, from a scan or drawn in code.
- `js/roadwear.js` repair patches, sealed cracks and manholes, placed by position along the street so Today and Proposed match. `WEAR` in `matter.js` sets how worn everything is.
- `js/edges.js` where two surfaces meet: gutters, kerb faces, wall feet and drains. Each join gets a strip of dirt and damage from one picture (`edge` in `textures.js`).
- `js/offtrue.js` how far things lean, sag and waver, from position alone: `lean`, `tilt` and `wander` for anything placed, `aged` for a whole building.
- `js/ramps.js` dropped kerbs: how far the footpath goes down at each crossing, for surfaces, people and the path tracer alike.
- `js/built.js` what a proposal builds new, compared with today: those surfaces and kerbs look a few years old. `DIRT` in `matter.js` sets how dirty everything is, apart from `WEAR`.
- `js/shopbase.js` how the lower part of an old shop is finished: glazed tiles or paint, and the boards under its verandah. The `tile` and `lining` materials it uses are in `matter.js`, for any building.
- `js/footway.js` the footpath: uneven and replaced slabs, trenches, service covers, sprayed marks.
- `js/carmodels.js` cars, taxis, utes, vans and trucks: models by other people, packed into `assets/cars.bin`. `tools/cars-list.mjs` says which model each is and what its parts are made of; after changing it run `tools/make-cars.mjs`. Look at one on its own with `tools/model.html?k=taxi`.
- `js/trucks.js` large trucks, semi-trailers and shipping containers, modelled here; `js/truck-sizes.js` how big each is, for traffic. Look at one with `tools/model.html?k=trucksemi&d=70&y=1.8`.
- `js/when-asked.js` shapes that are made when a street first asks for one. Use it for anything most streets don't have.
- `js/bus.js` the bus: one smooth body with windows, lights, trim and lettering (`js/glyphs.js`) laid on as outlines.
- `js/thin.js` lighter shapes for the live view: simpler copies far away and in the shadow pass. Pictures always use the full shapes.
- `js/grit.js` leaves, tree guards, rubbish bags, hydrant and front steps; `js/strewn.js` decides where leaves and rubbish lie, the same in every version of a street.
- `js/shops.js`: what is inside each kind of shop, drawn in four layers and chosen from the words on its sign.
- `js/sides.js`: the side walls of those shops, which are most of what shows when you look along the street.
- `js/fleet.js`, `js/plates.js`: which model and colour each car is, so that no two beside each other match, and their number plates. What share of cars are utes, hatchbacks and so on is set here, with a list of its own for New Zealand. `generate.js` only says where a car stands.
- `js/same.js` keeps what stands outside the designed street the same in today and the proposal: random numbers that depend on the place, not on the design. `tools/check-same.mjs` compares the two.
- `js/eats.js`: what is behind the glass of restaurants, tea shops and bakeries; the other shops are in `js/shops.js`.
- `js/inuse.js`, `js/wares.js`: signs of use. Goods and chalk boards outside shops, posters and stickers on poles and walls, downpipes, cables and meter boxes.
- `js/basket.js`: hanging flower baskets.
- `js/clear-spot.js`: where the camera stands on a footpath, clear of market tents, umbrellas and boards.
- `js/leaf.js`, `js/coat.js`: the shape of a fallen leaf, and the markings of a dog.
- `js/patrons.js`: the people painted inside the shops, at tables and behind counters.
- `js/carpark/` car parks on any shape of land, for shops, offices, factories and parks alike. `plan.js` lays one out (its first lines say what to give it), `build.js` draws the plan, `marks.js` is the paint and `props.js` the lights, trolley bays, wheel stops and bollards. `border.js` plants the strip between a car park and the road, `tower.js` is parking buildings and parking on roofs, with the ramps between floors in `floor-ramps.js`. `places.js` does all of it for the car parks on the map, and keeps the lanes the map knows. Parked cars are put in by `js/around/around.js`. To add one to something of your own: `carpark(o, layOut({ ring, roads, blocks }))`.
- `js/retail/` big stores, supermarkets, malls and rows of shops beside a car park, on their outlines from the map. `store.js` says which buildings are one (`storeKind`) and draws them, `fronts.js` finds the sides that face the parking, `fuel.js` draws petrol stations, tall roadside signs and roofs on posts, `fast.js` drive-throughs, `mall.js` the main way into a mall and the panels on its long walls, `yards.js` car yards, and `sites.js` finds where those go. `signs.js` has the invented names and what each sells, and `skins.js` draws painted concrete panels and metal wall sheet, which sheds and factories can use too.
- `js/places/auckland-seats.js`, `auckland-seat-props.js`: seats by the kerb and the mix of planted tubs.
- `js/places/auckland-sheds.js`, `auckland-shed-shape.js`: industrial buildings of a real place on their own outlines: what kind each is and its offices, roller doors and glazing; and the roof and walls under it, for any outline. `tools/check-sheds.mjs` tries them on awkward shapes.
- `js/places/auckland-yards.js`: the land round industrial sheds: planting, fences and gates, asphalt and concrete, parked cars and trucks, goods and containers. Its models are in `js/yard-props.js`, names in `auckland-trades.js`, and the truck crossings in `js/street/yard-drives.js`. `tools/check-yards.mjs` builds a street of factories and looks for anything standing in the wrong place.
- `js/street-life.js`: how many people, buses and trucks there are among yards.
- `js/places/parapet-backs.js`: the roof side of the walls that stand above an old shop's roof. `tools/check-roof-edges.mjs` fails if any building is hollow there.
- `js/places/auckland-fronts.js`, `auckland-front-props.js`: above the verandahs, raised names and dates, sunk panels, casement windows with leaded glass.
- `js/dairy.js`: the corner dairy, its crowded window. `js/big-cone.js`: the big plastic ice cream outside it.
- `js/stall.js`: a market stall's table, with its crates of fruit and vegetables.
- `js/wallname.js`: old names painted on the plain walls above verandahs.
- `js/doorway.js`: shop doors, and the open signs and hours on their glass.
- `js/cloth.js`: market tents and umbrellas as sewn cloth.
- `js/chalk.js`: what is chalked on the boards outside shops, to suit the shop.
- `js/wardrobe.js`: the same people again in other colours, so fewer look alike.
- `js/people.js`: where people stand and why (queues, windows, groups talking), the lines walkers take round furniture, and how they step aside for each other.
- `js/poses.js`, `js/carried.js`: extra poses bent from the ones each person comes with, and what people carry (bags, phones, cups, helmets, dog leads).
- `js/tables.js`, `js/crossing.js`, `js/backpack.js`: where the seats are at a café table and keeping tables clear of other things, who walks where at the lights, and the backpack.
- `js/figures.js` where drivers and passengers sit and stand in vehicles. They are the same people as on the pavement.
- `js/ironwork.js` fire escapes, balconies, lamp posts and signals.
- `js/places/auckland-shopnames.js` the name each Auckland shop trades under, and which signs carry it; `auckland-hung.js` sets a front board's name on a hanging sign.
- `js/signlight.js` which shop signs glow after dark, and how strongly.
- `js/relief.js` bumps that shade themselves: the relief pictures hold height as well as direction, so joints and laps fall into shadow under a low sun, in the live view and in path-traced pictures. `tools/bake-relief.py` works out the relief of the scanned bricks.
- `js/waves.js` the surface of the sea: one tiling picture of waves, worked out in code.
- `js/facade.js` windows, lintels, cornice brackets, air conditioners and awnings.
- `js/furniture.js` bins, market tents, kiosks, planters, umbrellas and mail boxes.
- `js/signs.js` shop signs: every design, how it is drawn and how a board is mounted. After changing the words, run `tools/sign-fonts.py`.
- `js/planting.js` grasses, perennials, flowers and shrubs; `js/drift.js` how they are mixed in a bed.
- `js/signals.js` what the traffic lights show in each phase. Poles carry dark lenses; the lit set follows `phase()` in `sim.js`, so lights, traffic and people agree.
- `js/sim.js` traffic and people. `js/geoms.js` vehicles and furniture. `js/textures.js` drawn textures.
- `js/objects.js` how each model is drawn and how much room it takes on the footpath, one line each.
- `js/where.js` which place's rules a street follows: New Zealand, Auckland, New York or what is borrowed. Everything reads it as `R.where`.
- `js/area.js` what kind of area a street runs through, from its map data: suburb, local shops, city centre, offices, mall or industrial, for the whole street, one side of it or any spot. Everything reads it as `R.area`. The kinds are in `js/suits/kinds.js`.
- `js/places/homes/` Auckland's houses. `styles.js` the eight kinds (villa, bungalow, state house, 1960s, brick units, 1990s, 2000s, townhouse) as numbers; `eras.js` which kinds each suburb has; `house.js` draws one on the outline the map gives; `plan.js` lays out the section it stands on; `yard.js` its lawn, fence, drive and letterbox; `props.js` the shapes. `locals.js` where a suburb's few shops and their parking go, `local-shops.js` the row itself. `flats.js` homes too long to be one house: brick units, flats with balconies and rows of townhouses (`flats-parts.js` what it draws with).
- `js/street/driveways.js` vehicle crossings over the grass and footpath, any width, concrete or asphalt. Whatever needs one adds a function to its list. `js/real/reserve.js` how wide a street of houses is, from fence to fence, and its grass berms. `js/real/turning-heads.js` the round end of a cul-de-sac.
- `js/suits.js`, `js/suits/` which city, country or wider area each asset is right for, one line each. Anything new needs a line there or `npm run check` fails. `node tools/suits.mjs wellington` lists what a place has ready, borrows and lacks; add a kind of area, as in `auckland mall`, for only what that needs.
- `js/share.js` sharing a finished before and after: one labelled picture, and one HTML file that opens as a slider. Made in the browser, with no upload. The map credit goes under the pictures in both, never on them.
- `js/credits.js` who made the map data of a street. Pictures are clean; the credit is a link in the live view, a line to copy under a finished picture, and an option to print it on the image (`&stamp=1` on `trace.html`). A new data source gets a line there and in `CREDITS.txt`.
- `js/camera.js` moving the camera by mouse, trackpad, touch and keyboard, and the Controls button that lists how. It works from the point under the pointer, read from the live picture's depth. Code elsewhere may set `view.cam.position` and `view.ctl.target` at any time.
- `js/lapse.js` long exposure of people only, for finished pictures: three looks in `LAPSES` (`light`, `strong`, `soft`). Try one with `&people=soft` on `trace.html`, or on `dev.html` with `&n=`.
- `js/view3d.js` the live three.js view: setting up, sizing and drawing each frame. The rest of what it does is in `js/view/`:
  - `build.js` turns a generated street into shapes; `skyline.js` landmarks and buildings further off
  - `moving.js` traffic and people; `seen.js` what is in the picture and in how much detail
  - `daylight.js` sun, sky and bounced light; `look.js` where the camera stands; `shading.js` changes to three.js; `assets.js` the files it loads
- `js/still.js` finished pictures, for the Render button and `trace.html` alike; `js/trace.js` the path tracing itself. `js/finish.js` what the samples are gathered into and what is done with them after the last one. `js/spare.js` gives memory back while a picture is made, `js/tangents.js` does one of three.js's sums without the rubbish it leaves, and `js/last-picture.js` gives back the street too on a page that makes only one picture (`trace.html`). `js/open.js` opens one street for the test pages. `js/plan.js`, `js/section.js`, `js/main.js` the editor.
- `js/sky.js` the clouds and sky. `js/golden.js` golden hour, and how the sky changes with a low sun. `js/glint.js` glare round the sun's reflections. `js/window-glass.js` how bright shops are by day and how much their glass mirrors. `js/guides.js` steadies what the clean-up goes by. `js/vivid.js` how strong a colour may come out. `js/sign-paint.js` how shop sign colours fade. `js/sun.js` where the sun is. `js/glow.js` how bright and what colour each lamp is. `js/gi.js` bounced daylight in the live view, and `js/litlive.js` its verandah lights. `js/sound-pixels.js` stops one bad pixel blacking out the live view.
- `js/screens.js`, `js/screens.css` the app as separate Start, Place, Design and Preview screens (see below).
- `js/around/` everything beyond the street itself, for every street. `record.js` turns whatever is known into one plain record of buildings, trees, roads and land: map data round a pin, a survey (`survey.js`, Dominion Road), or nothing at all for an invented street. Past the edge of the data it carries on as its own mirror image. `plant.js` adds trees up to the share of land a region usually has. `around.js` turns the record into shapes, `close.js` gives those within 130 m of the street real boards and iron, `flock.js` draws the rest in blocks by distance, and `ground-paint.js` paints lawns, drives, streets and car parks. What differs from region to region (roofs, walls, tree kinds and cover) is in `regions.js`; add a region there.
- `tools/survey/` measures roofs, heights and trees from LINZ's open LiDAR and aerial photos for `assets/around`.
- `vendor/` three.js r187 (three.module.js, three.core.js), unmodified.
- `assets/` ready to use. `models.bin` holds the people, trees and tables, packed small by `tools/pack-models.mjs` from `tools/models` and opened by `js/unpack.js`. `tools/models` is not published.
- `tools/` the scripts that made the assets. They hold absolute paths from the original machine and expect `npm i three@0.187.0 meshoptimizer`, a clone of microsoft/Microsoft-Rocketbox, and the npm packages `@dgreenheck/ez-tree` and `fitout-assets`. Needed only to rebuild assets.

Asset origins and licences: `CREDITS.txt`.

## Adding a place
Add a building pattern to `K` and a mix to `MIX` in `buildings.js`, list it in `PATTERNS` in `model.js`, add strip types to `TYPES` and templates to `PRESETS`.
Each new strip type also needs a surface in `SURF` and a function in `js/street/strips.js` for what stands on it, and a figure in `section.js`.

## Screens
The app runs from Start to Design to a full-window Preview. A street chosen on Start opens in Design. `?old` in the address still runs the earlier one-screen app, which loads nothing from `screens.js`. `index.html` sets `data-flow` from the address, and `main.js` calls `flow` where the two differ.
- `?sample=dominion`, `?sample=first` and `?place=lat,lon&pack=tram` open in Preview, as they are usually sent to someone to look at. Add `#design` to open in Design.
- There is one 3D view. Design shows it small and Preview shows it large, so the two never cost twice.
- The last four streets worked on are listed on Start, in their own storage. The one-screen app's saved street is copied in once and never changed.
- Card pictures are in `assets/start`. The map credit is text on the card, and again at the foot of the screen.

## The first visit
- The start screen comes first. `tools/preload.mjs` lists its files at the top of the published page, and keeps the street's files for `fetchStreet()`, which `main.js` calls once that screen is showing. An address with `?sample` or `?place` asks for everything at once.
- `skinahead.js` has the usual materials made by workers (`skinworker.js`) while files download. `skinwork.js` holds the drawing itself and needs no 3D library. `skins.js` picks up the results and makes anything else when a street asks.
- `early.js` makes drawn textures and street furniture on the page while files arrive. `shaders.js` asks the graphics card for all its programs at once, and only for the set the street is drawn with.
- To see where the time goes, open the published page and run `performance.getEntriesByType('mark')` in the console: each stage leaves a mark that starts with "street:".

## Files that do not arrive
`js/keep-trying.js` asks for a file five times, over about 15 seconds, before giving up. Use its `getFile` for anything the app loads. If part of the app itself is missing, `index.html` loads the page again, twice at most, and then shows a button.

## Real places (`js/real/`)
"Real place" in the header opens a globe. Drop a pin on a street (or search), choose a package, and the street and its surroundings are laid out from OpenStreetMap. `?place=-41.2945,174.7748&pack=tram` goes straight there (`today`, `tram`, `tramcars`, `bus`, `bike`, `leafy`, `people`).
- `regions.js` where a pin may be dropped: New York City and Auckland, and the rest of New Zealand with a note about what is borrowed. To open a new place, add its name and outline there, and some of its streets to `tools/check-regions.mjs`. Anywhere else is greyed out and a pin or link there says it is not ready. Add `&anywhere` to the address to try out a place before opening it. `open-places.js` draws the list on the globe.
- `osm.js` map data to a street: follows the street under the pin, measures building line to building line, reads lanes, parking, bike lanes and trams, and finds the side streets. What the map leaves out is estimated, and the picker says so.
- `coast.js` the sea and the wharves: the map draws the coast as a line with water on its right, and this turns it into outlines. `js/around/harbour.js` lowers the ground under them and builds the water, the sea walls and the wharf decks.
- `packages.js` fits a package to the width there is, and reports what had to be left out. A wide road keeps two traffic lanes each way where there is room, and its turning lanes at the lights. On a motorway a package can only add bus lanes (`motorway.js`).
- `city.js` close to the street: street grid, buildings on their outlines, parks. Houses, trees and everything further out come from `js/around/`. `geom.js` polygon helpers.
- `fetch.js` and `mapdata.js` the only files that go online. Map data (`mapdata.js`): ovp.dresel.systems, and overpass.private.coffee as soon as that fails or takes over 7 seconds; answers are kept for a week. Search: Nominatim (one request a second, never as you type). Ground heights: Terrain Tiles on AWS. Map: OpenFreeMap. None needs a key. Do not switch to overpass-api.de, which asks public sites not to use it.
- `landmarks.js` the skyline: some 1,200 well-known tall buildings worldwide in their mapped shapes, at their true position, height and bearing, up to 20 km off. A place draws those that would stand out most from the street; one that is close by replaces the plain building on its spot. Dominion Road gets the Sky Tower and central Auckland this way. The shapes are in `assets/landmarks`, made by `tools/make-landmarks.py`, so nothing is fetched from elsewhere. Bridges are left out, as are landmarks whose shape the map does not hold (the script lists them).
- `js/landmarks/` landmarks that people know by heart, modelled here in place of the mapped shape but on its spot: `own.js` lists them, `kit.js` has the round bodies, bars and plates they are made of, `sky-tower.js` is Auckland's, from published dimensions. Each part can say what it gives off after dark; `floodlit.js` gathers those for the path tracer.
- `../first-look.js` where the opening view of a real street stands: the spot with the least in the way, and the skyline in sight where there is one.
- `horizon.js` the other tall buildings out to 4.5 km, in any city, from a second map request made once the street is on screen. Closer than 900 m, the street's own map data has them.
- `store.js` holds the map data apart from the street (`st.real` is its key), so undo and autosave stay small. Saved street files include it.
- `st.tails` holds the real street past each end of the part being designed; `R.ext` is how far the scene runs there.
- Known limits: bridges lie on the ground, tunnels are left out, roundabouts end the street, and courtyards are roofed over.

## Places and light rail
- `js/places/auckland.js` Auckland: its strip types and templates, street details (signals, kerbs, markings) and the Dominion Road sample. Buildings are in files beside it: `auckland-lots.js` the plots that are known, `auckland-buildings.js` what goes on the others, `auckland-shops.js` a block of shops, `auckland-shopfront.js` its street side (shopfronts, verandah, upper storeys, parapet), `auckland-villas.js` the houses, `auckland-around.js` the backdrop, and `auckland-kit.js` the colours and tools they share. `js/places/auckland-props.js` holds its models and materials. `js/places/auckland-road.js` is the paint on the road: the painted median, right-turn bays, where bus lanes stop and start, no-stopping lines, and the cars waiting to turn.
- `js/places/auckland-city.js` the buildings of the city centre, on their mapped outlines: which kind stands where, and the shopfronts, verandah and roof they share. One file for each kind: `auckland-city-old.js` draws the plastered and brick blocks of the 1900s to 1930s, `auckland-city-small.js` shops of one to three storeys built or refronted since the 1950s, `auckland-city-office.js` concrete and glass office towers, `auckland-city-flats.js` apartment towers. `auckland-city-shopfront.js` holds the quieter colours of shopfronts there. `tools/check-city.mjs` tries every kind on awkward outlines.
- `js/places/auckland-arterial.js` Auckland's big divided roads: grass medians with trees, concrete medians, turning lanes and the signals on a median. `js/real/turning.js` reads them from the map's lane counts and turn arrows. `js/real/side-roads.js` finds divided side roads and `js/street/side-lanes.js` draws them where they meet the street. `js/street/slip-lanes.js` cuts slip lanes through the corners, with their islands, zebra crossings and the paths to them. `tools/big-roads.mjs` keeps the map of a real street and draws it in about 30 seconds.
- `js/places/auckland-city-paving.js` the basalt and granite paving of the city centre: which streets have it. The stone itself is `sawn` in `js/skinwork.js`.
- `js/places/auckland-city-street.js` what stands on that paving: lights, stone benches and bollards, modelled in `auckland-city-props.js`.
- `js/street/shared.js` streets that cars and people share on one level, such as Fort Street: a strip type of their own (`slane`), read from the map's paved living streets. Anything that moves asks `R.rise` how high the stone is.
- `js/street/bus-stops.js` bus stops where the map has them, in New Zealand: the yellow box with nobody parked in it, the sign, a shelter (`js/places/auckland-shelter.js`) where there is one and room for it, and people waiting. Streets saved before this have none until they are fetched again.
- `js/street/humps.js` speed humps, raised tables, cushions and the rubber bumps of car parks, where the map has them. Streets saved before this have none until they are fetched again.
- `js/street/roundabouts.js` roundabouts on the street: the round road, its kerbs, the island, and how traffic and people go round. `js/real/roundabouts.js` reads them from the map, where a road is split in two at the ring. Each road that is not divided gets a small island with a keep left sign where it meets one.
- `js/places/auckland-motorway.js` motorways: shoulders, the concrete barrier in the middle, guardrails, and noise walls where there are houses. `js/real/motorway.js` reads them from the map every 12 m, so lanes start and end where the map says, and a busway beside the motorway is part of it. A pin opens one when it is on the motorway itself.
- `js/places/auckland-busway.js` the platforms of a busway station: canopy, glass, seats and people waiting.
- `js/places/auckland-gantry.js` green direction signs over a motorway before each exit, saying what the map says the ramp leads to.
- `js/street/overbridges.js` bridges that carry other roads and paths over the street: deck, parapets and columns. `js/ground.js` raises the land beside the street to meet them.
- `js/street/on-bridge.js` a street that is itself a bridge over a motorway, a railway or a stream, as Market Road, Mount Eden Road and Border Road are (`below-bridge.js` draws the track and the water): the land falls away under it, the motorway runs through, and nothing grows on the deck.
- `js/places/auckland-flax.js` what grows in New Zealand's street beds and planters: flax, rengarenga, oioi and ground cover, modelled in `auckland-flax-props.js`.
- `js/places/auckland-poles.js` New Zealand's street poles: yellow signal poles, mast arms, 10 m lighting columns, sign posts and the power poles in side streets. `js/places/auckland-signage.js` says which signs go where (street names, bus lane hours, parking, give way, banners) and `js/places/auckland-signart.js` draws them. Every street in New Zealand uses them; street names come from the street itself. Trams mean no mast arms, as they would foul the wires.
- `js/places/auckland-marks.js` What is on the ground of Dominion Road today besides its lanes: asphalt footpaths and their patches, bus stop boxes, the yellow box at Bellwood Avenue, the red raised table in Valley Road and fire hydrants. Positions are measured from the middle of Valley Road.
- `assets/buses.bin` Auckland's navy and silver AT Metro buses, a single decker and a double decker, made from someone else's detailed model by `tools/make-buses.py` (needs Python with `bpy`) and opened by `js/carmodels.js`. `localBuses` in `js/fleet.js` decides which streets they run on. Look at one with `tools/model.html?k=busnz2`.
- `js/places/auckland-clutter.js` Litter bins, telecom cabinets (some painted by artists), seats and wheelie bins; `js/places/auckland-clutter-props.js` has their models.
- `js/around/grove.js` Trees of the surroundings as the street's own leafy models: a wide crown seen from the air becomes several trees. Used by the street, and in finished pictures for everything within 320 m of the camera.
- `js/places/auckland-trees.js` Auckland's street trees: tītoki, pōhutukawa, London plane and nīkau, grown in code for the live view and, leaf by leaf, for path-traced pictures. Their proportions, leaves and bark were checked against street trees on Google Street View: tītoki on Wallace Street, pōhutukawa on Gwilliam Place, Quay Street and Halsey Street, planes on Franklin Road and nīkau on Queen Street. `js/places/auckland-planting.js` decides which one stands where: one kind between side streets, with nīkau among them. Real streets in New Zealand use them too. `js/places/auckland-far.js` has the same species for the distance, a few hundred triangles each.
- `js/ground.js` hills. Streets are generated flat, then everything is lifted onto a height surface: paving, tracks and vehicles follow the slope, and each building keeps a level floor on a base. Any street can have a climb and a crest or dip (`hills` in a street file, controls under Scene); the Dominion Road sample adds surveyed heights (`js/places/valley-road-ground.js`).
- `tools/unchanged.mjs` compares the streets your code builds with main's. `tools/browser.mjs` serves a folder and opens a browser for the checks that need one. `tools/check-names.mjs` finds names that are used but never defined.
- `tools/stops.mjs` checks that everything at a tram stop fits on its platform; the placement and real-place checks both run it.
- `tools/clashes.mjs` checks that no pole or standing person passes through a building or verandah. `node tools/check-clashes.mjs list` says where. Faults still being fixed are counted in `KNOWN`; lower the number when a fix lands.
- `js/lightrail.js` track and stop strips, overhead wires, and how trams run and stop. Works in any place. `js/tram.js` holds the vehicle and stop furniture models.
- A street with `place: 'auckland'` gets the Auckland street details. Open it from File, "Open the Dominion Road sample", or set `data-sample="dominion"` on `<html>` to start with it. In `dev.html`, add `st=dominion`.
- The Dominion Road sample covers about 430 m either side of Valley Road and Walters Road, looking north. Street lines, angles, side streets, shop frontages and the houses behind come from OpenStreetMap (`js/places/valley-road-map.js`), so the credit shown in the 3D view and on rendered stills must stay. `AKL_LOTS` lists the shops on each side by their distance from the junction; names, dates and materials of the older ones follow published heritage records. Building heights, colours, ornament and shop names are assumed. The 20.1 m width is the one-chain road reserve.
- A side street can differ on each side: in `st.cross`, `L` or `R` may be `null` (no street on that side) or `{ o, k, cw }` (offset, slant and width), and `minor: 1` means give way instead of signals.
- Add `?sample=dominion` to the app's address to open straight into it.
