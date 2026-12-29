# Milestone (d2): clouds, weather systems, rain on the water and light shafts
28 December 2026. RTX 2070 SUPER, 1920 x 1080, WebGPU. Pictures: `sky-*`; `sky-off-*` has clouds or shafts switched off.

## What there is
Five steady kinds of weather and three days that run by the clock: fine with a sea breeze, a southerly change, and summer thunderstorms with five storms, each with its own height, towers, anvil or none, lean and age. One weather state drives wind, waves, cloud, rain, haze and light.

## Checks
| Check | Result |
|---|---|
| Tests | 45 pass, 8 of them on weather |
| Main storm at mid-bay | gust 18.7 m/s at 16:05, before the rain, which peaks at 75 mm/h at 16:12 |
| Waves | follow the wind about half an hour late |
| Midnight | no jump in wind or waves at 60 times speed |
| Sea-breeze wind, 3 pm | 7 m/s; Bureau December mean 6.9 at Brisbane Aero |

## After the user's photos and notes
| Point | Before | Now |
|---|---|---|
| Green against blue in the darkest mid-bay water, morning breeze (1 = equal; photo 0.7, from a phone that raises blue) | 1.76 | 1.44 |
| Mean colour of the near water, same view (photo 52, 84, 103) | 63, 100, 92 | 50, 73, 76 |
| How alike the sea is one repeat of a wave patch away | 100% | 14% at most over four repeats each way |
| Distant storm | folded like a curtain, rain in straight panels | billows; rain leans with the wind, uneven, some dries up before landing |
| Thin cloud | small lumps | flat layers; new weather "Layered cloud, light air" |

Only the 397 m and 61 m patches are blended. The two ripple patches, 11 and 2 m, still repeat, too small to pick out by eye in our views.

## Shafts and drifting cloud, after more notes from the user
| Point | Before | Now |
|---|---|---|
| Change in the shafts each tenth of a second (brightness steps of 255, over the whole picture) | 6.2 to 7.2 | 2.3 |
| Where shafts show | any downward look | only within 28 degrees of straight along the beam, inside the water |
| How cloud moves, clock at 30 times real, pixels a step | 0 for about 34 steps, then 1.7 at once | 0.25 to 0.27 every step |

- Shafts are averaged over half a second and stand upright, so they fan out from straight below the eye. Real beams lean with the sun: upright is a **visual** choice, at the user's request.
- Cloud stood still and then jumped because three.js had merged the two sky maps into one input, so the fade between them did nothing. They are now kept apart, and both slide with the wind using the distance to each cloud. Thin high cloud is assumed to be at 9 km.

## Speed, GPU ms (median)
| Redcliffe | Mid-bay | Backlit | Tangalooma | Spray | Underwater | Aerial | Forest | Under trees | From 30 m, looking down | In the storm |
|---|---|---|---|---|---|---|---|---|---|---|
| 14.1 | 10.6 | 11.5 | 13.0 | 11.0 | 9.4 | 10.6 | 12.6 | 10.8 | 15.1 | 13.0 |

60 fps allows 16.7. The light shafts were given two more steps after this was measured. WebGL2 fallback: 74 to 88 fps mid-bay, with the same clouds, rain and splashes; it still has no flowing water near the eye, and looks half drawn for the first 10 to 25 s.

## Simulated, approximated, for looks
- **Simulated:** light through cloud with real depth, from the same sun and sky; cloud shadows on sea and land; rain between the eye and what it looks at; waves that lag the wind.
- **Approximated:** weather follows a written timetable, it is not worked out from the air's physics. Light scattered many times in cloud is a sum of four copies. The sky is redrawn in strips, so clouds are up to about a second old. Storm gusts spread as a ring.
- **For looks:** shapes of clouds, splashes and lightning; brightness inside heavy rain; light shafts seen from above, whose pattern is the real focusing by the waves but whose contrast is raised 1.7 times. Shafts show only looking down, and only where direct sun reaches the water.

## Known faults
- Shaded cloud looks a little warmer and greyer than the blue-grey in the user's photos.
- No whitecaps yet, so a squall looks too smooth: milestone (f).
- On glassy calm water there are almost no shafts, because there are no waves to bunch the light.
- Still open from (d): short freeze when jumping to Redcliffe, plain blocks for wrecks, no land or marks mirrored in calm water, 28 marks on dry land.
