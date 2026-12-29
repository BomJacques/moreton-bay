# Milestone (f), first part: foam, breaking crests and spray

Done: white horses, foam left behind, spray off crests, spray off the bow, shading in the foam. Blown mist that cuts visibility is in too. Not done: the shore break in a blow, a "cyclone approaching" weather.

## What is simulated and what is only drawn
| | How |
|---|---|
| Where a crest breaks | Simulated: where the moving surface is squeezed together past a limit, on a 307 m square round the eye in 0.4 m cells, 30 times a second |
| How much breaks | The limit is set so that the share of white sea follows Monahan and O'Muircheartaigh 1980 (measured law): 0.04% at 8 knots, 0.3% at 14, 1.8% at 23, 12% at 40. These are the shares asked for; the white in the picture was not counted |
| Foam left behind | Remembered on the water. Lifetimes of about a second for the falling crest and 3 to 10 seconds for what is left are estimated |
| Beyond the square | Worked out from the wave slopes alone, not remembered |
| Lace, streaks, bubbles, shading | Drawn (visual): a pattern, drawn out along the wind from about 16 knots. Hollows get less light, heaps shade their lee side from the sun |
| No two crests alike | Invented patches some tens of metres across make crests break sooner or later and leave thick or open foam |
| Spray | Two parts. Mist takes the wind's speed almost at once and streams off in thin veils. Drops of about 1 to 5 mm fly in arcs with air drag and fall back. Sizes follow measured ship spray: 0.014 to 7.7 mm, half the volume in drops above about 1.1 mm ([Ryerson 1995, as quoted by Dehghani 2017](https://research.library.mun.ca/13454/1/2017-HTR.pdf)) |
| When it flies | Drops from about 7 m/s of wind, the measured threshold for tearing them off crests; streamers mostly in a gale, as the [Beaufort scale](https://www.rmets.org/metmatters/beaufort-scale) has it. Amounts estimated |
| Off the boat | Only from the bow, when it drives in or a crest breaks on her (user's call); amount and speed estimated. Falling lumps push the water down where they land and rings run out from there |
| Age of foam | New froth is bright and close; as it thins it dulls, turns see-through and tears open. Wash froth is gone within about twenty seconds; times estimated, set with the user |
| Blown mist | A low layer that thins with height. About 9 km of sight at 41 knots, 4 at 50, 1.6 at 64: estimated to agree with the Beaufort scale's words, not measured |

Each has a tick in the panel: "White horses and spray", "Shading in the foam". `?caps=0` leaves the foam out altogether.

## Black water
Looking down at the water in low sun, the exposure was set for the bright sky, so up to about half the picture went black. The exposure now opens as the view turns down. Views of the horizon are unchanged.

## The hull in the waves
- Lift: how hard waves throw her is worked out in 13 strips along the hull. In 2 m waves from ahead she came 1.56 m clear of her waterline amidships before, 1.03 m now.
- The water feels her rise and fall (70% of it, estimated), stern overhang included. At 31 knots it swelled by up to 0.37 m at the stern with an earlier 85% setting.
- Fixed: the smoothing of waves astern also flattened the wave she was sitting on, by up to 60%, so her rudder hung in the air. It now starts a few metres clear of her.
- Weather 3 at 31 knots of wind, from astern, sails down: 18.3 to 19.7 ms on the graphics card at full speed. **Over the 16.7 ms budget.**

## Speed, RTX 2070 SUPER, 1920x1080, 38 to 40 knots of wind
Measured before the spray was rebuilt and the blown mist added. **To be measured again:** later readings were taken with the window in the background, where the card drops to idle speed.

| View | GPU ms |
|---|---|
| From astern, all of it | 17.5 |
| The same without foam (`?caps=0`) | 16.6 |
| Foam shading alone | about 0.3 |
| Close alongside, before the foam shading | 12.9 |
| At the wheel, before the foam shading | 12.3 |
| From above, before the foam shading | 16.7 |

**The view from astern is over the 16.7 ms budget** (59 fps shown). To be won back in (g).

Not checked: the WebGL2 fallback, which has no foam or crest spray.
