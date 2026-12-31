# Moreton Bay

The sea between Redcliffe and Moreton Island in Queensland, in real time: tides, currents, waves, weather, day and night, and a 48-ton steel ketch that floats, sails, runs aground and ties up by the forces on her.

**Not for navigation.** Depths, marks and berths are simplified, and some are estimated.

![Scarborough harbour](docs/marina-pontoon.jpg)

## Run it
Needs [Node.js](https://nodejs.org) 24 or later.

Windows program: `npm install`, then `npm run app`. The program is written to `release/`, and everything a GitHub release needs to `release/upload/`.

To publish a version: raise `version` in `package.json`, run `npm run app`, then make a release on GitHub with the tag `v` and that version, exactly (for example `v0.3.0`: version 0.2.0 looks for its update by that name) and attach **every file** in `release/upload/`. People with 0.2.0 or later press "Check for updates" and fetch only the parts that changed; new people download the zip. If `electron/` changes in a way that matters, or Electron is renewed, raise `SHELL` in `electron/main.cjs`, and the button sends people to the full download instead.

In a browser with WebGPU (Chrome or Edge): `npm install`, then `npm run dev`, and open http://localhost:5291. Without WebGPU a simpler picture is drawn.

It is built for 1080p on an RTX 2070 SUPER. *Picture* in the menu draws it larger and shrinks it to the screen: *Sharper* costs about 3 ms a frame on the graphics card, *Sharpest* 5 to 7. It needs the internet only for the live weather.

## Controls
| | |
|---|---|
| W S, X | engine ahead and astern, neutral |
| A D, V | rudder, which stays where you leave it; V centres it |
| F | sails up or down |
| Q E | haul in, let out the sails |
| T | tie up alongside, cast off |
| G | let go or raise the anchor |
| R, Shift + R | let chain out by hand, take it in |
| P | autopilot: hold this course, or go to the mark set on the chart |
| J, U | step into the tinny or back aboard; lower or hoist her |
| Space | rod out; then fish |
| C | cut a crab pot line off the propeller, once nearly stopped |
| L K | wheelhouse and cabin lights |
| B | go below, back to the wheel. Below: W A S D walk, O or a click opens doors and lids |
| N | leave the wheel and walk: W A S D, Shift hurries. The seats behind the wheel step up to the decks, the stairs lead below. N again takes the wheel |
| Drag, wheel | look, zoom |
| 1 to 9 | fixed views |
| Tab | open or shut the panel: sails, anchor, tinny, fishing, chart, lights |
| Esc | menu: view, tide, weather, clock, wind, picture, all the keys |
| H, F2, F11 | hide menus, development switches, full screen (program only) |

## Change the boat
Double-click `Boat editor.cmd` (or run `npm run editor`). Click an object to move, resize or turn it; double-click to go in to one of its pieces, and again for a face or corner. The boat's main sizes have their own tab. Everything is saved as you go, in `src/render/edits.json` and `src/sim/sizes.json`. The preview (`npm run dev`) shows it at the next load; `npm run finish` recalculates the light below deck and builds the Windows program with it (about 6 minutes). The mouse works as in Blender: the wheel button turns the view, with Shift it slides, with Ctrl or by rolling it zooms, and the left button drags a frame round several things. W A S D move through the boat, E and Q up and down, Shift faster. Ctrl+B bevels what is selected, or type a bevel width. Below deck, the walking space follows the wall of the forward cabin, the toilet, the berths and the dinette; other furniture is set apart in `src/sim/below.ts` and does not follow by itself.

### On an iPad
Double-click `Boat editor for iPad.cmd` on the PC (or run `npm run ipad`) in place of `Boat editor.cmd`, and open the address it shows in Safari, with the iPad on the same Wi-Fi. The address has a private code in it, kept in `.editor-code` (never committed); without it nothing is served to other devices. Delete that file to get a new code. The traffic is not encrypted, so use it at home only. If the boat has been changed on another device, a save is refused and the page asks to be loaded again.

## Work on it
`npm test` runs the checks, `npm run check` the types, `npm run build` makes `dist/`. The finished map data is in `public/data`. The large files it was made from are not included: `tools/` holds the scripts and DATA.md says where each source is.

## What is real
[DATA.md](DATA.md) lists every source with its date, licence, and whether each value is measured, modelled, estimated or invented. [PLAN.md](PLAN.md) says what is simulated, what is approximated, and what comes next. [BOAT.md](BOAT.md) describes the ketch.

## Credits
Geoscience Australia and James Cook University (depths), Digital Earth Australia (land colour), Queensland Government and University of Queensland (sea floor, tides, marks, vegetation), Meta and WRI (tree heights), Yale Bright Star Catalogue, Open-Meteo (live weather, CC BY 4.0). Harbour, streets, lamps, jetties and some buildings © OpenStreetMap contributors, available under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/). Built with [three.js](https://threejs.org). Full list and licences: DATA.md.

The map of seagrass cover from 2011 is listed as CC BY 4.0 in one place and non-commercial in another, so settle that before any commercial use.

Redcliffe's ground heights come from Queensland Government elevation services, © State of Queensland, [CC BY-NC](https://creativecommons.org/licenses/by-nc/4.0/): **with them in it the program may not be sold.** Most house outlines come from Microsoft's building footprints ([CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/)).

## Licence
No licence has been chosen for the code yet, so all rights are reserved. The data keeps the licences of its sources, listed in DATA.md.
