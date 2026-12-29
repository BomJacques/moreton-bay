# Milestone (l): fishing, and loading bars (29 December 2026)

![A snapper beside the boat](fishing-1.jpg) ![Playing a fish](fishing-2.jpg)

## Fishing
- **How:** aboard, open the Fishing panel and choose "Go to the rod". Space casts, strikes and (held) reels. Enter keeps a fish, Backspace lets it go.
- **Bite:** a nibble makes the rod tremble: wait. When it bends down, strike. Too soon or too late costs the bait. A metal lure must be kept moving: wind it in, or tow it slowly.
- **Fight:** the line stretches and the reel gives line at 30 newtons. Holding the handle against a run can pull past 68, about 7 kg, where the line breaks. A slack line for 3.5 seconds loses the fish.
- **What bites** depends on the real sea floor under the bait, the depth, the state of the tide, the month, the light, the bait and how deep it hangs. Eight kinds: dusky flathead, yellowfin bream, sand whiting, winter whiting, tailor, snapper, grass emperor, school mackerel.
- **The law:** a fish outside Queensland's size limits, over the bag limit or in the closed season cannot be kept. The marine park's no-fishing zones are **not** shown.
- **Simulated:** where the bait goes, the pull on the line, the fish's runs. **Estimated:** how fish behave and how strong they are. **Invented:** every single fish.

## Loading bars
- **Starting up:** the bar counts real work where it can be counted, and otherwise moves by how long that part took last time on that computer.
- The boat, harbour, trees and reef are now made ready during start-up. Going aboard for the first time used to freeze the picture for 11 seconds, and some views for 2 to 3; now about 0.05 and 0.3 to 0.6 seconds.
- A strip along the top shows while a new view, weather or time is worked out. The anchor, cutting a line free, live weather and updates have bars too.

## Measured (packaged 0.3.0, RTX 2070 SUPER, 1920 x 1009 to 1920 x 1080)
| | Frames a second | Graphics card |
|---|---|---|
| Scarborough, nobody aboard | 63 | 16.0 ms |
| Scarborough, aboard, seen from astern | 44 | 23.2 ms |
| Mid-bay at the rod, line out | 40 | 25.0 ms |

**Aboard misses the 60 a second (16.7 ms) asked for.** Fishing is not the cause: the version before it takes 24.4 ms mid-bay, aboard. Earlier figures of about 60 were taken with nobody aboard. Of the cost aboard, mirroring takes 1.6 ms, light patterns 0.6 and clouds 0.6; hiding the boat itself saves nothing. The rest is still to be found, in milestone (g).

## WebGL2 fallback
Since at least 0.2.0 it drew the sea, land and boat black: three materials read 17 to 19 textures where 16 are allowed. It now leaves out the moving light patterns and draws everything again, 66 frames a second at view 9 with nobody aboard. Starting takes about 40 seconds there, each time, against 12 to 13.
