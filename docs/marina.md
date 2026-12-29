# Scarborough harbour, reflections, grounding and the Windows program (29 December 2026)
## Added
- The harbour as mapped, with 350 moored boats of six kinds, 11 ashore, 205 cars, 40 buildings. Pontoons and boats ride the tide; mooring lines run to cleats. Lamps light the ground and pontoons at night.
- The ketch and the harbour are drawn a second time for the water to mirror, replacing the ovals that stood in for her. Switch: none yet.
- Edges smoothed once more after drawing (`?rough` turns it off).
- Left by the tide she falls over: 35 degrees with 0.45 m of water left, 38 dry on level ground, more on a slope. She stands up when the water returns.
- Pontoons, piles and moored boats are solid. She is set down only where she lies clear.
## Measured, 1080p, RTX 2070 SUPER
| Where | GPU |
|---|---|
| Outside the harbour, looking in, packed Windows program | 13.6 ms, 73 fps |
| Tied up on the inner side, looking down on her | 19.3 ms, **over the 16.7 ms budget** |
| Of which the mirror | about 2 ms |
| Of which the extra edge smoothing | about 0.3 ms |
## Not right yet
- Moored boats, cars and buildings cast no shadows, and neither do harbour lamps.
- The mirror knows one flat level: in steep waves near her it is only roughly right. The shore itself, trees and marks are not mirrored.
- The main marina has 39 berths fewer than published.
- Harbour depths are remembered by the user or estimated, not surveyed. At the lowest tide the marked channel has about 1.8 m, and a boat drawing 1.6 m grounds anywhere near the rock wall. `tests/harbour.test.ts` checks both.
