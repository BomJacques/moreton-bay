# Night, 28 December 2026
Asked for by the user after milestone (d2). Pictures: `docs/night-*.jpg`.

## What there is
- **Moon** in its true place and phase, with its true light. Clock menu: "Full moon, 9 pm" and "New moon, 9 pm" jump to the next ones.
- **Moonlight** goes through the same air, cloud, water and shadow sums as sunlight. At night all numbers are scaled up, because real ones are too small for the graphics card's half precision, and the exposure takes that out again.
- **Dusk** held to standard twilight tables below the horizon. The change from sun to moon is hidden while each glow is evened out.
- **Moonless nights** almost black: stars, beacons and the towns' glow.
- **Every star the eye can see**, 9,096 of them, from the Yale Bright Star Catalogue. Each has its true place, brightness and colour, and twinkles at its own pace. Faint ones drown in moonlight and city glow by themselves.
- **Beacon lamps** reflected in the water through the same wave sums as the sun, flashing in time.
- **Light from Brisbane, the port, Redcliffe, the northern suburbs, the Gold Coast and the Sunshine Coast** on the sky and under clouds.
- **Sun and moon discs** vanish behind storm cloud and heavy rain, leaving a glow.

## Checks
| Check | Result |
|---|---|
| Moon's place against the worked example in Meeus | within 0.08 degrees and 300 km |
| Full 24 December 2026, new at the eclipse of 12 August 2026 | yes |
| Full moonlight outside the air | 0.34 lux that night, an unusually near moon |
| Our air model against twilight tables, sun 2 to 18 degrees down | 1.2 to 3.0 times too bright, so corrected to the tables |
| Twinkling, brightness spread over 50 pictures | 2 to 8% above 30 degrees, 16 to 29% below 20 |
| The 73 stars first written from memory, against the catalogue | all within 0.03 degrees |
| Tests | 53 pass |

GPU ms at 1080p, median: by day, views 1 to 7, 9 and 10: 14.5, 10.9, 10.3, 13.4, 11.5, 9.8, 11.1, 13.1, 11.0; from 30 m looking down 15.5; storm 13.7. Redcliffe under a full moon 14.5, with no moon 14.5; Tangalooma with no moon 13.4. 60 fps allows 16.7.

## Simulated, approximated, for looks
- **From formulas:** moon, stars, moonlight, twilight level, lamp streaks, Walker's law for town glow. Their constants were written from memory; the moon's were checked against Meeus.
- **Estimated:** lamp strength (40 candela each), the shape of the town glow, brightness of cloud over towns, the port counted as 90,000 people, dusk colour, how dark night looks, spread of twinkling.
- **For looks, at the user's request:** sun and moon discs two to three times true size with the same total light; moon glitter held to silver; lamp streaks turned down to 0.7; upright light shafts; no disc in rain above about 14 mm an hour.

## Missing
The Milky Way and planets; the moon's dark patches; the moon by day; stars mirrored in calm water. Street and house lights at Redcliffe came on 30 December 2026: `docs/redcliffe.md`.
