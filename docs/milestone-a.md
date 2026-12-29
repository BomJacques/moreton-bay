# Milestone (a): data, terrain and sea floor
28 December 2026. RTX 2070 SUPER, 1920 x 1080, WebGPU. Pictures: `a-1` to `a-8`.

| View | GPU ms, median | Draws |
|---|---|---|
| 1 Redcliffe shoreline | 0.98 | 118 |
| 2 Mid-bay | 1.11 | 110 |
| 3 Backlit crest | 1.18 | 118 |
| 4 Shallow sand near Tangalooma | 1.05 | 113 |
| 5 Spray close-up | 1.38 | 86 |
| 6 Underwater | 0.72 | 103 |
| 7 Aerial | 1.25 | 35 |
| 8 Drained bay | 1.38 | 57 |

All ran at the screen's 240 fps. Jumping to a far view stalls once, up to 257 ms, while it builds terrain. Tests 7 of 7. The WebGL2 fallback drew view 4 with no errors; the others were not tried in it.

## Fixed after looking
- Haze and brightness washed everything out.
- Heights were read after the Earth's curve was applied, so distant land was drawn as if it were under water and the banks vanished from the air.
- Underwater, the sea floor, surface and background did not meet, leaving a dark band.
- Redcliffe view had no beach in it.

## Not right yet
- **Water, sky and sun are stand-ins**: flat mirror, plain gradient, oversized sun. Milestones (b) and (c).
- Views 3 and 5 have no crest or spray to show yet.
- Land is bare: no trees or buildings, and the picture is stretched on close slopes.
- Redcliffe's low sandbank comes from 30 m survey cells; its real edge will differ. The real foreshore walls and rocks are missing.
- The wrecks are rough blocks.
- From the air, land stops in a straight line where the data ends, north of Bribie Island's southern end. It is out of sight from the water route views.
