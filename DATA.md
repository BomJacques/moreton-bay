# Data for the Redcliffe to Tangalooma crossing

Researched 28 December 2026. **Not for navigation.** Downloads were approved and made the same day; raw files are in `data/raw` and stay out of the repository.

Labels: **Measured** (instrument or survey), **Modelled** (published model or prediction), **Estimated** (worked out or judged here).
"Read directly" means the source record, file or database was opened. "From a search summary" means it still needs checking at the source.

## Common grid
- Map projection: GDA2020 / MGA zone 56 (EPSG:7856), metres. Local origin E 524000, N 6991200. Area 51.2 km square.
- Vertical datum: mean sea level (MSL), as the seabed grid uses it. Land in AHD and tides in LAT are converted to it.
- Straight-line crossing: 26.05 km. Computed from chosen end points 27.228 S 153.115 E and 27.178 S 153.372 E.

## Seabed and land
| Source | Label | Resolution | Date | Datum | Licence | Status |
|---|---|---|---|---|---|---|
| AusBathyTopo Great Barrier Reef, [2020 edition](https://files.ausseabed.gov.au/survey/Great%20Barrier%20Reef%20Bathymetry%202020%2030m.zip), tile D, Geoscience Australia / James Cook University | Measured, gridded from sonar, lidar, charts and satellite | 30 m | 2020; sources from 1967 on | WGS84, approximately MSL | CC BY 4.0, read on the [2017 record](https://pid.geoscience.gov.au/dataset/ga/115066) | **Used**, for sea floor and land. 973 MB, checksum matched. Resampled to 25 m |
| [Offshore Brisbane (Topas trials)](https://warehouse.ausseabed.gov.au/geoserver/wms?service=wms&request=getcapabilities) | Measured, ship sonar | 5 m strips | 2004 | To confirm | To confirm | Extent box overlaps the crossing; real coverage not viewed |
| Northern Great Barrier Reef transit survey, same server | Measured, ship sonar | 4 m strips | 2020 | To confirm | To confirm | As above |
| [Approaches to Moreton Bay, SI 1021](https://data.gov.au/data/dataset/d8a62099-bdb4-4961-abac-4d3900224d16) | Measured | 30 m | 2023 | To confirm | Listed "not specified" | Stops at 26.947 S: ocean approach only, **not** the crossing |
| [AusBathyTopo 250 m](https://ecat.ga.gov.au/geonetwork/srv/api/records/880dbb6c-411d-487e-bfe0-40ef167afbeb) | Measured, gridded | 250 m | 2024, superseded 2026 | About MSL (EPSG:5715) | CC BY 4.0, from a page summary | Cross-check only |
| [DEA Intertidal](https://knowledge.dea.ga.gov.au/data/product/dea-intertidal/) | Modelled from satellite | 10 m | 2016-2024 | Modelled MSL | CC BY 4.0 | For beaches and drying banks. Published error 0.26 m where tides are small; murky water can be mapped as land |
| [Moreton Bay council lidar 2019](https://www.data.gov.au/data/dataset/mbrc-2019-dem) | Measured | 1 m | 2018-2019 | AHD | Listed "not specified" | Redcliffe shoreline. From a search summary |
| [Tsunami study depth grids](https://www.data.qld.gov.au/dataset/tsunami-modelling-along-the-east-queensland-coast-moreton-bay) | Modelled inputs | Not stated | 2019 | m AHD, MGA 56 | CC BY 4.0 | About 2.4 GB, by order. Fallback |

**What the grid gives** (metres from mean sea level, computed here): lowest -69.96, highest 268.62 at Mt Tempest. Route depths roughly 5-23 m. Deepest inside the bay 45.3 m, at 27.137 S 153.352 E. A channel cuts diagonally through the northern banks at about 34 m (112 ft), at 27.081 S 153.309 E.

## Land and sea floor colour
[DEA Tidal Composites](https://knowledge.dea.ga.gov.au/), Sentinel-2, 2024 low tide, CC BY 4.0. **Measured** by satellite, sampled at 12.5 m. Under deep or murky water it shows the water, not the bottom, so the sea floor colour there is *estimated*.

## Tangalooma Wrecks
Line about 430 m long, from E 536448 N 6995663 to E 536522 N 6995239, read off the satellite picture (**measured**, to about 10 m).

| What | Kind | From |
|---|---|---|
| The fifteen names; sunk from 1963 to 1984 | published | [Tangalooma Island Resort](https://www.tangalooma.com/moreton-island/tangalooma-wrecks) |
| Which lies next to which, from south to north; Bermagui and Pelican wholly under water; Remora blown in two; Maryborough a bucket dredge of 1885, Echeneis a suction dredge, Bream a hopper barge, Kookaburra a small steam launch | published | [Tangatours snorkel guide](https://www.vacayit.com/tangatours-snorkel-tangalooma-wrecks-tour). Within a pair the order is not given: **guessed** |
| Uki 47 x 11 m, Bermagui 44 x 10 m | published | Wikipedia: [Uki](https://en.wikipedia.org/wiki/HMAS_Uki), [Bermagui](https://en.wikipedia.org/wiki/HMAS_Bermagui) |
| Groper 160 ft | published, one source, not confirmed | [a history of Brisbane River hulks](https://core.ac.uk/download/15094197.pdf), seen only as a search summary |
| Tall boiler beside a bare deckhouse frame, dredge tower and ladder, sloping bow, leaning funnel | from an old photo of the user's; which wreck each belongs to is **guessed** | |
| All other sizes, kinds not named above, lean, height above the water | **estimated** | |
| Rust: its colours, the dark band up to about 2 m above the middle level, how the oysters lie | **estimated** by eye | |
| Rust: its pits, runs, torn edges, and the size of the riveted plates | **invented** (`src/render/rust.ts`) | |

## Tides
[Maritime Safety Queensland tidal planes 2026](https://www.msq.qld.gov.au/_/media/tmronline/msqinternet/msqfiles/home/tides/tidal-planes/2026-semidiurnal-tidal-planes.pdf), metres above LAT. **Modelled** (predictions from gauge records). Read directly.

| Place | HAT | MHWS | MHWN | MSL | MLWN | MLWS | High / low against Brisbane Bar |
|---|---|---|---|---|---|---|---|
| Brisbane Bar | 2.78 | 2.22 | 1.84 | 1.32 | 0.81 | 0.42 | standard port |
| Redcliffe | 2.67 | 2.13 | 1.76 | 1.16 | 0.78 | 0.41 | 0 / 0 min |
| East Channel | 2.64 | 2.11 | 1.75 | 1.25 | 0.77 | 0.40 | -22 / -28 min |
| Tangalooma | 2.56 | 2.05 | 1.70 | 1.20 | 0.78 | 0.43 | -23 / -27 min |

The Tide menu's fixed levels use Redcliffe's figures on the mainland side and Tangalooma's by the island, sliding between them across the bay.

Brisbane Bar gauge recordings (**Measured**) and interval predictions to 2027 (**Modelled**) are on [Queensland open data](https://www.data.qld.gov.au/dataset/brisbane-bar-tide-gauge-archived-interval-recordings), CC BY 4.0.

## Currents
[Brisbane Airport runway study, volume C3](https://www.bne.com.au/sites/default/files/docs/BNR_EIS_MDP_C3_Coastal_Processes.pdf), read directly. Used as a reference to check against; the document itself is not reused.
- Peak spring currents 0.8-1.0 m/s at Middle Banks and East Channel. **Measured**, September 2005. Flood slightly stronger than ebb. (The report prints the unit as m3/s, clearly meaning m/s.)
- Commonly 0.5-1.0 m/s across the northern banks.
- Bed friction (Manning n): 0.020 on banks, 0.027 in channels with dunes. **Modelled**, by calibration.
- No open, gridded current dataset was found. We would compute our own.

## Waves
**Redcliffe buoy**, 8.7 km north-east of Redcliffe, [Queensland open data](https://data.qld.gov.au/dataset/coastal-data-system-historical-wave-data/resource/880b6170-6a1a-4e44-b763-c822fe0eb1da), CC BY 4.0. **Measured**, 19 Oct 2000 to 24 Jun 2010. The figures below were computed from 153,569 valid records in the live database, with no quality filtering. The portal warns that the database may not hold every row of the file.

| | 10% | Median | 90% | 99% |
|---|---|---|---|---|
| Significant wave height (m) | 0.14 | 0.33 | 0.64 | 0.96 |
| Peak period (s) | 2.1 | 2.9 | 4.1 | - |

- Largest recorded significant height 2.67 m. Not checked for instrument error.
- Median peak period grows with height: 2.4 s below 0.25 m, 3.8 s at 0.75-1.0 m, 4.2 s at 1.0-1.25 m. This is the short, steep chop the brief describes.
- Middle Banks, 1980-84 (**Measured**, runway study): rarely above 1.1-1.2 m and 5-6 s. Swell longer than 7 s is almost always under 0.2 m.
- Calibration storm, April 1984: 21 m/s south-westerly, buoy at 27 12' 34.62" S, 153 20' 45.42" E.

**North Moreton Bay buoy** (ocean side, 26.90 S 153.28 E, 35 m deep), [2010-2026](https://www.data.qld.gov.au/dataset/coastal-data-system-waves-north-moreton), CC BY 4.0, **Measured**, includes direction. Supplies the swell entering from the north.

## Wind
- Bureau of Meteorology stations: Redcliffe jetty, Spitfire Channel, Inner Beacon, Banana Bank, Hope Banks, Cape Moreton. **Measured**. Cape Moreton sits on a clifftop at about 100 m, so it reads higher than the bay. From a search summary.
- The Bureau refuses automated access, so no wind figures are recorded here. Its [copyright page](https://www.bom.gov.au/copyright) appears to use CC BY 4.0; long histories may carry other terms.

### Live weather
[Open-Meteo](https://open-meteo.com/) forecast and [marine](https://open-meteo.com/en/docs/marine-weather-api) services, [CC BY 4.0, free for non-commercial use](https://open-meteo.com/en/terms). **Modelled**, hourly, yesterday to six days ahead, fetched when the page opens and every half hour. Weather for 27.20 S 153.25 E (the bay), swell for 27.10 S 153.60 E (offshore). Only those fixed places are sent.
- Straight from the service: wind, its direction, rain, cloud share, swell.
- Checked again, 1 January 2027, as a southerly change came through: the Woorim buoy **measured** 0.79 m, 3.45 s from 129 degrees at 14:30 ([near real time wave data](https://www.data.qld.gov.au/dataset/coastal-data-system-near-real-time-wave-data), CC BY 4.0). The wave model gives 0.64 m, 3.4 s for 16 knots from there and 0.85 m, 3.8 s for 20 knots. The forecast had 16 knots at 14:00 where a person on the spot put it at 20 to 25. Up to 14:00 the buoy still showed a 0.5 to 0.6 m sea from the north-east.
- Checked once, 31 December 2026: with the forecast's wind the wave model gives 0.8 to 1.0 m in open water; the state's Woorim buoy (27.066 S 153.215 E) had **measured** 0.90 m, 3.9 s, at 14:30. Other forecast models gave 6 to 23 knots for 16:00 that day against this one's 15.
- **Estimated** from its figures: gust strength, cloud base (125 m for each degree between air and dew point), cloud tops, shower peaks (4 times the hour's rain), haze from its visibility.
- **Thunderstorms**: the same forecast is also asked at 42 fixed places about 37 km apart, over the bay and 100 km round it (rain, weather code, storm energy, wind 3 km up). Where an hour is marked as thunder, a storm stands for about that hour. That there is one, how wet it is and which way it moves are **modelled** by the forecast; its exact spot within 11 km, shape, height and each flash are **invented**. No radar or lightning detector is read, so a real storm can be missing, early, late or elsewhere.

## Water clarity
| Quantity | West | East | Label and source |
|---|---|---|---|
| Secchi depth (how deep a white disc stays visible) | about 1.5 m, Bramble and Deception Bays | about 5.5 m, Eastern Banks | Measured, 2015. [Study](https://www.mdpi.com/2072-4292/14/3/609), from a search summary |
| Turbidity | Bramble Bay median 2.1-2.6 NTU, 90% level 24-25 NTU | - | Measured 2014-15, [raw and unvalidated](https://www.data.qld.gov.au/dataset/bramble-bay-water-quality-monitoring-data-historical), CC BY 4.0. Computed here. Contains negative readings |
| Chlorophyll | Bramble Bay median 2.1-2.8 ug/L | - | As above |
| Water quality objectives | 6 NTU, 2 ug/L | 1 NTU, 1 ug/L | **Targets, not measurements.** [Moreton Bay Foundation](https://moretonbayfoundation.org/articles/water-quality-in-moreton-bay-and-its-catchment-change-over-20-years/) |

- Bay-wide monitoring spreadsheet, published by [Unitywater](https://www.data.qld.gov.au/dataset/unitywater-mid-month-monitoring), CC BY 4.0, **measured**, March 2000 to May 2024. Only 8 sites fall in our area and all are western. Bay site E00916: median Secchi 1.4 m (227 readings), 4 NTU, chlorophyll 2.1 ug/L. E00919: 1.6 m (243), 4 NTU, 1.6 ug/L.
- **No eastern sites**, so the clear end still rests on the published study above, and the shape of the change between them is *estimated*.
- Colour from dissolved organic matter varied about five-fold across the bay after the 2011 flood: [Oubelkheir 2014](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1002/2014JC010205).

## Tools
- SWAN 41.51 wave model, [GPL v3 or later](https://swanmodel.sourceforge.io/support/license.htm), Windows build 3.2 MB. Run offline only; only its output maps would ship.

## Light and waves used in milestone (b)
- Rayleigh and ozone values: standard published clear-sky figures (Bruneton 2017 and Hillaire 2020), from memory of those papers, not re-read. **Modelled.**
- Aerosol depth 0.06: **estimated**, a clear maritime day.
- JONSWAP, TMA, Donelan-Banner and Cox-Munk formulas: standard published laws, from memory. The results are checked against the Redcliffe buoy.
- Mid-bay water colour: **estimated** from the user's own video, comparing the water with the white hull in the same frame. The camera's processing is unknown.
- Preset winds, fetches and swell: **estimated**.

## Sea floor types (milestone c)
Downloaded 28 December 2026 from the Seamap Australia server (IMAS, University of Tasmania), longitude and latitude (EPSG:4326). Built by `tools/build_habitat.py` on a 25 m grid. **Measured**, except where noted.
| What | Source | Licence |
|---|---|---|
| Seagrass, 2015: where | [Kovacs and others 2021](https://doi.pangaea.de/10.1594/PANGAEA.937501) | CC BY 4.0, read on the record |
| Seagrass, 2011: how thick | [Roelfsema and others](https://researchdata.edu.au/habitat-map-seagrass-bay-2011/1730433) | CC BY 4.0 on this record. [Another copy](https://obis.org/dataset/5ae675a3-ecff-436f-b30f-93fd7faa5e2d) says non-commercial: settle before any commercial use |
| Coral, 2004 | [Queensland Government](https://researchdata.edu.au/moreton-bay-coral-2004/968317) | CC BY 4.0 |
| Reef around the inner islands, 2015-16 | [Roelfsema and others](https://researchdata.edu.au/benthic-inventory-reefal-bay-australia/2292006) | CC BY 4.0 |
| Reef, rock and mud, whole bay, 2008 | [Moreton Bay broadscale habitats](https://metadata.imas.utas.edu.au/geonetwork/srv/api/records/806decf7-1260-44b8-b5a0-cc96a746cedc), Queensland Government | CC BY 4.0, read on the record |
| Flinders Reef | Ecological assessment (UniDive, UQ), Seamap Australia | Licence not found, so **left out** since 29 December 2026 |

- The user remembers weed near Kooringal and Deception Bay, a rocky reef off Scarborough Point, and mud up to about the green marker there. The maps agree on the weed, reef and mud. The marker's position was not found; the mud edge is the state map's.
- Where 2015 shows seagrass but 2011 gives no cover, 37% is **assumed**.

## Water types (milestone c)
- **Pattern of silt:** red light in the satellite picture over water too deep to show its floor. **Measured, one clear day.** Filled in over shallows: **estimated**.
- **Amounts:** scaled to Secchi depths: 1.4 m at site E00916 (**measured**, 227 readings) and 5.5 m inside Moreton Island (published study). In the clearest water, near the island, the satellite's own value counts for up to half: **estimated**, to fit the user's memory. Taken at face value the picture would give 6.5 m off Redcliffe; that is the "Clear day" choice.
- Absorption of pure water (Pope and Fry 1997), light loss with depth (Lee 2005), Secchi (Lee 2015), light by direction (Tyler 1960): published laws **from memory**, not re-read.
- Stain and the way algae follow silt: **estimated**.
- **Refitted to four of the user's phone photos, 28 December 2026.** Our water was about twice as bright as theirs, and greener. Changed, all **estimated**: silt throws 0.009 of its scattered light backwards (was 0.018) and absorbs 0.018 (was 0.03); stain off Redcliffe 0.15 per metre (was 0.35); clear water now starts near Pearl Channel. The Secchi readings off Redcliffe still fit; off Tangalooma the model gives 6.9 m against 5.5 published. Phones raise blue, so the colours were matched only roughly. Where the photos were taken is not known.

## Trees (milestone c2)
Built by `tools/build_trees.py`. Height and cover are from the map, kind from the state's vegetation map. The place of each single tree, its shape and its colour are **invented** to fit. Crown widths are **estimated**.
| What | Source | Licence as listed |
|---|---|---|
| Tree height and cover, about 1 m on Moreton Island, 27 m on the mainland | [Meta and WRI canopy height](https://registry.opendata.aws/dataforgood-fb-forests/) | CC BY 4.0, read on the record. **Modelled** from satellite pictures of several years. Only our area was fetched (81 MB) |
| Kind of vegetation | [Queensland regional ecosystems](https://researchdata.edu.au/queensland-regional-ecosystems/2991553) | CC BY 3.0 AU on one record, "not specified" on another |

## Tide, current, waves, mud and marks (milestone d)
| What | Source | Kind |
|---|---|---|
| Tide at Brisbane Bar | 43 sun and moon parts fitted by `tools/build_tide.py` to the official 2025 and 2026 predictions (CC BY 4.0) | **modelled**, checked against the 2025 gauge |
| Tide elsewhere, and currents | our own depth-averaged model, 200 m cells, `tools/tide_model.mjs`, on the 30 m seabed grid. Bed roughness 0.024 chosen between published values | **modelled**, twice-a-day tide only; daily tides reuse its pattern |
| Wave height | Young and Verhagen (1996) growth law along rays, from memory. Above 8 m/s the wind is counted as stronger, (U/8)^0.23, which puts strong winds between that law (0.8 m at 28 knots over 15 km) and the older Shore Protection Manual one (1.05 m); how far between is estimated | **modelled** |
| Share of white water | Monahan and O'Muircheartaigh (1980), for open ocean, from memory; raised up to 5.5 times in strong wind because the bay's waves are short and steep, set by eye against one person's account of 20 to 25 knots from the south on 1 January 2027 ("full of white caps", "a choppy mess") | **modelled**, raised by an **estimate** |
| Short waves, 1 to 6 m | energy falling as the fourth power of frequency above the peak (Toba 1973, Donelan 1985, from memory), in place of JONSWAP's fifth, coming in between 7 and 17 knots | **modelled** |
| Sea left by an earlier wind | the day's own forecast winds up to 8 hours back; how fast that sea dies | **modelled** / **estimated** |
| White water in the shallows, spray off rock walls | depth and wave height from the maps; how white, when each wave lands and how high it bursts | **modelled** / **estimated** |
| Navigation lights | sectors from the international collision rules, from memory; where the ketch and tinny carry theirs is **invented** (not in the photos) | **standard** / **invented** |
| Wave period | fitted to the Redcliffe buoy, 2000 to 2010 | **measured** there, assumed elsewhere |
| Direction spread | [Ewans (1998)](https://data-ww3.ifremer.fr/BIB/Ewans_JPO1998.pdf); formula from memory. Two-way short waves in enclosed water also in [Young and others (1995)](https://data-ww3.ifremer.fr/BIB/Young_etal_JGR1995.pdf) | **published** |
| Local wind makes the bay's waves; swell is mostly lost on the entrance shoals | [Northern Moreton Bay shoreline study](https://www.moretonbay.qld.gov.au/files/assets/public/services/publications/northern-moreton-bay-semp-stage1-contemporary-shoreline-processes.pdf), search extract only | **published** |
| Weather presets, gusts, shelter | | **estimated** |
| Mud lifting and sinking | usual laboratory ranges | **estimated**, no local check |
| Boulders | placed only where the habitat map has rock | **invented** |
| 427 beacons and buoys | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL: credit, and share changes to the data | **as mapped**, not an official list. Sizes and heights **estimated** |

The state's own [navigation aids file](https://www.data.qld.gov.au/dataset/maritime-safety-queensland-series) (5 August 2019, CC BY 3.0) exists but could not be fetched automatically. **Not for navigation.**

## Weather and clouds (milestone d2)
All pages below were read as search extracts only, not opened in full.
| What | Source | Kind |
|---|---|---|
| December at Brisbane Aero: 3 pm wind 24.7 km/h (6.9 m/s), cloud 4.2 eighths at 3 pm and 4.5 at 9 am, 121.2 mm of rain, 9.0 days of 1 mm or more | [Bureau of Meteorology, station 040842](https://www.bom.gov.au/climate/averages/tables/cw_040842_All.shtml) | **measured** there, assumed for the bay |
| North-east sea breeze, south-east showers strongest overnight and in the morning, afternoon storms | [CASA Brisbane guide](https://www.casa.gov.au/node/165867) | **published** |
| Big storms come mid-afternoon, often with a south-east change | [Soderholm and others](https://connectsci.au/es/article/69/1/239/73618/High-impact-thunderstorms-of-the-Brisbane), [University of Queensland](https://news.uq.edu.au/node/120084) | **published** |
| Hour-by-hour days, cloud heights, haze, and each storm's path, size, towers, anvil, rain and gust | `src/sim/weather.ts` | **estimated**, typical days and not any real day |
| Light lost in rain by rain rate, light spread in cloud, several-times scattering (Wrenninge) | standard laws from memory | **approximated** |
| Shapes of clouds, places of raindrops, times of lightning | made from noise | **invented** |

## Night
- Moon: main terms of Meeus, Astronomical Algorithms, ch. 47. Moonlight against phase: Allen. Twilight light levels: standard tables. Town glow: Walker 1977. All **from memory**; the moon checked against Meeus's worked example. 
- Stars: [Yale Bright Star Catalogue, 5th revised edition](http://tdc-www.harvard.edu/catalogs/bsc5.html), Hoffleit and Warren 1991, **measured**. 9,096 stars to about magnitude 6.5, positions for 2000 moved on to 2027. Fetched 28 December 2026 with the user's approval, 590 kB, packed to 73 kB by `tools/build_stars.py`. The files state no licence; check before any commercial use. 310 stars have no colour given and are drawn a plain white (**estimated**).
- Populations: rounded, **from memory**. Lamp strength, cloud brightness over towns and the port's share: **estimated**. See `docs/night.md`.

## Boat in the water
- Hull lift and drag, propeller stream, rudder, bow-wave rule (Noblesse): standard formulas, **from memory**. Weight, engine, propeller, rudder and how fast mud lifts: **estimated**. Draft 1.6 m: **remembered** by the user. See `docs/milestone-e.md`.

## Anchor and crab pots
| What | Label | From |
|---|---|---|
| Chain hangs in its true curve; its pull on her follows | calculated | standard formula |
| Holding, in anchor weights: sand 28, mud 11, rock 7, and 55% less in weed | **estimated** | test results vary widely: [mud](https://practical-sailor.com/?p=57611), [sand](https://www.practical-sailor.com/?p=5109); gain from more chain: [US Sailing study](https://www.ussailing.org/wp-content/uploads/2018/04/anchor-study.pdf) |
| Windlass 0.3 m/s up, 1.1 m/s down, stalls at 900 kg | **estimated** | |
| Where the 381 pots lie, in 2.4 to 11 m of water | **invented** | kept out of the harbour and 130 m clear of shipping marks |
| Floats light-coloured and at least 15 cm across | published | [Queensland rules](https://www.qld.gov.au/recreation/activities/boating-fishing/rec-fishing/rules/equipment) |
| A turning propeller picks up a line within 0.6 m; cutting it takes 25 s | **estimated** | |

## Scarborough Boat Harbour
Built by `tools/build_harbour.py` from an extract of OpenStreetMap fetched on 28 December 2026. **© OpenStreetMap contributors, ODbL 1.0**: `harbour.json`, `harbour.bin`, `harbour-ground.jpg` and the harbour's part of `heights.bin` are made from it, and the ODbL covers that data when it is passed on.
| What | Label | From |
|---|---|---|
| Shoreline, breakwaters, main pontoons, wharf, ramps, buildings, roads, car parks | mapped | OpenStreetMap |
| Berths wanted: 235 main marina, 118 boat club, 74 Redcliffe Marina | published | [CruisersWiki](https://www.CruisersWiki.org/wiki/Scarborough,_Queensland), [noonsite](https://www.noonsite.com/?p=58643), [TMR](https://www.tmr.qld.gov.au/Community-and-environment/Property-information/Transport-and-Main-Roads-property/Properties-for-rent/Redcliffe-Marina) |
| Berths drawn: 196, 118, 74 | made here | as many as fit along the mapped pontoons; the main marina is 39 short |
| 35 t travel lift, fuel dock, trawlers unloading at the southern wharf | published | [noonsite](https://www.noonsite.com/business/scarborough-marina/), [Morgans](https://www.visitmoretonbayregion.com.au/directory/morgans-seafood) |
| Marked channel: 3.0 m below mean sea level, about 1.8 m at the lowest tide | **the user's memory** | "at low tide it was like 1.8 metres in the channel, it may have been dredged since". A 2014 note gives 3 m as the least at the entrance, tide not stated ([Coastal Cruising Club](https://www.coastalcruisingclub.org/port-scarborough)) |
| Basin: 2.9 m below mean sea level | **estimated** from a published average of 2 m at mean low springs | [Coastal Cruising Club, 2014](https://www.coastalcruisingclub.org/port-scarborough) |
| Shoal along the rock wall: at its foot 1.45 m below mean sea level at the west end, 0.6 m further east, 0.35 m at the beach, deepening 0.62 m in every 100 m out | **estimated** to fit the user's knowledge: very shallow, drying further east, not to be crossed near the wall by a boat drawing 1.6 m | the 30 m survey grid has 3 to 5 m against the wall, taken here for the blur of a coarse grid. No sounding was found |
| Quay 2.3 m above mean sea level | **estimated** | |
| Building heights and walls, finger pontoons, piles, lamps, cars, armour rocks, every boat | **invented** to fit | |
| Share of the waves that get inside: 12% | **estimated** | |

Planned works are in the state's [draft master plan, June 2024](https://tmr.qld.gov.au/_/media/projects/s/scarborough-boat-harbour/scarborough-boat-harbour-revised-draft-master-plan.pdf?sc_lang=en). None of them is drawn.

## Redcliffe: ground, city and lamps (30 December 2026)
Built by `tools/build_redcliffe.py`; shown and described in `docs/redcliffe.md`. Box: 5.3 km by 9.6 km, ground every 3 m, metres from mean sea level.

| What | Label | Source, date and licence |
|---|---|---|
| Heights of the land | **measured**, laser survey from the air, May to June 2023, sampled every 2 m, AHD taken as mean sea level | [Queensland elevation service](https://spatial-img.information.qld.gov.au/arcgis/rest/services/Elevation/DEM_TimeSeries_AllUsers/ImageServer), Moreton Bay 2023, © State of Queensland, **CC BY-NC: not for sale** |
| Depths close to the shore | **modelled** from satellite pictures, 2022 to 2023 | Queensland near-shore satellite depths, © State of Queensland, **CC BY-NC** |
| Canal depths | **estimated** | none found |
| Streets, parks, jetties, sea walls, bridges, lamps, some buildings | as mapped by volunteers | OpenStreetMap, copy of 29 December 2026, © OpenStreetMap contributors, ODbL 1.0: credit, and share changes to the data |
| Outlines of the other houses | traced by computer from pictures taken from above | [Microsoft building footprints](https://github.com/microsoft/globalmlbuildingfootprints), release of 3 February 2026, CDLA Permissive 2.0 |
| Heights of buildings | mapped for 19 of the 1117 larger ones, otherwise **estimated** from kind and size | as above |
| Street lamps | mapped where the map has them, otherwise **estimated** along the street | OpenStreetMap |
| Roof shapes, colours, windows, yards, which rooms are lit | **invented** | |

**Redcliffe Jetty** is put together from its mapped paths, fences and shelter; its height and piles are **estimated**. It is the third there, opened on 27 November 1999 ([Moreton Daily](https://www.moretondaily.com.au/news/the-redcliffe-jetty-history)).

**Where survey and memory differ.** The satellite depths put the marked channel at Scarborough at 2.4 to 2.8 m below mean sea level. The user remembers about 1.8 m of water there at low tide, perhaps dredged since. The user's figure is used (3.0 m below mean sea level). Outside the harbour's rock wall the two agree: shallower to the east, and dry at low tide near the wall's end.

**Weak spots.** The mapped lamps reach 57% of residential streets and 77 to 100% of main roads, before filling in. Newport's newest streets have no houses yet in either source. Off the end of the jetty the satellite gives under 1 m of water at mean sea level, which looks too little for the ferries that use it.

## Local knowledge from the user (28 December 2026)
- **Channel between the wrecks and the beach: about 45 ft (13.7 m) at its deepest.** The survey grid gave 8 to 9 m there, because 30 m cells smooth out so narrow a channel. `tools/build_channel.py` deepens the grid to 13.7 m, taken as below mean sea level. The shape is the survey's, the depth is **local knowledge**, not a survey.
- **The bottom cannot be seen at that depth.** Checked against our water: see `docs/milestone-c2.md`.
- **Colour changes once past Pearl Channel and is deep blue close to Moreton Island.** Our water was too green there because brown river stain was tied to silt. It follows salinity instead (Oubelkheir 2014), so it now falls away faster on the ocean side. How fast is **estimated**.

- **Photos of the bay (28 December 2026), kept private.** Layered cloud with dark flat bases over almost calm water, with the port's cranes on the horizon; a bank of cumulus with the Glass House Mountains behind a low shore; long silky ripples in light air; Redcliffe with its red cliffs and Norfolk pines under a heavy sky. Four more from Redcliffe beach with a cyclone approaching: brown water, surf, foam and rock walls. What they show is in PLAN.md under "Shore break in a blow".

## Ships, boats and aircraft (29 December 2026)
| What | Kind | From |
|---|---|---|
| Line the ships follow | **estimated**, drawn between the real marks | marks as listed above |
| Ship sizes, speeds, how often; small boats and their trips | sizes and speeds **estimated**, the rest **invented** | |
| Brisbane Airport's place | published | the airport's published position |
| Runway bearing, 25 degrees true | **estimated** | worked out from the runway number and the compass error |
| How often aircraft come | **estimated** | |

**Live ships, checked 29 December 2026:** [aisstream.io](https://aisstream.io) takes no new accounts and closes on 31 December 2026. [AISHub](https://www.aishub.net/join-us) is free only to those who share their own receiver. [VesselFinder](https://vesselfinder.com/realtime-ais-data) is paid. [AMSA](https://www.operations.amsa.gov.au/Spatial/DataServices/DigitalData) gives past months, not live. None is used.

## Birds and fish (29 December 2026)
| What | Kind | From |
|---|---|---|
| Which birds: pied cormorant, pelican, silver gull, crested tern, welcome swallow | the user's list, plus the gull; all are recorded at the mouth of the Brisbane River | [eBird, Luggage Point](https://ebird.org/region/L30523303/bird-list) |
| Pelican 2.4 m across the wings | published, 2.3 to 2.5 m | [Australian Museum](https://australian.museum/australian-pelican) |
| Other sizes, all speeds, wingbeats, numbers, times under water | **estimated**: no measured values were found in the searches | |
| Mullet leap more by day | published; the museum says they rarely leap at night | [Australian Museum](https://australian.museum/learn/animals/fishes/why-do-mullet-leap/) |
| Fish leaping at night, now and then | **local knowledge** from the user | |
| Height, length and number of leaps | **estimated** | |
| Dolphins of two kinds, Indo-Pacific bottlenose and Australian humpback, in the bay all year | published | [Queensland Parks](https://parks.qld.gov.au/parks/moreton-bay/about/culture/dolphins) |
| Bottlenose groups of about 3 to 6; adults over 2 m | published | [survey of the bay in 2000](https://connectsci.au/wr/article/35/7/593/40073/A-robust-baseline-for-bottlenose-dolphin-abundance) |
| Dolphin shapes, speeds, times under water, leaps, how often they come by, riding the bow | **estimated** | |

## Fishing (29 December 2026)
| What | Kind | From |
|---|---|---|
| Smallest and largest sizes, bag limits | published; the page was last updated 11 December 2026 | [Queensland Government, tidal waters](https://www.qld.gov.au/recreation/activities/boating-fishing/rec-fishing/rules/limits-tidal) |
| Snapper closed 15 July to 15 August | from a 2024 newspaper column; the official page says only that there is a closed season | [Moreton Daily](https://www.moretondaily.com.au/news/fishing-tips-whats-biting-in-moreton-bay-in-august) |
| Whiting on shallow flats on the rising tide, early and late; flathead on the ebb; tailor early, late and at night on reef edges and in open water; snapper and grass emperor on reefs; school mackerel in open water, August good; which baits | local reports of one columnist, 2024 and 2025 | Moreton Daily, [October](https://www.moretondaily.com.au/news/how-to-catch-snapper-whiting-and-more-in-moreton-bay), [December](https://www.moretondaily.com.au/news/fishing-tips-moreton-bay-in-december), [August](https://www.moretondaily.com.au/news/fishing-tips-whats-biting-in-moreton-bay-in-august) |
| Depths, usual and largest sizes, weight for length, strength, speed, other months and hours, how often they bite | **estimated**; bites come much sooner than in life | |
| Sea floor under the bait | the habitat maps above | |
| No-fishing (green) zones of the Moreton Bay Marine Park | **missing**: the pages that hold their boundaries refused to open | |

## Boat's gear and damage (31 December 2026)
| What | Kind |
|---|---|
| Depth sounder, GPS chart and autopilot | **invented** instruments that read the program's own depths and position. Not for navigation |
| Exhaust and waste outlets on the port side, by the middle of the cockpit at the waterline; plough anchor; 6 hp Evinrude, almost black | **remembered** by the user; their sizes are **estimated** |
| Tinny's weight, lift and speed (11 knots flat out) | **estimated** |
| Tinny's V wave: angle 19.5 degrees a side up to 4 knots, 17.5 at 6, 11 at 10 | **modelled** after [Rabaud and Moisy, 2013](https://arxiv.org/pdf/1304.2653), who found that boats fast for their length leave a narrower V than Kelvin's |
| Height of those waves; width, whiteness and life of the wash | **estimated** by eye from 14 photos of small dinghies, none of them 2.5 m long and none with its speed given |
| Rise of her bow, 0.55 m from the lowest deck edge | **measured** from two side-on photos of her: 0.49 and 0.51 m, drawn a touch higher |
| Two genoa sheet winches on each side of the cockpit | **remembered** by the user; size and exact place **estimated** |
| Steel eyelets in the back corners of the headsails and the genoa's front corner | asked for by the user; size and place **estimated** |
| How torn sails go to rags, and how much her wash flattens waves (a third of a metre at most) | **estimated** by eye |
| Wind that tears each sail or breaks a mast, size of a hole and how fast it lets water in, pump | **estimated** |
| Beach on the bay side of Moreton Island, out to 110 m: depth = 0.1 x distance^(2/3) | **estimated** from a general rule for fine sand (`tools/build_beach.py`): the 25 m survey cells are too coarse there |

## Gaps
1. **Eastern water clarity** has no station data in the files found.
2. **Pearl Channel.** Remembered by the user as about 100 ft deep, and as the place where the water changes colour. Position not confirmed: a gazetteer gives 27.083 S 153.317 E (rounded), a [fishing guide](https://www.fishingspots.com.au/s/pearl-channel/) 27.165 S 153.244 E, about 11 km apart. The grid has a 112 ft channel at 27.12 S 153.35 E. The satellite's silt drops by about half near 153.28 to 153.29 E, between 27.12 and 27.15 S, which fits the user's memory.
3. **The banks move.** A grid built from 1967-2017 surveys will not match any one year.
4. **LAT to AHD** offset at each site is not confirmed.
5. **Spectral absorption and scattering** measurements for the bay were not found in open form. Values would be *estimated* from Secchi depth, turbidity and chlorophyll.
6. **Wind**: only December means at Brisbane Aero so far (see weather, milestone d2), read from search extracts. Station records on the bay need fetching by hand. No cloud base heights were found.
7. **Sand waves** up to 0.24 m high are *invented* below 0.8 m depth, with an off switch. 30 m survey cells cannot show them.
8. **Buildings** stand only on the Redcliffe peninsula, and nearly all their heights are estimated; the shores beyond it are bare. The harbour's depths are remembered or estimated: the official chart (AU5236P2) or a survey by the state would settle them.
9. **Seabed type** (sand, mud, seagrass) has not been researched yet.
