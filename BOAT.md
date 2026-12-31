# The ketch

Built from seventeen of the user's own photos and a one-minute video taken aboard under sail. The photos are private: they are not in this repository and nobody in them is described here.
Labels: **photo** (seen), **scaled** (measured off a photo, rough), **remembered**, **guess**.

## Size
| | Value | Label |
|---|---|---|
| Length to end of bowsprit | 50 ft, 15.2 m | remembered |
| Hull length | about 42 ft, 12.9 m | scaled from the above |
| Weight | 42 or 48 t, with a heavy keel | remembered, from the user: a figure welded on the engine room wall, seen at least 15 years ago. It may be a registered tonnage, which measures space inside a ship and not weight (a possibility, not known). **Does not fit the photo:** she hangs in Scarborough Marina's lift, marked "35 BFM II". [Rated 35,000 kg](https://freecranespecs.com/Marine-Travelift-35-BFMII(1).pdf); [listings](https://www.noonsite.com/business/scarborough-marina/) say 35 tonnes. Not settled |
| Beam | 3.75 m in the model, was 4.1 m | the user felt she was too beamy; the amount is a guess, not measured. [One lift of this model](https://surplusrecord.com/fr/listing/35-ton-70000-lb-marine-travelift-35bfmii-with-ford-300-cu-in-6-cylinder-gas-engine-18-6-wheelbase-17-inside-clear-width-20-inside-clear-height-22-oa-height-1044067/) is 17 ft (5.2 m) clear inside; widths vary by order |
| Draft | 1.6 m | remembered, from the user |
| Mainmast | 37% back from the bow, about one hull length above deck | scaled |
| Mizzen | 82% back, about 0.56 hull lengths above deck | scaled |
| Wheel | roughly 0.8 m across | scaled from a foot beside it, so very rough |

## Designer and speed
- **Boden design**: the user, 28 December 2026, looking at a Boden after first thinking of "Bollard". Cecil Boden was a Sydney naval architect whose [plans](https://designofboathull.blogspot.com/2020/01/boden-boat-plans-australia.html) were mostly steel yachts of about 9.5 to 17 m. Which of his designs she is, is not known.
- One [Boden 42](https://www.boatsonline.com.au/boats-for-sale/used/sailing-boats/boden-42-seamist/341091) is listed at 13 ft 8 in (4.17 m) beam and 6 ft (1.83 m) draft with a three-quarter keel. The model first used 4.1 m beam; the user found it too wide, so it is now 3.75 m (a guess) and the user's own 1.6 m draft.
- **About 10 knots** with engine and full sail: remembered, "I think". Whether over the ground or through the water is not known. A hull with her waterline normally tops out near 8 knots in flat water, so wind, a following sea or tide would have helped.

## The model (`src/sim/ketch.ts` for her shape, `src/render/ketch.ts` for what is seen)
| | Value | Label |
|---|---|---|
| Waterline | 10.7 m | scaled |
| Side above water | bow 1.65 m, lowest 1.05 m, stern 1.2 m | scaled |
| Weight | 48 t for her motion | remembered. The drawn hull holds only about 20 t of water, so 48 t would need a fuller hull or deeper draft than the 1.6 m remembered; the model floats her at the drawn waterline all the same |
| Sides | flat steel plates, nearly straight down to a sharp corner about 0.3 m under the water, then a nearly flat shelf, then a straight V to the keel; a V at the bow | shape drawn by the user on the front view; the lift photos |
| Keel's thickness | 0.4 m where it meets the hull, 0.26 m at the bottom | shape drawn by the user, who said the drawing gives shape and not size, so her draft stays 1.6 m |
| Anchor | hangs on the port side of the bowsprit | drawn by the user |
| Weld seams | upright, 1.8 m apart, thin raised beads that catch light along her side and nearly vanish face-on | user; the spacing is a guess |
| Front of the keel | carries straight on from the stem at the waterline and eases back with no bulge, full depth only near amidships | drawn by the user on the side view; the lift photo agrees |
| Bowsprit | 1.4 m past the bow | carries on the rising line of the deck edge, as in three photos; ends at the user's red line on the model; the photo scales to 2.3 m. She is 14.3 m (47 ft) from stern to its end, or about 50 ft with the dinghy on its davits |
| Masts | dull grey alloy tube, chalky and pitted in patches, stained darker near the foot | user and photos |
| Wheelhouse | three windows across the front, two down each side, ending just after the second at about 1.5 m | user; length by eye |
| Aft cabin from above | tapers with the hull, side decks an even width | user |
| Wheelhouse light | one 0.6 m fluorescent tube in a white fitting under the roof, across her; L switches it | asked for by the user; its size and place are guesses. Light goes only where a straight line through the windows or the open back allows. About 130 lux a metre below (estimated); at night its brightness is held to what the picture can show |
| Cabin lights | seven warm port holes, three to port and four to starboard; K switches them | asked for by the user; which ones are lit, and the room seen behind them, are made up |
| Open cockpit | 1.4 m from wheelhouse to aft cabin | shortened by a third from the stern end at the user's request |
| Deck drains | eight slots a side, 0.5 m by 5 cm, and two small ovals near the stern, cut right through the bulwark, floors level with the deck and sloping with it. None near the bow | drawn by the user, and the older side-on photo |
| Stern | face about 1.5 m wide at the top with nearly upright sides, a knuckle at each lower corner (0.57 m above water) that runs forward down to the waterline, and a V below it to a point 0.25 m above water | drawn by the user in red lines over the model, and scaled from them |
| Bow | the sides run dead straight for the last 2.8 m and meet in a knife edge, about 21 degrees each side of the middle line (it was 34) | user; angle by eye from the two bow-on lift photos |
| Cabin front | narrow and slightly pointed, sides flaring back, face leaning back about 38 degrees from a foot 0.37 m further forward | user (red marks on the model) and the older side-on photos |
| Portholes | eleven a side in one straight row, the cockpit sides included, dropping 1.6 cm a metre towards the stern, with thin surrounds (1.5 cm) | user, and the older side-on photo, which shows a slight dip in the middle. The later lift photo seems to show plain wall beside the cockpit |
| Stern deck hatch, just ahead of the davits | 0.56 x 0.6 m | user; size is a guess |
| Mainmast top, mizzen top | 15.2 m and 8.9 m above water | scaled |
| Porthole wall | its top edge about 0.48 m above the gunwale rail amidships and 0.24 m near its front | measured off the clearest side-on photo, after the user felt it was a little high; it was 0.53 m. Towards the stern it keeps the sweep the user drew, about 0.1 m lower there than in that photo |
| Sail covers | full and lumpy with the folded sail inside, fattest near the mast (user; how fat is by eye). Faded blue canvas wrapped right round boom, sail and mast, 1.35 m up the mainmast above the boom, hanging 0.25 m below it at the mast; the last tenth of the boom is bare. The genoa's sleeve is lashed with white rope | user, and four photos; folds and stains invented |
| Fittings | every wire ends in a socket on a plate, mast band or rigging screw; booms turn on a collar round the mast; blocks on the sheets | asked for by the user; the photos are too coarse to show hers, so the usual patterns were used |
| Main boom, mizzen boom | 5.1 m and 2.3 m, oval, 17 cm and 13 cm deep; the mainsheet runs from the end of the main boom to the cabin top | lengths scaled; depth and rope drawn by the user; width a guess |
| Cabin, wheelhouse | 9 m long, roof 2.44 m above water | scaled |
| Headroom at the wheel | 1.74 m | the user: a 6 ft person had to bend their head forward. The floor was raised to suit; the exact height is a guess |
| Fittings, where wires land, stern gear | by eye | guess |
| Keel's back end, rudder, propeller | keel ends 1.3 m ahead of the back of the waterline, the propeller just behind it and the rudder close behind that | drawn by the user; the lift photos do not show them. The user remembers the rudder as too small and too far forward, and her as very hard to steer. Its size, 0.7 square metres, is a guess to suit that |
| Wire under the bowsprit | stainless, from the stem at the waterline to the end of the sprit | drawn by the user, and a lift photo |
| Bow rails | start at the foremost posts and rise to the end of the sprit | drawn by the user |
| Davits | two plain stainless arms at the stern joined by level poles; two solar panels tilted on the upper pole; a rope tackle from each arm | user ("rudimentary") and photos; pipe sizes and heights by eye |
| Tinny | 2.5 m pressed alloy, white with a blue stripe and navy bottom, three seats, oars, bow to starboard | photos show a small dinghy there; length, colours and fittings by eye |
| Bowsprit gear | two white guide frames the chain runs through, a white roller, a fat roller at the tip, the anchor to port | the slip photos; sizes by eye |
| Wheelhouse inside | dark gauge panel beside the wheel, dark doorway with boards to starboard, varnished boards round the windows, sounder and radio hung from the ceiling, white post, blue cushion to port | photos; dials, bell and shelf by eye |
| Wheel | 0.74 m across, standing clear of its pedestal | the photo gives roughly 0.8 m; trimmed when the user saw it cut into the steel |
| Fenders | four a side, hung out only when tied up | asked for by the user; the pattern is a guess |
| Anchor and chain | 35 kg plough on 13 mm chain, 80 m of it | the plough is in the photos; sizes are guesses usual for her weight |
| Cabin top behind the wheelhouse | falls 0.14 m to the stern in a slight curve | drawn by the user |

## Hull (photo)
- White topsides, dark red bottom, raked straight stem, strong sheer, bulwark with freeing slots along the side.
- Deep forefoot that curves into the keel and carries on aft: this looks like a long keel, not a fin.
- Bow seen from above in the video: narrow and full-length straight at the waterline, throwing a white wave about a third of the way up to deck. Reference for milestones (e) and (f).
- Rust at the anchor gear and welded-looking bulwark frames suggest steel (guess).
- **Unknown:** the exact shape of the stern underwater, the rudder's size, whether a bar under the propeller joined keel and rudder, the engine.

## Deck (photo)
- Bow platform on a white tube, long pulpit rails, plough anchor on a roller, chain, windlass, oval fairlead in the bulwark.
- Headsail rolled on the forestay in a blue cover. Blue covers on both booms. Mast steps on both masts. Two sets of spreaders on the main.
- Up forward: windlass with rusty chain running over it, white mooring posts along both bulwarks, two large round openings in the bow bulwark for lines, square white hoods over the cabin side windows, two silver cowl vents with red throats.
- Two small winches with a handle on the mainmast, which stands on the cabin top just ahead of the wheelhouse.
- Steel or galvanised rail posts with black caps, two wires.
- Long low cabin, small square windows. Pale blue non-slip deck with white margins.
- Raised wheelhouse just behind the mainmast, big windows with rounded corners.
- Aft: dinghy on the stern, solar panels on a rail, metal cowl vent on a white box, opening hatch, gas bottles.

## Steering and wheelhouse (photo)
- **The wheel stood under the wheelhouse roof** (user), favouring the left side, not out in the open cockpit as first modelled. How far in, and the floor level that gives standing height there, are guesses.
- Wheel: red, six spokes, inner ring at about half radius, on a white pedestal with a bronze compass housing above it. Slatted timber seat. A door leads inside beside it.
- Wheelhouse: varnished timber window posts, white ceiling, white shelf all round under the windows, dark gauge panel, instruments hung from the ceiling, white post at the front.

- The back of the wheelhouse is wide open to the cockpit, under a white roof edge. The roof top is pale blue and carries winches and fittings.
- Behind it, pale blue cabin top with white margins. A rail or track runs across it, with a multi-part rope tackle on the starboard side, probably the mainsheet (guess).
- A second, higher frame stands over the aft end, on posts: an awning or gantry (guess). Later photos show a grey awning on posts over the cockpit. Neither is modelled, as earlier photos do not have it.

## Changed on 31 December 2026
- **The wheelhouse walls stand flush with the raised cabin that has the port holes**: the user remembered it so, and the photos taken from the bow agree.
- Exhaust and waste outlets side by side on the port side, at the waterline by the middle of the cockpit. The exhaust spits water under motor, with thin white smoke (user).
- The rails tremble near full revs (user). The anchor is a plough (user). The rod stays stowed until it is called for.
- Water on deck runs with her motion and leaves by the deck holes.
- The tinny's outboard is a 6 hp Evinrude, dark blue, almost black (user). Her size and shape are estimated.
- **The engine sits down in the keel** (user): one steps down about a foot to a place to stand, and the engine is let into the keel some more from there; it was super tight (all **remembered**). How much more, 0.19 m, is **estimated**: the hull's shape allows no more at the engine's after end. The tanks and batteries that crowd it are **invented**.
- **The after hatch has a slatted timber top** like the cockpit seats (user).
- **Walking on deck:** where one can stand is worked out from the model by `tools/bake_deck.ts` (20 square metres), so masts, vents and posts are in the way as they should be. One stoops under the booms.

## Sails (photo)
- She did sail: the mainsail is seen fully set.
- Under sail in the video she carries main, a sail hanked with clips to an inner stay, and the big rolled headsail with a blue edge strip ahead of it.
- Mainsail: tall and three-sided, off-white, stitched in panels that run across it, patched along the front edge. Its back edge bends in short straight runs rather than one smooth curve.
- Mainmast: folding or looped steps the whole way up, two sets of spreaders, a small dark disc on the port rigging (radar reflector or similar, guess).
- Mizzen has the same looped steps.
- A long pale spar crosses the view at an angle. **What it is, is unknown.**

### Sails as modelled (`src/render/sails.ts`)
- Main, mizzen, staysail clipped to its stay, and the genoa with its blue edge, whose back corner reaches just past the mast. Masts and booms are scaled; the headsails' back corners are guesses.
- They swing and fill with the wind the boat feels, and shake when she points too close to it. The inner stay now lands on the foredeck just ahead of the cabin, as in the photo.
- Sewn from strips 0.92 m wide with stitched seams, reef rows and battens; the genoa is mitred, two sets of strips meeting on a seam from its back corner (usual practice; her own sails' layout is not known).
- All standing rigging and the topping lifts are stainless steel (user).
- Water is kept out of her along her real plating at any lean, so none shows through the deck.
- Wires bow and shiver as the wind rises. The size of the shiver is drawn larger than life (visual).
- In the water's reflection and shadow each sail is one flat triangle.

### Sailing (`src/sim/vessel.ts`)
- The wind drives her. Each sail has an area, a height and a place; its pull across and along the wind comes from rounded wind-tunnel curves for cloth sails, from memory (estimated). Areas from the modelled corners: main 29.0, mizzen 5.9, staysail 9.9 m2, and the genoa a little over 36.5.
- An invisible crew trims each sail to its best angle, eases it when she leans past 20 degrees, and shortens sail above about 20 knots of felt wind (invented: the real crew's habits are not known).
- She leans, slides a little to leeward, cannot sail straight into the wind, and needs way on before the keel grips.
- Righting follows a curve for a heavy-keeled boat (estimated): she comes back from 90 and 115 degrees, and stays upside down past about 130. The Sailing panel then offers to put her upright.
- Capsizing, calculated side-on in two-minute runs, six different seas each: never with 2 m waves and 40 knots (most 29 degrees); at 60 knots one run went past 90 and came back; at 80 knots with the crew reefing one of six turned over.
- All sail up, wind side-on, flat water. In 20 knots she pulls up to 19 degrees off course, the gunwale never nearer the water than 0.57 m. In 30 knots the gunwale comes within 0.14 m, then the small rudder can no longer hold her and she swings up into the wind. Nothing forces this: it follows from sails, keel and rudder.
- Sails only, running before 14 knots, she yaws about and often needs full helm. A right-angle turn at 70% engine takes about 40 seconds.
- Pulling away: the engine labours at a standstill and builds up over 5 seconds. Full throttle gives 3.6 knots after 10 seconds, 7.2 after 20 and 7.7 after 30 (it was 5.3 after 10). How her own engine pulled is not known.
- Waves ahead slow her: engine 7.7 knots in flat water, 7.1 into 1 m, 6.5 into 2 m. Waves behind carry her in bursts, up to 9.3 knots.
- Calculated in flat water: sails alone in 14 knots of wind 4.9 close to the wind, 5.8 across it, 3.4 before it. In 23 knots: engine 7.7, sails 6.4, both 8.2. The 10 knots remembered is only approached while surfing.
- By hand, in the Sailing panel: each sail's rope and how much of it is up, or Q and E for all ropes at once. The crew steps back from whichever job is taken over. A rope only limits how far a sail swings out; with too much of it the sail streams and shakes, with too little the flow lets go and it stalls. Across 14 knots of wind: crew 5.8 knots, all hauled in 3.8, all let right out 4.5.
- With no way on and the engine out of gear the wheel does nothing. She is launched moving with the tide, so a tide alone puts no flow past the rudder. Wind and waves can still swing her slowly.
- Left out: the sails do not slow the wind behind her, and the wind on them is steady, without the gusts seen on the water.

## Below deck (31 December 2026)
![](docs/below-saloon.jpg)

The layout is the user's own, made with GPT: saloon with dinette and sofa, freezer, galley, engine room, passage, wet room, after cabin, forward head and V berths. It was fitted to this hull (`src/render/rooms.ts`), so its sizes are **estimated** like the rest of her. Sectional drawings to scale: `docs/drawings/ketch-sections.pdf`, made from the model by `tools/drawings.ts`. Single parts, 17 sheets with sizes: `docs/drawings/ketch-details.pdf`.
- **Galley sink:** on the after wall, facing the bow (**remembered**, 31 December 2026). Its sizes, tap and the locker under it are **estimated**.
- **Where it clashes:** the galley and wet room need head height where the cockpit's port seat and sole are. The program shows one or the other, by where the eye is. Drawings I and J show both, the cockpit in red.
- **Calculated beforehand:** how daylight from each port hole and the light of each lamp spreads (`tools/bake_cabin.ts`, about 3.5 minutes; run it again after changing the rooms). **Live:** sun through the real openings only (port holes, the way down, the after hatch), day and night, and the sun thrown up off the ripples on to the ceiling, in the pattern the waves make. That pattern is not drawn with the WebGL2 fallback.
- **For the look only:** a little extra daylight when the rooms are seen from outside. Lamp strengths are estimated.
- **Port hole windows:** each opens inward and is held shut by two screw clamps with black knobs shaped like three-pointed stars (**remembered**, 31 December 2026). They hang from the top edge, with the clamps at the foot (**confirmed by the user**). All their sizes (knobs 40 mm across) are **estimated**. The aftmost one on each side lies behind a wall and has fixed glass.
- Port holes are real holes with glass in them. Doors, lids and hatches open.
- **Kept out:** the sea, spray and sea floor are not drawn inside the hull. Checked with the water, then the sea floor, switched on and off in the same frozen picture, in nine views down below, heeled to 35 degrees and pitched to 14: at most 0.05% of the dots differ. Below deck the sea floor is not drawn at its refracted height, because in shallow water that lifted it through the cabin floor. `tools/check_cabin.ts` looks for parts that clip.

## Would help most
1. Any photo of her out of the water from the side or stern.
2. Engine make or horsepower, and usual speed under motor.

## Check of scale
Nothing in the photos gives a height that can be measured. The scale comes from her length of about 50 ft to the end of the bowsprit. In the same photo the wheelhouse stands about 0.8 m above the cabin top at that scale, by a rough measure; the model has 0.87 m.
