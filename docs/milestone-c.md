# Milestone (c): light in the water
28 December 2026. RTX 2070 SUPER, 1920 x 1080, WebGPU, afternoon sea breeze, typical water. Pictures: `c-1` to `c-15`; `c-off-*` have one technique switched off, `c-on-6-shafts` has the shafts on; `b-*` are the state before.
View 4 was moved: it was called shallow sand but stood over 8.6 m of water. It now stands over 2.0 m, so it does not compare directly with `b-4`.

## Speed
| View | GPU ms, median | 95% | Before (b) |
|---|---|---|---|
| 1 Redcliffe | 6.95 | 7.01 | 4.06 |
| 2 Mid-bay | 7.21 | 7.27 | 3.93 |
| 3 Backlit | 8.13 | 8.19 | 4.00 |
| 4 Tangalooma | 7.41 | 7.41 | moved |
| 5 Spray | 7.54 | 7.60 | 4.06 |
| 6 Underwater | 5.64 | 5.70 | 3.87 |
| 7 Aerial | 7.47 | 7.54 | 4.06 |

60 fps allows 16.7 ms. Not drawing the light maps saves about 0.4 ms (measured at the old view 4 and at view 6). The other switches blend an effect out but do not skip its work, so they have no separate cost here.

## Checked against numbers
| Check | Result |
|---|---|
| How deep you can see | Four sites off Redcliffe: ours 1.4 m, measured 1.1 to 1.6 m. Off Tangalooma: ours 3.7 m, published about 5.5 m. **Two of these set the amounts, so this is mostly a fit** |
| Mid-bay colour | Comes from the clearness readings and published optics, not from the user's video. It came out green, as in the video. Typical water at mid distance (76, 110, 127), "Between" (63, 101, 124), clear day (56, 96, 123); the user's photo (57, 107, 131) |
| Light patterns lose no light | Average brightness 0.997 and 0.996 of what went in, 1.000 in the sheet used for shafts |
| Energy | Water never sends back more light than arrives |
| Seagrass area | 184 km2 drawn, 60 km2 weighted by cover. Not compared with a published total |
| Wave height at one point, worked out on the processor | Within about 2 cm |

Tests: 24 of 24.

## Techniques, each with a switch
| Technique | What it adds | Kept |
|---|---|---|
| Measured water types | Murky west, clear east; largest differences from the air | yes |
| Light patterns | Turns flat green into sunlit sand (`c-off-4-caustics`) | yes |
| Seagrass and reef | Kooringal, Scarborough (`c-11`, `c-9`) | yes |
| Glow and sideways light in waves | Average change 3.3 of 255: greener water towards the sun. Single crests hardly stand out | yes |
| Light shafts | Average change 0.5 of 255: not visible | **off by default** |

## Simulated, approximated, invented
- **Simulated:** absorption and scattering by water, algae, stain and silt; light patterns, by bending sunlight through the drawn waves on to the real sea floor; the circle of sky seen from below.
- **Approximated:** three colours, not a full spectrum. Light scattered many times uses a measured shape, not a path tracer. Glow follows one scattering only.
- **Measured:** where seagrass, reef and mud are; the pattern of silt (satellite, one clear day); how deep you can see in the west.
- **Estimated:** stain, silt over shallows, sea floor colours. **Invented:** the shapes of single weed and reef patches.

## Faults found and fixed
Underwater haze several times too bright; ships visible through a solid wave; light patterns reading the sea floor in the wrong place; wave height at a point 6 cm wrong in 10; view 4 over deep water.

## Not right yet
- Crests do not glow the way they do in photos. The waves here are too rounded; steeper ones come in (d).
- Seagrass and reef are flat colour. Real shapes come in (c2).
- Silt does not move or stir yet: (d) for waves and tide, (e) for the boat.
- Reef patches look too smooth-edged close up.
- No reef map covers the wrecks. The "Inshore, algae and sponge" area in the state map is not drawn.
- No path-traced reference picture yet; the brief asks for one. Milestone (g).

## Without WebGPU
107 fps at view 4. Light patterns and water types work; waves are coarser, as before.
