# The real Redcliffe (30 December 2026)

![By day](redcliffe-day.jpg)
![At night](redcliffe-night.jpg)

Milestones (e2) and (g2). Sources, dates, licences and labels: `DATA.md`, "Redcliffe". **Not for navigation. The ground heights may not be used commercially.**

- **Ground:** the 2023 laser survey, a height every 3 m, so the red cliffs, sea walls, beaches and canals lie where they are. The boat and the near waves meet the same ground.
- **City:** 24,382 house parts, 1117 larger buildings, streets, bridges, 780 jetties and pontoons, the breakwaters, 18,426 rocks, 1002 mapped trees with Norfolk pines along the front. Places are mapped; nearly all heights are estimated; roofs, colours and windows are invented.
- **Lights:** 6249 street lamps, mapped or estimated along the streets. They light the ground and walls near them and show in the water as streaks. Rooms are lit by the hour: most in the evening, few in the small hours (estimated).
- **Reflections:** on calm water the shore, city and trees are drawn again upside down, only when near enough to show.
- **Far detail is left out:** houses past 9 km, balconies and low roof walls past 1.8 km, the smallest house parts from 2 km, street lamp posts past about 450 m, rocks past 900 m, anything lost in haze.

## The foreshore by hand (31 December 2026)
![](foreshore-parade.jpg)
![](foreshore-jetty.jpg)
![](foreshore-night.jpg)

The plain blocks along the water are replaced by the buildings that stand there (`src/sim/foreshore.ts`, `src/render/front.ts`).
- **Placed by eye** from the Queensland Government's aerial pictures, good to about 3 m: 37 blocks of flats from Scarborough to Woody Point, the shops of Redcliffe Parade, the club and Bluewater Square, the jetty's tiled shelter and entrance, the lagoon, the bandstand, the memorials, the surf club, OPTO and Bee Gees Way.
- **Storeys:** counted in photographs where there is one, otherwise estimated from shadows, good to about 2.
- **Invented:** which shop is which (Comino's Arcade excepted), shop colours, signs without words, what stands in the windows.
- **Rock walls** are covered in stones, about 18,400 of them, with cut faces close by.
- Not modelled yet: the court house, the council chambers, cars and people.

Sources for facts, none of their pictures kept: [Suttons Beach Pavilion project](https://www.moretonbay.qld.gov.au/Services/Projects/Parks/Suttons-Beach-Pavilion-Redevelopment-Project), [Comino's Arcade](https://en.wikipedia.org/wiki/Comino%27s_Arcade), [heritage register 602692](https://apps.des.qld.gov.au/heritage-register/explorer/detail/?id=602692), [Moreton Daily on the jetty](https://www.moretondaily.com.au/news/the-redcliffe-jetty-history), [History Redcliffe](https://historyredcliffe.com.au/home/redcliffe-jetty/), [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Redcliffe,_Queensland), Queensland aerial service (© State of Queensland, © Planet Labs).

## The boat, the same day
![](painted-steel.jpg)
- Rolled paint: a fine even stipple over plates that are not quite flat (the user: "it was rolled on with a roller"). Size and depth estimated.
- Sharper sun shadows (3072 instead of 1024 dots across), so the window frames and wheel throw clean ones.
- Shading only in corners and where things touch. A fault had it reading false plates across the cockpit; fixed, with a test.
- No rain is drawn inside the wheelhouse or where the person at the wheel stands.

## Loading
![](loading.jpg)
The ketch sails from left to right; how far she is shows how much is done.

Switches, under Debug: "Redcliffe city". `bay.hull.depth.value = 0` turns the corner shading off.

Checked: `tests/town.test.ts`, `tests/foreshore.test.ts`, `tests/nearness.test.ts`. The reduced WebGL2 mode has no lamp light on the ground, as a surface there may use only 16 pictures.

Missing: the shore beyond the peninsula, cars and people, shop signs, houses in Newport's newest streets, waves thrown back by jetty piles.
