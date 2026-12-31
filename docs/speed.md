# Speed

Asked for: 60 pictures a second at 1080p on an RTX 2070 SUPER, so at most 16.7 ms each. Measured on 29 December 2026 in the Windows program at 1920 × 1009 with the graphics card's own timer; readings of the same picture differ by about 0.5 ms.

| Aboard, seen from astern unless noted | Before (0.3.1) | Now (0.3.2) |
|---|---|---|
| Mid-bay, afternoon sea breeze | 25.0 ms | 13.5 ms |
| Mid-bay, nobody aboard | 20.5 | 8.7 |
| Redcliffe, sea breeze | 24.6 | 13.6 |
| Mid-bay, summer thunderstorms | not measured | 15.3 |
| Mid-bay, cyclone approaching | not measured | 15.3 |
| Scarborough harbour, sea breeze | 23.6 | 13.9 |
| Tangalooma beach, cyclone approaching (the slowest found) | not measured | 16.5 to 16.7 |

## What was slow, and what was done
- **Light glowing through crests, 7.5 ms.** Worked out at every water pixel, even where it could not show, repeating reads that hardly change. Now only by day and near enough to show, with those reads done once. The same five steps.
- **The view from below, 3 ms.** Every pixel of sea, land and sky worked out how it would look from under water. Now only when the eye is there.
- **The ketch, about 2 ms.** Her 300,000 triangles shared no points, so 908,000 points were worked out three times a picture. Now 173,000. The shape is the same to the last bit.
- **The land and sea floor, about 2 ms.** Beach, grass, road and seabed patterns were all worked out everywhere. Now only where each shows, and not where the water over it lets through less than 1 part in 400 of the light.
- **The sea's surface, about 5 ms.** Drawn in strips so points are reused (no change to see), and with fewer points: 384 across and 1.8% of the distance apart, from 640 and 1.1%. The slopes that light the water are still worked out for every pixel. This is the one saving that changes the shape at all.
- **Reflections of the boat, about 1 ms.** The mirror picture is a little sharper (0.6 of the size, from 0.5) but no longer has its edges smoothed; the water ripples it anyway. It is read only where the boat can appear.
- **Froth, rain rings, spray haze and light patterns** are worked out only when there are any.

## Checks
Before and after pictures were compared side by side in 20 cases: calm, breeze, storm, cyclone, night, from the wheel, underwater, half under, harbour, forest, reef and from the air. No difference in kind was found; waves fall slightly differently because of the coarser surface.

Not measured: other graphics cards, and long trips. At bigger window sizes the time grows with the number of pixels.

## With the real Redcliffe (0.4.0, 30 December 2026)
Same card and size. Readings of one picture differ by up to 1 ms.

| | ms |
|---|---|
| Redcliffe, calm, at the wheel | 14.2 to 15.5 |
| Redcliffe, cyclone, at the wheel | 13.4 |
| Scarborough harbour, sea breeze or calm, from astern | 13.5 |
| Scarborough harbour, cyclone, at the wheel | 14.3 to 15.3 |
| Tangalooma, cyclone, at the wheel | 15.1 to 15.3 |
| Tangalooma, thunderstorms, from astern | 16.5 to 16.9: at the limit, 59 to 60 fps |
| Tangalooma, cyclone, from astern | 16.3 to 16.9: at the limit, 60 to 61 fps |

What paid for the city: paint noise read from a stored block instead of worked out (about 3 ms), no light inside waves too far to be told apart (about 1 ms), and far detail left out. Before these it stood at 17 to 21 ms.

## With the inside of the boat, tinny, wrecks and dolphins (0.5.0, 31 December 2026)
Same card and size, reading by reading within 1 ms.

| | ms |
|---|---|
| Mid-bay, sea breeze / cyclone, from astern | 15.2 / 16.1 |
| Redcliffe, sea breeze, from astern | 14.7 |
| Tangalooma, thunderstorms / cyclone, from astern | 14.8 / 15.3 |
| Beside the Tangalooma Wrecks, from astern | 15.2 to 15.9 |
| Below deck: mid-bay / everything alight, all doors open | 11.4 / 15.9 to 16.3 |
| Below deck after the light and materials were reworked, sea breeze: middle reading in four rooms (readings from 9.9 to 16.3) | 12 to 13 |

## With walking on deck, the tinny's wash and new textures below (0.5.1, 31 December 2026)
| | ms |
|---|---|
| Mid-bay, sea breeze, from astern / at the wheel / walking on deck / below | 14.1 / 12.5 / 13.5 / 12.6 |
| Redcliffe, sea breeze, from astern | 14.4 |
| Mid-bay, cyclone, from astern | 15.1 |
| From astern of the ketch, the tinny left lying off | 9.9 to 11.3 |
| Four rooms below deck, middle readings | 10.3 to 11.3 |
