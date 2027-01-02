# Making a finished picture quick without a graphics card

Goal: 120 s or less for the whole job, on a cloud machine of 4 cores (Xeon 2.3 GHz, 15 GB) with no graphics card.

The benchmark, always the same and timed from start to saved picture:

    node native/picture.mjs "st=dominion&v=after&cam=207.6,9,1.7,215,3,1.9&fov=40&warm=47&sun=.9&people=soft" out.png --say

1500 × 1000, people blurred, 8 samples a pixel (the first rows had 4). Times are seconds, with nothing else running.

| | What changed | Before | After |
|---|---|---|---|
| 1 | The tracing program runs as C++ with Embree, in place of a software graphics card | 25 a sample + 12 | 3.8 a sample + 0.4 |
| 2 | The colour and direction guides are cleaned before the picture is: 2 to 4 samples do, where it took 16 or more | 61 (16 samples) | 15 (4 samples) |
| 3 | Each pixel has its own moment of the people's movement, so a few samples give a smooth blur, not a few ghosts | 48 samples at least | any number |
| 4 | The renderer draws the sky (js/sky.js's own program, as C++), and puts the surfaces' pictures on their sheet itself | 87 to 100 until the first picture | 51 until tracing starts, 78 in all |
| 5 | Pieces go to the renderer as Blobs, people's moments work out only the people, and the sky is drawn while the browser works | 78 in all (4 samples) | 55 |
| 6 | Small shapes that stand still are in one search tree, not 26,000; big arrays in large pages | 4.4 a sample | 3.3 |
| 7 | After half the samples, the rest go where the samples round a pixel show different things: edges, leaves, glass | error¹ 32.0 | 33.0 |
| 8 | The light from the sky is drawn while surfaces are made; pictures are not sent in batches | street ready at 35 | 29 |
| 9 | The browser has one thread to itself while the sky is drawn, which stops when the street is there: the rest is drawn only where no building hides it | street ready at 29 | 27 |
| 10 | The table of light that rough surfaces lose is a file now. The software graphics card made it again each time, and everything waited | street ready at 27 | 23 |
| 11 | A ray that asks whether a light is hidden is only sent by chance where that light would hardly show, and counts for more when it is. Colours and the sky's table are looked up, not worked out | 4.76² | 4.22 |
| 12 | Weathering of surfaces keeps its numbers in flat rows and remembers the noise it has already worked out: 1 s, not 5, and the same street to the byte. The workers that paint surfaces start with the page, not after the models | street ready at 23 | 19 |
| 13 | Which way pictures run across shapes is worked out on plain numbers. Lighter shapes that only the live view and its shadows use are not made for a finished picture. The same street to the byte | street ready at 19 | 17 |
| 14 | Clear glass follows what it mirrors 3 times as readily, and counts it for a third. The same light on average, in the same time | error in the tram's windows³, 8 samples: 23.6, 16: 26.0 | 25.3, 27.2 |
| 15 | After dark 8 lamps are drawn for each spot the camera sees, and the one that would give it most gets the ray. By day nothing changes | 8 samples, night: error 23.0 in 5.2 s, dusk: 21.1 in 5.3 | 26.4 in 7.7, 25.6 in 8.2⁴ |
| | Now, with 8 samples | | 51 |
| | Now, with 16, the usual since the time allows it: error 35.3, in the tram's windows 28.6 where 8 samples had 26.4 | | 76 |

¹ Against 160 samples, in decibels: higher is better. 4 samples spread evenly 29.8, by need 30.8. 8 by need look the same to the eye, apart from mirrored scenes in the tram's side windows, which are still softer.

At 3000 × 2000, with 4 samples: 84 in all. It was 105 before the sky was drawn by how many pixels there are (4 times each at 1500 × 1000, once here), which took 17 and now takes 2.

The browser app on the same machine, same view at 1500 × 1000: 2 samples were not done after 580 s.

³ At 900 × 600 against 255 samples. In views without clear glass close by it changes nothing: within 0.1 at night and in another street.

⁴ 600 × 400, tracing alone, old and new in turns, against 250 samples. Before, 16 samples gave 25.2 at night in 10.5 s.

² 600 wide, 8 samples, runs taken in turns and the quickest of 3: whole runs differ by 5% by themselves. At night 3.63 and 2.84. Over 100 samples it comes out as bright as without, to 0.02 of 255.

## The moving picture by lamplight
It follows the finished picture's own numbers for dusk and night (`When` in `finish.rs`), so nothing jumps when it sharpens. Lone bright specks were cut down to 8 times what stands round them, which by day takes nothing and at night left 27% of the light. Measured with `street-app <folder> --measure small`, one sample a pixel after moving, against the settled picture:

| | light | error |
|---|---|---|
| night, before | 27% | 12.6 |
| night, no such limit, and smoothing that minds differences half as much | 87% | 20.5 |
| day, before and after | 104%, 102% | 24.0, 24.2 |

## To measure on a PC with a graphics card
- 2, in the live view: glass should clear at 1 to 4 samples.
- 4: the sheet of pictures took 9 s of the 29 s handover there.

## Before you compare two times
The cloud machine itself drifts. The same street and the same program took 54 s to trace, and 59 to 63 s half an hour later. So run the old and the new in turns, at least three times each, and never compare with a time from earlier in the day.

## What did not help
- Giving up faint paths sooner: 4% quicker, and as much worse.
- Other ways to compile the tracing program (-O3, looser sums, a recorded profile of a run): the same, or 1% better at most.
- Leaving all of the sky until the street is there: the browser is 2 s quicker, and the sky then takes 6.
- Search trees of higher quality (spatial splits): 2 s longer to make, no quicker to trace.
- Judging each pixel by its own few samples alone: those that happened to agree got no more, and the tram's windscreen looked like frost. Its surroundings of 7 × 7 decide now.
- Putting the sky behind before the grain is cleaned: straight edges come out the same, and palm leaves smear.
- Another HTTP server than tiny_http: just as quick.
- Handing over shapes without the token search trees: 0.3 s of 7.4. Easy to get wrong, too: the renderer takes its number of triangles from them, and a leaf can only count 65,535, so large buildings lost their cornices.
- A table of where to start looking in the sky's own table, and its sines worked out beforehand: the same picture to the byte, and 1% quicker, which is less than runs differ by themselves.
- Keeping the grown trees from one version of a street to the next: it would save 0.7 s of each change in the app, and hold over 100 MB for it. Not done.

## The same picture from fewer rays: five ideas
A sample sends only 2.7 rays: of all rays 37% come from the camera, 33% are the first bounce, 20% go to lights, and all that go deeper are 13%. So paths cannot get much shorter. What error is left by day sits in windows, edges and leaves: the worst twentieth of the pixels holds 60% of it. All at 900 × 600 with 8 samples, which has 31.1 in all and 23.6 in glass, against 255 samples:
- Sharing samples out in another way (a quarter of them evenly and not half, more at the worst places, or by how noisy the light is): 30.3 to 31.1.
- Glass follows what it mirrors more readily: 31.3 and 25.3. Kept, row 14. 2 times gives 24.8 in glass, 4 times 25.5, 8 times 25.4 and less elsewhere.
- Random numbers that are spread evenly over neighbouring pixels: 0.2 worse. The cleaner wants each pixel on its own.
- The cleaning: some of the uncleaned picture mixed in, guides as they are, a lower limit for stray bright light. Each worse, by 0.02 to 7.
- One ray from the camera for two bounces where a pixel shows one thing: at most 4% quicker, 0.7 to 1 worse.
- Choosing the sky more or less often than lamps, by day: no difference.

### After dark
There the error is not in windows but everywhere: a spot draws one lamp of hundreds, which mostly lies behind it or far away. All at 600 × 400 with 8 samples, which had 23.0 in 5.2 s:
- Several lamps are drawn and one gets the ray: 4 give 24.7, 8 give 25.7, 16 give 26.2 in far more time. Drawing them deeper than the first surface adds 0.1 to 0.2 for a third more time. Kept with 8, row 15.
- A lamp that a bounced ray runs into counts for less by as much as it is likelier to be drawn: 0.5 more, at no cost. Kept.
- Lamps that would hardly show get a ray less often (80 times what is usual in the picture, and not 2): half a second less, 0.1 more. Kept. 300 to 1000 scored up to 0.7 more at night, probably only because the cleaner darkens even noise less, and the picture itself is noisier, so it is not used.

Dusk and night used to come out too dark with few samples (10 of 255 at dusk), because a few very bright dots held most of the light and the cleaner took them out. That is gone at dusk and halved at night.

Is the light the same on average? With the limit on stray bright light off and 255 samples everywhere, 1, 3 and 8 draws agree within 0.3% for the whole picture, 0.5% for the road and 2% for a wall. With the limit on, that wall was a quarter too dark before and is a seventh too dark now: the limit cuts less off when no sample is that bright.

## Where the time goes now
17 s until the street is there, 1 to load it, 28 for 8 samples or about 55 for 16, and 3 to finish. Of the tracing, half is Embree following rays and half the tracing program. The dearest single thing in it, reading surfaces' pictures, is a tenth. There is no slow spot left: what comes next has to need fewer rays.

When one strip of a street gets narrower, 162 of its 166 pictures (508 of 510 MB) go to the renderer again just as they were. Sending is about 1 to 2 s of the 7 to 9 s that a handover takes here. The rest is the browser packing the shapes.
