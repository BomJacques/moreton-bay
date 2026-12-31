# Moreton Bay crossing: plan

Status: **approved 28 December 2026.** Milestones (a), (b), (c), (c2), (d) and (d2) done, night (`docs/night.md`) and (e) (`docs/milestone-e.md`) done; results in `docs/`. The real ketch was brought forward at the user's request ("start the boat model before you start redcliffe"). Her sails drive her since 28 December 2026 (see `BOAT.md`); before that they were for looks only. The first part of (f), foam and spray, is done (`docs/milestone-f.md`); the shore break in a blow and an approaching cyclone are not. (e2) and (g2) were done on 30 December 2026 (`docs/redcliffe.md`). Sources are in `DATA.md`, the boat in `BOAT.md`.

## What the data says
- **The bay is chop, not swell.** Beside the route off Redcliffe the median wave is 0.33 m at 2.9 s. Swell inside is nearly always under 0.2 m.
- **The seabed is available.** A free 30 m national grid covers the whole crossing with the real banks and channels visible.
- **Tides are solid, currents are not.** Published tides cover both ends. Nobody publishes a current map, so we compute one and check it against the 0.8-1.0 m/s measured at Middle Banks.
- **Water clarity really does change:** about 1.5 m visibility in the west, about 5.5 m in the east. Caustics should be nearly absent near Redcliffe and strong near Tangalooma. That is correct, not a bug.

## Architecture
1. **Offline tools** turn source data into small tiles: seabed and land, tide and current maps, SWAN wave maps, water type map. Raw data stays out of the repository.
2. **Physics core**, fixed time step, no graphics, runs in tests. The boat's physics needs wave heights without waiting for the graphics card, so it uses the same wave components evaluated on the processor.
3. **Water near the boat:** a moving patch of true shallow-water simulation, roughly 100-200 m across, for wake, reflection and run-up.
4. **Water further out:** several layers of FFT waves shaped by the wave maps, fading into statistics towards the horizon.
5. **Rendering:** Three.js WebGPU, version pinned. Atmosphere tables, water optics, foam, particles.
6. **Reference renderer:** a slow path tracer for still images, used only to judge the fast one.
7. **`VesselDefinition`:** the ocean knows nothing about a particular boat.

### Simulated, approximated, visual
| Simulated | Approximated | Visual only |
|---|---|---|
| Hull motion, buoyancy, near-boat water, tide level, sun position | FFT waves, wave and current maps, water optics, light bounce, spray | Mist detail, fine bubbles, distant foam texture |

## The boat
Now in `BOAT.md`. She is a heavy displacement boat, so planing lift is not needed. If she is to sail, `VesselDefinition` gains sails, masts and rigging. The model is in place of the stand-in since 28 December 2026.

The anchorage photo appears to show the Tangalooma Wrecks. I suggest simple wreck shapes there, because the shoreline is hard to recognise without them.

## Risks
1. **Graphics card.** This PC has an RTX 2070 SUPER with 8 GB, and its screen is 1920 x 1080. All of this at 60 fps in 1440p is unlikely on High. Each effect gets a time budget and a switch.
2. **Two-way coupling** between boat, wake and FFT waves can go unstable or count waves twice. It is built and tested alone first.
3. **30 m seabed cells** are too coarse for beaches and caustics up close. Fine ripples there will be invented and labelled as such.
4. **Water colour** rests on estimated optical values. Your photos are the check, though old prints have faded colours.
5. **Browser fallback.** WebGL2 would probably lose the near-boat simulation, spray and caustics. To be tested, not assumed.
6. **Photorealism in a browser has a ceiling.** Calm water, sky and light should get close. Breaking waves and spray close up are the hardest and will look the least real.

## Milestones
(a) data, terrain and seabed · (b) sky, waves, surface **stop** · (c) underwater light, water types, caustics, with seagrass and reef as sea floor types **stop** · (c2) trees on the island, seagrass and reef as real shapes · (d) wave maps, tides, currents, shore breaking, wind patches, water round rocks · (d2) clouds and weather · (e) placeholder hull and wake **stop** · (e2) Redcliffe's shape and the Scarborough reef, checked against charts · (f) spray and foam · (g) optimisation, validation report, vessel guide · (g2) the real Redcliffe · tree finessing · then (h) the real ketch · (i) container ships, sailing and pleasure boats.

Each one: run in the browser, capture the six views, critique, fix, commit.

### Trees, seagrass and reef (asked for by the user, 28 December 2026)
- **Sea floor types come first, in (c).** Dark seagrass and pale sand send back very different light, so the water colour and caustics need them.
- **Trees at true scale, in (c2).** Height from a canopy height map, kind of tree from the state's vegetation mapping. Near trees are full shapes, far ones simplified. Redcliffe's trees are included only where the same maps show them.
- **Seagrass and rock or reef, in (c2).** Placed only where a map shows them. Blades and corals are generated, so their shapes are invented and their places are not.
- Checked by: tree heights against the map, area of seagrass against the published total, and the user's eye.
- Sources and licences are in `DATA.md`. Sea floor maps are in and used since (c); tree maps are not downloaded yet.

### Silt and tides (asked for by the user, 28 December 2026)
- **(d) Tides must be accurate.** Built from the official Brisbane Bar predictions, with time and height corrections for other places from published tables. Checked against recorded 2025 levels, error in cm and minutes reported. Weather surge is not predicted.
- **(d) Waves and currents stir silt** in muddy shallows: more where the bed is mud, the water shallow and the waves big.
- **(e) The boat stirs silt:** propeller wash, hull passing close over mud, and above all running aground, when keel and propeller dig in. Silt is a drifting, settling amount added to the water's own silt, so colour, clearness and light patterns follow by themselves. Sand settles in seconds to minutes, mud hangs for much longer.
- (e) Running aground: the keel meets the real sea floor, with mud soft and sand and rock hard, and the boat can float off on a rising tide.

### Froth and whitecaps, in (f) (asked for by the user, 28 December 2026)
- **Wavy but not windy:** now and then a wave or two spills a little bubbly froth, which breaks up and is gone in seconds.
- **Windy:** whitecaps right across the bay, with streaks as the wind rises.
- Froth starts only where a wave really steepens past breaking, so its amount follows wind, current and depth by itself. Checked against the published share of sea covered by whitecaps at each wind speed (Monahan and O'Muircheartaigh 1980).

### Shore break in a blow, in (f): what the user's cyclone photos show
Four photos from the beach at Redcliffe with a cyclone approaching (kept private). To match, read by eye:
- **Water:** opaque grey-brown from stirred silt, right out to the horizon. No blue or green. Thin wave crests with light behind them glow olive to amber.
- **Waves:** short, steep and uneven. They stand up only in the last tens of metres and break a piece at a time along the crest, not as one long line. The lip throws up a ragged fan of drops.
- **Foam:** thick and creamy at the edge, tinted by the silt. Behind it an open lace of thin threads round dark holes, stretched and torn by the next wave. Farther out, loose streaks and small scattered whitecaps.
- **Rock walls:** waves burst against them, throw spray and run back; the rocks shine dark where wet.
- **Light:** hard white sparkle between the clouds although the water is brown.
Needs from the simulation: silt stirred up by waves on the shallow bed (already there, to be checked against this colour), foam that is carried and stretched by the moving water, and a "cyclone approaching" choice in the weather menu.

### Redcliffe's shape and the Scarborough reef, milestone (e2), straight after (e) (asked for by the user, 28 December 2026)
The coast of the Redcliffe peninsula does not look right yet, and no reef shows off Scarborough Point. Check both against charts and surveys: where the shoreline runs, the depths over the reef, which parts dry at low water. Fix the data, not the picture. Where the sources disagree with what the user remembers, show both and ask. Done so far: the shoal along the harbour wall and the marked channel, from the user's own knowledge.

### Tree finessing (asked for by the user, 28 December 2026), at the very end
A later pass, not part of (c2): more shapes for each kind, better bark and leaves, undergrowth and fallen wood, real cast shadows, movement in the wind, smoother change between near and far trees, trees mirrored in calm water.

### Clouds and weather systems, milestone (d2), straight after (d) (asked for by the user, 28 December 2026)
- One weather state (`src/sim/weather.ts`) holds wind, gusts, cloud, rain and haze. Everything reads it: waves, wind patches, froth, light, later the sails. (d) builds the wind part.
- **Clouds** with real depth, lit by the same sun and sky, casting moving shadows on the water and changing its colour and sparkle.
- **Weather that moves through:** fine days with a sea breeze, trade-wind showers, a southerly change, and summer thunderstorms with their squall and rain on the water. Typical timing and strength from Bureau records where they can be had, labelled.
- Added by the user during the work: storm clouds that differ from each other, rain that splashes, and sunlight shafts seen when looking down into the water, none on overcast days.
- Storms were out of scope in the first brief; the user has now asked for weather systems.

### Shipping markers, in (d) (asked for by the user, 28 December 2026)
All beacons, buoys, channel, cardinal and isolated danger marks in our area, each at its official position with its right shape, colour, top mark and light (colour and rhythm, for later evening light). Shapes follow the IALA region A rules Australia uses: red to port, green to starboard when coming in. Buoys float and lean with waves and current; piles disturb the water like rocks do. Positions from an official list only: none invented. Not for navigation.

**(e2) and (g2) done, 30 December 2026:** see `docs/redcliffe.md`.

### The real Redcliffe, milestone (g2), after the water stages (asked for by the user, 28 December 2026)
The city as it is, not bare sand: real building outlines and heights, streets, parks, the foreshore, the jetty, sea walls, Settlement Cove and the marina at Scarborough. From open map data at true positions; building heights measured where a source has them, otherwise estimated and labelled. The brief had "detailed towns" out of scope; the user has now asked for this one. Sources to check first: OpenStreetMap (ODbL: credit, and share changes to the data), Queensland open data, council open data.
Sea walls and the jetty also matter to the water: waves reflect off walls and pass through piles.

Seen in the user's photos and worth having there: the red cliffs, Norfolk pines along the front and low white houses; beyond them the Glass House Mountains on the skyline, and the cranes of the Port of Brisbane to the south. From the cyclone photos: walls of dark broken rock with grass above, tall Norfolk pines, white and pale blue apartment blocks of about four to six floors, she-oaks leaning over the beach, and a long low jetty or breakwater at the point.

### Traffic on the bay, milestone (i), after the real ketch (asked for by the user, 28 December 2026)
Container ships keeping to the real shipping channels, other sailing boats, and pleasure boats. Every vessel uses the same `VesselDefinition`, wake and wash as the user's boat, at a level of detail that fits its distance, so a ship's wake really arrives and rocks you. Ship tracks from the published channel positions; ship names invented. Other vessels were out of scope in the brief; the user has now asked for them.

### The user's list of 29 December 2026
**Done on 29 December 2026:** Scarborough harbour with its moored boats; true reflections of the ketch, her windows and the marina; smoother edges; ribbons on the shrouds; sail cover edges that shiver in strong wind; flatter deck slots; flatter bowsprit rail; fainter weld seams; hazier moon; city glows held over their cities, Bribie added; easier pitching; falling over when left aground; mooring lines, tying up and casting off; folding menus with the switches behind Debug; the Windows program.

**(h) and (h2) were built on 29 December 2026:** see `docs/ketch-details.md`. Left over: the grey awning over the cockpit, if wanted; stepped shadow edges inside the wheelhouse; speed (g).

**(h) Ketch details:** design of the wheelhouse and what is seen through its windows; davits and tinny; bevelled edges on cabin, hatches and fittings; anchor guides on the bowsprit, from the photos of her on the slip; water running off and drying on her side after waves hit it.

**(h2) Handling and seamanship:** a working anchor (chain, scope, holding by kind of bottom, dragging, swinging to tide and wind; an anchor light at night); fenders; crab pot floats that foul the propeller if run over; how fast she feels, checked against the speedo, the eye's height and the width of view.

**(i) was built on 29 December 2026:** see `docs/traffic.md`. Left over: a live feed of ships.

**(i) Traffic:** boats leaving and entering Scarborough harbour, sailing and fishing on the bay; container ships in the channel; aircraft lights coming in to Brisbane Airport from the north at night.

**(j) was built on 29 December 2026:** see `docs/weather-systems.md`. Left over: the shore break in a blow.

**(j) Weather systems:** fronts, sea breeze and storm lines that build, cross and leave over hours; a warning before they arrive; sea and visibility that lag behind the wind; the approaching cyclone and the shore break in a blow, left over from (f).

**(k) was built on 29 December 2026:** see `docs/life.md`. Left over: birds resting on the marks and in the harbour, bird calls.

**(k) Birds and fish:** cormorants that fly high, sit low and dive; swallows skimming the water; pelicans; terns over baitfish; fish that jump at random at night, with rings and a glint of moonlight.

**Speed, from (g), done on 29 December 2026:** aboard, 13.5 to 16.7 ms a picture where it was 23 to 25. See `docs/speed.md`.

**(l) was built on 29 December 2026:** see `docs/fishing.md`. Left over: the marine park's no-fishing zones (their boundaries could not be read), crab pots of your own, weed and rock snags.

**(l) Fishing:** rod and line from the ketch, bait and depth, fish by place, tide and hour, landing one. Which fish live where comes from published sources; size and bag limits are shown.

**(m) GPS:** bring in and save tracks and waypoints as GPX; follow a real trip in the bay with distance, bearing and time to go. A track may show where someone lives, so files stay on this computer.

Order proposed: (h), (h2), (j), (i), (k), (l), (m), with (e2) and (g) fitted in where the user wants them.

### The user's list of 30 December 2026
After the interior and the Redcliffe foreshore. Nothing here is built until its line says **done**.

**Faults, water and boat first**
- Rudder must stay where it is put, not return to the middle when let go. **done**: V centres it.
- Hard astern: water boils forward from the bow end of the boat to show reverse. **done**
- On a still day under motor the stern sits too low: the water should pass just underneath it, not touch the stern's waterline. **done**
- In big seas the bow wave and stern wash do not show, and surfing makes no visible wash. On a flat day at motor speeds it is right: keep that. **done**
- At full revs she makes tiny bouncing movements. **done**
- She gets too close to the beach before grounding; the beach's drop-off may be too steep. **done**: the shore now shoals gently (estimated profile).
- Water on deck must run aft or forward with her motion and out of the deck holes. **done**
- Water clips through the tinny and makes it transparent. **done**
- Water marks on the stern read as rectangles. Some stepping on the after hull seam. **done**
- Lines and tiling in the wash in rough sea. Near the greatest wind the waves go lumpy and odd. Foam blown off waves moves too evenly and too slowly. **done**
- Tide: check how strongly the currents carry her. **done**: she drifts with the modelled current; tide and current follow the real clock.

**Faults, light and sky**
- Light on the water at 18:36 is over-exposed. **done**
- Night clouds far too bright; flashing reflections with no wind; light pollution down. **done**
- Marker lights too bright by day: normally unseen, only the marks themselves, close up or through binoculars. **done**
- Birds far off are too dark and blocky and take no haze; they vanish above 20 knots. **done**
- Sail edges too sharp; sailcloth looks papery. **done**

**Boat**
- Wheelhouse walls: check against the photos whether they stand flush with the raised cabin that has the port holes. **done**: they stood flush; changed.
- Port side, about the middle of the cockpit, at the waterline: exhaust outlet and sewage outlet side by side. The exhaust spits water under motor, with a little white smoke. **done**
- Gunwale rails tremble a little at high revs. **done**
- Plough anchor. It drops with weight, and chain is let out by hand. **done**: R lets chain out, Shift + R takes it in.
- Depth sounder; GPS and autopilot (with (m)). **done**: P is the autopilot. GPX import and export come later.
- Rod stowed until called for. **done**
- Tinny: 6 hp Evinrude, dark blue, almost black. Get in, explore, fish from it. **done**: J and U. Views can be changed from her at any time: far from the ketch she lies to her own small anchor.
- Mast breakage, sails tearing in severe wind, sinking. **done**: strengths estimated. Water is not shown rising inside the cabin.

**The bay**
- Dolphins now and then, alone or in a pod. **done**
- Tangalooma Wrecks modelled on the real vessels. **done**: names, order and kinds are published; most sizes and all upperworks are estimated.

### Water comes first (user, 28 December 2026)
"Trees aren't that important, let's just get the nuts and bolts of the water perfect." Effort goes into waves, tide, current, wind patches, froth, wash and disturbance. No more tree work until the water is approved.

### Rocks, reef and wrecks that break the surface (asked for by the user, 28 December 2026)
Where something solid comes through or close under the surface, the water must show it: waves steepen, slop and reflect against it, froth gathers round it, ripples run off it, and the current leaves a wake and eddies on the down-current side.
- **(d)** the close-in water simulation is built and first used here and along the shore, driven by the real waves, tide and current. Bare rocks at low tide show it, and it changes as the tide covers them.
- **(e)** the boat uses the same simulation. **(f)** adds its froth and spray.

### Wind patches, stern wash and turning (asked for by the user, 28 December 2026)
- **(d) Wind patches.** Gusts move over the water with the wind. Where they press, short ripples grow within seconds and the water darkens and loses its mirror; lulls and lee shores go smooth. It changes the short waves themselves, so colour, glitter and roughness follow. Same average slope as now, so the Cox and Munk check still holds.
- **Calm days are like glass** (user, 28 December 2026): a mirror, with an occasional patch of fine ripples where a puff touches it. Below about 2 m/s wind cannot start ripples, so only the puffs do.
- **(e) Stern wash is a main feature, not a decoration.** The propeller throws a turning jet back; it rises, spreads and boils up as smooth domes with sharp rings of ripples round them. The jet is a real current: it carries foam and silt, bends waves that meet it, and fades over minutes. Depends on engine power, propeller depth and water depth: strongest in shallows and when starting from rest.
- **(e) Turning and going sideways.** The stern is pushed round by propeller and rudder, the hull skids, water heaps up on the leading side and is drawn in and boils up on the other, with eddies shed from keel and rudder. The same must hold when wind or current pushes her side-on.
- Judged against the user's own video of the wake, and shown to the user at the stop after (e).

## Decisions by the user
- About 50 ft to the end of the bowsprit.
- 1080p at 60 fps is the target. 1440p at 30 on Ultra was the recommendation.
- Present day, with the Tangalooma Wrecks.
- Downloads approved.
- Sails up, asked for on 28 December 2026.
