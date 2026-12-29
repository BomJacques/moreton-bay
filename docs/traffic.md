# Milestone (i): ships, boats and aircraft (29 December 2026)

![The ketch and a container ship, at true size](traffic-1.jpg) ![Her waves in a calm](traffic-2.jpg) ![A motor cruiser](traffic-3.jpg) ![At night](traffic-4.jpg)

- **Ships** (container, tanker, car carrier) follow the channel past the real marks. In the test they pass 22 marks on the proper side, with never less than 9.4 m of water. Sizes, speeds and how often they come are **estimated**; the ships themselves are **invented**.
- **Small boats** leave Scarborough harbour and come home: yachts, cruisers, sports boats, a trawler. 15 trips, **invented**. They stay in when it blows too hard for them.
- **Waves behind them** use a simplified form of the known ship wave pattern (approximated, not simulated). A ship's are 22 m long, 0.54 m high beside her stern and 0.30 m high 1.5 km astern (heights **estimated**). The same waves are drawn and lift the ketch: side-on in a flat calm, 150 m off, she rolls 1.3 degrees in the test.
- **The white water astern** is a visual effect.
- **Lights at night:** side, masthead and stern lights, each seen only from its proper sector, with reflections. Aircraft lights come in to Brisbane Airport over the bay; how often is **estimated**.
- **Seamanship:** you cannot pass through another vessel, and you are warned when a ship is heading for you. Others do not steer round you.
- **Cost:** 0.9 ms of graphics time with a ship close by. It was 3.1 ms until the waves were worked out once a frame into a map. Switch: Debug, "Other vessels and aircraft".
- **Anchor:** the windlass now brings in 0.6 m a second instead of 0.3 (**estimated**), and the screen says what the anchor is doing. 39 m comes up in 68 seconds.
- **Far rain** is shaded as part of the cloud it falls from.

**Live ships are not connected.** `Traffic.report()` takes real positions and puts them in place of the invented ships, but no feed is hooked up. Not modelled: tugs, pilots, ferries, ships' names.
