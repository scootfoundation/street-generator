# Making a finished picture quick without a graphics card

Goal: 120 s or less for the whole job, on a cloud machine of 4 cores (Xeon 2.3 GHz, 15 GB) with no graphics card.

The benchmark, always the same and timed from start to saved picture:

    node native/picture.mjs "st=dominion&v=after&cam=207.6,9,1.7,215,3,1.9&fov=40&warm=47&sun=.9&people=soft" out.png --n 4 --say

1500 × 1000, people blurred. Times are seconds, with nothing else running.

| | What changed | Before | After |
|---|---|---|---|
| 1 | The tracing program runs as C++ with Embree, in place of a software graphics card | 25 a sample + 12 | 3.8 a sample + 0.4 |
| 2 | The colour and direction guides are cleaned before the picture is: 2 to 4 samples do, where it took 16 or more | 61 (16 samples) | 15 (4 samples) |
| 3 | Each pixel has its own moment of the people's movement, so a few samples give a smooth blur, not a few ghosts | 48 samples at least | any number |
| 4 | The renderer draws the sky (js/sky.js's own program, as C++), and puts the surfaces' pictures on their sheet itself | 87 to 100 until the first picture | 51 until tracing starts, 78 in all |

## To measure on a PC with a graphics card
- 2, in the live view: glass should clear at 1 to 4 samples.
- 4: the sheet of pictures took 9 s of the 29 s handover there.

## What did not help
