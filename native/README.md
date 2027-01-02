# The native app
Draws streets with the graphics card's ray tracing hardware. The street itself still comes from the code in `js/`.

- `capture/` writes down one street as the browser hands it to the card: `node native/capture/capture.mjs <folder> "<options as for trace.html>"`.
- `tracer/` the renderer: the browser's tracing program word for word, with the hardware finding what each ray hits. `street-render <folder>` makes one finished picture.
- `app/` the window. `street-app <folder>` opens it (without a folder it takes `scene` beside the program); `--measure` prints how quick it is, without a window.

Grain is cleaned by Intel's Open Image Denoise 2.5.1, whose files go beside the program.
