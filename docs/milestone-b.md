# Milestone (b): sky, waves and water surface
28 December 2026. RTX 2070 SUPER, 1920 x 1080, WebGPU, afternoon sea breeze. Pictures: `b-1` to `b-10`; `b-off-*` have one technique switched off; `a-*` are the stand-ins this replaces.

## Speed
| View | GPU ms, median | 95% |
|---|---|---|
| 1 Redcliffe | 4.06 | 5.24 |
| 2 Mid-bay | 3.93 | 5.05 |
| 3 Backlit | 4.00 | 5.18 |
| 4 Tangalooma | 3.93 | 5.11 |
| 5 Spray | 4.06 | 5.18 |
| 6 Underwater | 3.87 | 4.65 |
| 7 Aerial | 4.06 | 4.72 |

60 fps allows 16.7 ms. Mid-bay split, by leaving parts out: moving the waves 1.96 ms, drawing the sea 1.12 ms, everything else 0.72 ms. The on/off switches below blend an effect out but do not skip its work, so no separate cost is given for them.

## Checked against numbers
| Check | Result |
|---|---|
| Wave height and period, Redcliffe buoy 2000-2010 | Buoy median 0.33 m at 2.9 s. Ours at 6 m/s wind: 0.38 m at 2.7 s. Buoy 0.75-1.0 m at 3.8 s; ours at 14 m/s: 0.87 m at 3.6 s. Slightly short |
| Total slope, Cox and Munk's law | Within 20% in all three seas (test limit); sea breeze 0.0360 against 0.0360. The smallest ripples are set to make up the total, so this is partly by design |
| Graphics card waves against the processor's | Largest difference 0.008 mm in 0.42 m |
| Dispersion | Deep, shallow and ripple limits correct; slowest ripple 0.231 m/s |
| Light | Sun plus sky on the ground never exceeds what arrives above |
| Colour against the user's photo | Water at mid distance (55, 109, 130), photo (59, 107, 131). Upper sky (88, 128, 180), photo (90, 129, 211). **One photo, and exposure and mid-bay water colour were tuned with the photos and video in view, so this is a fit, not a prediction** |

Tests: 20 of 20.

## Techniques, each with a switch
| Technique | What it adds | Kept |
|---|---|---|
| Waves | Everything | yes |
| Fine ripples | Without them the sea looks like oil (`b-off-2-ripples`) | yes |
| Roughness from waves too small to draw | Without it the sun's path disappears (`b-off-3-rough`) | yes |
| Refraction, including sunken things seen higher than they are | Without it the wrecks show a dark slab under them (`b-off-4-bend`) | yes |
| Air haze | Small at these distances, needed for the island from Redcliffe | yes |

## Simulated, approximated, invented
- **Simulated:** sky colour with multiple scattering; sun's size and brightness; exact Fresnel reflection; wave motion and speed.
- **Approximated:** the sea is random waves of the right sizes, the same all over the bay apart from fading in shallows. Light uses three colours, not a full spectrum. A reflection that hits another wave is a fixed mix.
- **Estimated:** aerosol haze, water colour, preset winds, fetches and swell.

## Faults found and fixed
Overexposed low sun; dark slab under the wrecks; rings in the haze from above; sea floor showing through wave troughs in strong wind; blank surface from below.

## Not right yet
- **No whitecaps or foam.** The strong south-easterly looks too tame without them. Milestone (f).
- **No sunlight glowing through crests** and no caustics on the sand. Milestone (c).
- **No clouds.** Every photo has them, and they change the light on the water. Not in the brief; see `IDEAS.md`.
- The mainland ranges on the western horizon in the photos lie outside our map.
- The wrecks and island are not mirrored in the water.
- Crests look rounder than in the video. Milestone (d) adds steepening by tide and shallow banks.
- The scene is the same sea from Redcliffe to the ocean side, which has no real ocean swell.

## Without WebGPU
Runs at 115 fps here. Waves are worked out on the processor in 64-point patches instead of 256: the finest ripples are lost and patterns repeat sooner.
