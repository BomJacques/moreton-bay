# Milestone (c2): trees, seagrass and reef, and water colour from local knowledge
28 December 2026. RTX 2070 SUPER, 1920 x 1080, WebGPU, afternoon sea breeze. Pictures: `d-1` to `d-16`; `d-off-*` have the new shapes switched off.

## Speed
| View | GPU ms, median | Triangles |
|---|---|---|
| 1 Redcliffe | 9.90 | 22.2 M |
| 2 Mid-bay | 7.27 | 4.2 M |
| 3 Backlit | 8.19 | 4.2 M |
| 4 Tangalooma | 8.06 | 4.6 M |
| 5 Spray | 7.67 | 4.0 M |
| 6 Underwater | 6.82 | 4.6 M |
| 7 Aerial | 7.86 | 3.5 M |
| 9 Forest from the water | 8.39 | 7.0 M |
| 10 Under the trees | 8.59 | 6.1 M |

60 fps allows 16.7 ms. Just before the last change to the number of trees, switching trees and sea floor shapes off saved 2.7 ms at Redcliffe, 1.1 ms at view 9 and 3.5 ms at view 10, and under 0.8 ms elsewhere. WebGL2 fallback: 95 fps at view 9.

## Changed after the user's notes
| Note | Before | Now |
|---|---|---|
| Channel between the wrecks and the beach is about 45 ft | 8 to 9 m | 13.7 m (45 ft) |
| Its bottom cannot be seen | | Secchi there 10.5 m, less than the depth, and no floor in `d-14` |
| Deep blue near Moreton | green | blue there (`d-15`), green in the west (`d-16`) |
| Colour changes past Pearl Channel | | the satellite's silt halves near 153.28 to 153.29 E; the channel's own position is not confirmed |

Off Tangalooma: 4.8 m visibility, published about 5.5 m (was 3.7). West sites unchanged at 1.4 m, measured 1.1 to 1.6.

## Trees
Height and cover are from a 1 m map; kind is from the state's vegetation map. In five test plots our crowns cover 0.32 of the ground, the map 0.37. The test plot near Tangalooma averages 13.8 m, tallest 27.9 m; the map's own values were not checked against measured trees. Places, shapes and colours of single trees are invented.

## Not right yet
- Under the trees the crowns are too dark, trunks look alike, and trees cast no real shadows. Left for the end, as the user asked.
- Rocks do not disturb the surface yet: (d).
- Kooringal water is so green and murky that seagrass shows only close up. Not checked against anything.
- Trees are not mirrored in the water.
- Straight down, the deep water near Moreton still leans to dark teal.
- Bare rocks in view 1 stand where the reef map says; single rocks are invented.
- Licences still open: Flinders Reef map, and the 2011 seagrass map (one copy says non-commercial).
