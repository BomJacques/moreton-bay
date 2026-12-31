// The boat's main sizes in metres, set in the boat editor (editor.html) and kept in sizes.json. Everything about her that follows from a size is worked out from it.
import raw from './sizes.json' with { type: 'json' }
export const SIZE = raw
/** For the editor: name, heading, what it is, as first built, least and most. */
export const SIZES: [keyof typeof raw, string, string, number, number, number][] = [
  ['beam', 'Hull', 'Widest beam', 3.75, 3, 4.5],
  ['draft', 'Hull', 'Depth of keel under water', 1.6, 1.2, 2.2],
  ['side', 'Hull', 'Lowest height of her side above the water', 1.05, 0.8, 1.4],
  ['bowRise', 'Hull', 'How much higher the bow is', 0.6, 0.2, 1],
  ['sternRise', 'Hull', 'How much higher the stern is', 0.17, 0, 0.5],
  ['bulwark', 'Hull', 'Bulwark height above the deck', 0.19, 0.08, 0.35],
  ['sprit', 'Hull', 'End of the bowsprit, forward of amidships', 7.6, 6.9, 8.6],
  ['houseFoot', 'Wheelhouse', 'Half its width at the foot', 1.255, 1.05, 1.4],
  ['houseTop', 'Wheelhouse', 'Half its width under the roof', 1.045, 0.85, 1.3],
  ['roof', 'Wheelhouse', 'Roof height above the water', 2.44, 2.2, 2.8],
  ['wheelHeight', 'Wheelhouse', 'Height of the wheel above the water', 1.36, 1.1, 1.6],
  ['wheelSide', 'Wheelhouse', 'Wheel to port of the middle line', 0.404, -0.6, 0.8],
  ['wheelSize', 'Wheelhouse', 'Radius of the wheel', 0.37, 0.2, 0.5],
  ['mainMast', 'Masts', 'Main mast, forward of amidships', 1.47, 0.8, 2.2],
  ['mizzenMast', 'Masts', 'Mizzen mast, forward of amidships', -4.45, -5, -3.8],
  ['portWide', 'Port holes', 'Width of the opening', 0.26, 0.14, 0.36],
  ['portTall', 'Port holes', 'Height of the opening', 0.15, 0.08, 0.24],
  ['portHeight', 'Port holes', 'Height above the water, amidships', 1.305, 1.2, 1.4],
  ['standFloor', 'Engine room', 'Where you stand, above the water', -0.615, -0.66, -0.45],
  ['engineFloor', 'Engine room', 'What the engine stands on, above the water', -0.8, -0.83, -0.6],
]
