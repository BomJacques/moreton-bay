# Milestone (e): a boat in the water
28 December 2026. RTX 2070 SUPER, 1920 x 1080, WebGPU. Pictures: `e-*`; `e-off-2-wake` is `e-2-under-way` with the wake switched off.

## What there is
- **A stand-in boat** of the ketch's length, beam and draft, driven with W and S (engine), A and D (rudder), X (neutral). Menu "Boat": none, at the wheel, from astern, from above.
- **Her motion** in all six directions at 120 steps a second: she floats on the same waves that are drawn, is carried by the tide, pushed by the wind, skids in turns, leans outwards, lifts her bow under power, and meets the real sea floor.
- **Wake:** her hull presses on a sheet of water 205 m square in which long waves outrun short ones, as they do at sea.
- **Stern wash:** the propeller's stream spreads and slows by a published rule and carries foam and mud. Boils grow with the square of the water's speed, so they are faint at idle and strong from a standing start.
- **Flat water astern:** churned water loses its ripples, up to 0.6 of the sea's waves, and her own following waves.
- **Mud** stirred by the propeller, by water squeezed under the keel, and by grounding. Sand sinks in minutes, mud hangs.

## Checks
| Check | Result |
|---|---|
| Tests | 63 pass, 10 of them on the boat |
| Speed | 7.4 knots full, 4.8 half; coasts 152 m in 2 minutes |
| Turning circle | 3.7 boat lengths, skidding 12 degrees |
| Roll period | 3.2 s |
| Side-on in 10 m/s of wind | drifts at 1.9 knots |
| Full astern from rest | swings her stern to port |
| Grounding | held on sand, floats off on the rising tide |
| Spacing of her following waves at 3.83 m/s through the water | 9.2 m average over 7 waves; theory 9.4 |
| Wave height 30 m astern at 85% throttle | 0.13 m to the side, 5 mm in the flat strip |
| Engine and hull sums on the processor | about 0.4 ms a frame |

The spacing was measured before the wash was made to flatten the following waves.

## After the user's notes
| Note | Change |
|---|---|
| Waves far too aggressive | bow wave at the side about a quarter of the first version |
| Stern wash almost a jet | broken froth and domes in place of a solid white stream |
| More boil at the stern, then too big at slow speed | strength and size follow the engine |
| Boat feels stiff | leans in turns, trims under power, pitches more freely; the view at the wheel moves with her, the view astern swings after her |
| Waves flatten behind the stern | added |
| She drew 1.6 m | replaces the guess of 1.8 m |

## Speed, GPU ms (median)
| Place | No boat | From astern |
|---|---|---|
| Mid-bay, breeze | 11.5 | 15.9 |
| Redcliffe | 14.6 | 14.9 |
| Mid-bay, thunderstorm weather | not measured | 16.0 |
| At the wheel, strong south-easter | not measured | 14.4 |
| Aground in Deception Bay | not measured | 13.8 |

60 fps allows 16.7, so there is little to spare before spray and whitecaps arrive in (f). WebGL2 fallback: 77 fps, and the boat floats and drives, but with **no wake, wash or stirred mud**.

## Simulated, approximated, for looks
- **Simulated:** floating, drift, grounding, spreading of the wake, drift and swirl of the wash.
- **Estimated:** her weight, engine, propeller, rudder and underwater shape; damping; how fast mud lifts; how much the wash flattens waves; how bright the bubbles are.
- **Set by eye:** height of the wake. The hull's full weight in this simple theory made it far too tall, so 0.33 of it is used. A published rule for bow waves gives about 0.5 to 0.6 m at full speed, which is higher than the grid's own wave; the bow wave below makes up the rest.
- **Her side in a trough:** her paint is tinted by the real height of the water beside her, waves and all. It used the flat tide level before, which left a green line on plating that a trough had bared.
- **Her bow wave** is narrower than the grid's squares, so it is a shape laid on the water: it climbs her plates just aft of the stem, topples white and peels away along her side. Its height and where it peaks follow a published rule (Noblesse and others, 2008) from her speed, draft and how blunt she is, times 0.24 (0.75 and then 0.42 both looked too fierce: user); about 0.2 m at 8 knots, and never over 0.22 m. The foam pattern is laid over the wave like a cloth, so it no longer smears down the steep face. Her bow also pushes up to 1.5 times harder on the wave grid than the rest of her, set by eye, so the feathered waves of her V carry on spreading astern and bend with her when she turns. Its cross-section, lumps and whiteness are set by eye. The boat does not feel it.

## Missing
- She does not feel her own wake.
- The wash does not bend waves that meet it. It flattens them.
- Foam and mud are kept only within 128 m, so a long mud trail ends abruptly.
- No spray from the bow; that is (f).
