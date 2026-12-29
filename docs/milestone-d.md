# Milestone (d): tides, currents, changing waves, wind patches, surf, stirred mud and shipping marks
28 December 2026. RTX 2070 SUPER, 1920 x 1080, WebGPU, afternoon sea breeze. Pictures: `tide-*`; `tide-off-*` has the stirred mud switched off.

## Measured against records
| Check | Result |
|---|---|
| Tide fitted to 2025 only, against the official 2026 prediction | 2.2 cm rms, worst 10 cm; high and low waters within 4.5 min rms |
| Our tide against the 2025 gauge, which has weather in it | 8.4 cm rms after a steady 7.3 cm offset, worst 44 cm. The official prediction scores 8.3, 7.4 and 43 |
| Tidal range, model against tables (Bar = 1) | Redcliffe .978 / .956, Tangalooma .912 / .90, East Channel .947 / .95 |
| Time of tide against the Bar | Redcliffe -3 min (0), Tangalooma -22 (-25), **East Channel -9 (-25): 16 min late** |
| Spring current, East Channel and Middle Banks | median .48, fastest 5% above .86 m/s; measured peak .8 to 1.0 |
| Spring current, northern banks | median .80, fastest 5% above 1.14; published .5 to 1.0, so **a little fast** |
| Peak wave period for a given height, against the buoy | within .12 s at six heights from .25 to 1.1 m |
| Tests | 36 pass |

## Speed, GPU ms
| Redcliffe | Mid-bay | Backlit | Tangalooma | Spray | Underwater | Aerial | Forest | Under trees |
|---|---|---|---|---|---|---|---|---|
| 11.21 | 8.36 | 9.24 | 9.43 | 8.44 | 7.69 | 8.79 | 9.51 | 8.59 |

60 fps allows 16.7. WebGL2 fallback: 86 fps mid-bay, but **no flowing water near the eye**: no surf, no froth, no water moving round rocks.

## Simulated, approximated, for looks
- **Simulated:** tide, tidal current, and within about 100 m of the eye, flowing water: waves slow, steepen, break, run up and drain back, and meet rocks, hulls and piles.
- **Approximated:** wave size and direction across the bay come from rays, not SWAN, so waves do not bend round the banks yet. Wave shapes are worked out for the eye and scaled elsewhere. Deep water beside wrecks is simulated as 2.4 m deep. Mud is spread over the tide's reach, not carried.
- **For looks:** the lace pattern in froth, shapes of gusts, boulders, and how bright the marks' lamps are. Their colour and flash period are as mapped; the length of each flash is a guess.

## Known faults
- A jump to the Redcliffe shore stalled for about 6 s while scenery was built.
- No whitecaps in open water yet: milestone (f).
- The wrecks are still simple blocks.
- Calm water does not mirror land, trees or marks.
- 28 mapped marks stand on ground above mean sea level in our grid. Not looked into.
