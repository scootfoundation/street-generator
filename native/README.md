# The native app
Draws streets without the browser's path tracer. The street itself still comes from the code in `js/`.

## A finished picture without a graphics card
For an agent's cloud machine, or GitHub's. Once, about 2 minutes:

    bash native/setup.sh tracer
    (cd native && cargo build --release -p street-render)

Then, about a minute and a half each at 1500 × 1000:

    node native/picture.mjs "st=dominion&v=after&cam=207.6,9,1.7,215,3,1.9&fov=40&people=soft" out.png

- The options are those of `dev.html` (`st`, `v`, `cam` or `p`, `fov`, `l`, `s`, `sun`, `hills`), with `people=soft` for people blurred as they walk, and `tod=dusk` or `night`.
- It uses your own `js/` as it is, so change a model and run it again: nothing to build.
- `--n 8` is half a minute quicker, and a little softer in mirrored glass. The usual 16 is close to 160 samples spread evenly. `--w 3000` for a larger one, as quick: it has 4 samples a pixel, and the sky is drawn once for each and not 4 times.
- `--keep <folder>` writes the street down. Give that folder in place of the options and only the tracing is done again.
- It takes up to 2.5 GB, and 3.3 GB together with the browser beside it. It uses every core: two at once take twice as long each.
- If it fails, `--say` shows all that it and the page print. What it took to make quick is in `FASTER.md`.

After a change to the renderer or to how a street is handed over: `node tools/check-native.mjs`, two minutes. It makes one small picture here and one with the browser's own tracer, and they have to match. GitHub does this for every pull request.

## What is where
- `picture.mjs` the command above. `look.mjs` shows the app's own page, still or moving, as a picture.
- `page/give.js` builds a street in a browser and hands it over, through `js/native.js`. Used by the app and by `picture.mjs`.
- `tracer/` the renderer: the browser's tracing program word for word. With a card, its ray tracing hardware finds what each ray hits (`engine.rs`); without one the program is turned into C++ and Intel's Embree does (`cpu.rs`).
- `app/` the window: today's editing screens with the traced street in place of their 3D view. See below. `street-app --street "st=dominion&v=after"` opens one street alone, and `street-app <folder> --measure` prints how quick it is, without a window. Needs all of `setup.sh`.

Grain is cleaned by Intel's Open Image Denoise, whose files go beside the program.

## The app
`street-app` opens the editing screens. Beside the program it needs a folder `web` with `index.html`, `CREDITS.txt`, `js`, `vendor` and `assets`; where it was built it uses the repository itself.

To see it at work without a graphics card, in a browser, with a picture of each step:

    node native/edit.mjs out --only camera      (or change, night or pair: each takes 2 to 6 minutes)

Files in `app/page/` are read afresh each time, so a change to them needs no build.

- There are two pages. The one on screen is the browser app's own `index.html` with `page/app/app.js` added. The other, `page/builder.js`, is never seen: it builds each street with `js/` and hands it over, so that the first never has to wait.
- `src/desk.rs` is between them: what is to be built, in which order, and how far each picture is. Only the newest street is built for the live picture, and one that is out of date is stopped.
- `src/live.rs` shows the live picture, and swaps in another street once it is on the card. `src/view.rs` decides its size and how it is cleaned.
- `src/render.rs` makes finished pictures. They go to `Pictures/Street generator`.
- `page/app/pictures.js` lays the traced picture over the 3D view. That view keeps the camera and the mouse, and shows whenever the traced picture is of an older street: that is the "quick view".
- Cameras are in the street file, as `cams`: `{ id, name, from, at, fov, shape, sun, tod, ver }`. `from` and `at` are in metres, as in the 3D scene; `fov` is the picture's own, top to bottom. `page/app/cameras.js` has the sums, and `tools/check-cameras.mjs` checks them. The website leaves them alone.
- `cargo check -p street-app --target x86_64-pc-windows-msvc` finds mistakes in the parts for Windows, after `rustup target add x86_64-pc-windows-msvc`.

## Only Scott's PC can tell
How quick the moving view is, memory on the card, the window itself on Windows, and anything that differs between graphics drivers. Ask the coordinator.
