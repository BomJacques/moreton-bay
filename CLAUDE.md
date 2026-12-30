# Moreton Bay: working rules
Real-time physically based water from Redcliffe to Tangalooma, with a real ketch later. Read `PLAN.md`, `DATA.md`, `BOAT.md`.

- Never invent data. Label every value measured, modelled, estimated or invented, and keep `DATA.md` true. Not for navigation.
- Milestones are in `PLAN.md`. **Stop for the user's approval after (b), (c) and (e).** Out-of-scope ideas go in `IDEAS.md`.
- After each milestone: run it, capture the six views, critique, fix, commit. Add one technique at a time, with a switch, before and after pictures and GPU ms. Revert what does not help. Never hide a fault with post effects.
- Caustics are strong over shallow clear sand and nearly absent in murky or deep water. That is correct: do not "fix" it.
- `src/sim/` has no Three.js, DOM, clock or `Math.random`. Physics is identical on every quality level.
- World: x east, z south, y up from mean sea level, metres. Everything drawn is relative to the floating origin. `positionLocal` is already bent by Earth's curve: use `trueHeight()` for heights.
- Light is relative to sunlight above the air = 1, white-balanced to daylight. Sky tables come from `src/sim/atmosphere.ts`. New materials use `curved()`, `behindWater()` and `finish()`.
- Water optics: `src/sim/water.ts` (tested) feeds a table; `waterAt()`, `finish()` and `inWater()` in `shared.ts` use it. Anything that needs the surface or sea floor at a place uses `src/render/field.ts`, never `cameraPosition`: the light maps in `caustics.ts` have their own camera.
- Land and wrecks write alpha 0.99 under water and 1 above it; the sea reads that to avoid showing dry things through waves.
- **Water comes before everything else** (user). No more tree work until the water is approved.
- Trees: `src/sim/trees.ts` places them from `public/data/trees.dat`; `src/render/trees.ts` draws them. Sea floor plants and rock: `src/render/floor.ts`. `growth()` in `terrain.ts` says where weed and rock are, for both the colour and the shapes.
- `tools/build_terrain.py` must be followed by `tools/build_channel.py` (the user's 45 ft beside the wrecks).
- `tools/build_habitat.py` then `tools/build_water.py` rebuild the maps; `tools/sheet.py` puts captures side by side.
- Ask before large downloads or restrictive licences. The user's boat photos are private: never commit or publish them.
- The Windows program (Electron, `electron/main.cjs`, `npm run app`) is what quality is judged on now, by the user's choice; the page must still work in a browser.
- The water mirrors the ketch and the harbour through `src/render/mirror.ts`, which draws them again upside down. Anything it should mirror must use `behindWater()` and `finish()`.
- `tools/build_redcliffe.py` (the peninsula: `src/sim/town.ts`, `src/render/town.ts`) runs after `build_channel.py` and before `build_harbour.py`; its own copy of the ground is `data/work/heights-before-redcliffe.bin`.
- Her surface shares corners between triangles: always read it through its index.
- `tools/build_harbour.py` runs after `build_terrain.py` and `build_channel.py`. It always starts from `data/work/heights-before-harbour.bin`: delete that copy after rebuilding the terrain.
- On the ketch some shine values are codes: 0.05 canvas, 0.13 and 0.33 hull, 0.68 masts, 0.72 lit port holes, 0.91 fluorescent tube, 0.93 anchor light. Never use them for anything else, or it glows at night.
- A material may use 16 samplers and 8 streams of vertex data. Read further textures with `textureLoad` and `NearestFilter`.
- Target: 1080p at 60 fps on an RTX 2070 SUPER.

Commands: `npm run dev` (port 5291), `npm test`, `npm run check`, `npm run build`, `npm run data` (rebuilds `public/data` from `data/raw`).
In the page, `await bay.capture('name')` saves the view to `docs/name.jpg`. Set the window to 1920 x 1080 first and keep the pane visible, or timings are wrong.
`python tools/swatch.py docs/x.jpg x0,y0,x1,y1` gives median colours to compare with a photo. `await bay.waves.check(33)` compares the graphics card's waves with the processor's.
`npm run app` packs the Windows program and its zip into `release/`; `npm run desktop` builds and opens it unpacked.
URL flags: `?view=1..11 &sea=1..3 &clear=0..2 &tide=LAT|MLWS|MSL|MHWS|HAT &water=0 &detail=0 &clean &webgl`.
