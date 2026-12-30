# Skin and plumage of fish and birds (29 December 2026)

![Before, and after below it](hides-1.jpg)

Made in `src/render/hide.ts` (surface) and `src/render/life.ts` (shapes). No pictures are used: everything is worked out from a coordinate that counts scales or feathers.

- **Relief:** overlapping scales, gill cover, jaw, the line of pores along the side, fin rays; body feathers, wing coverts, long wing feathers with a shaft each. It fades out where it would be finer than a pixel.
- **Shading:** at start-up 18 lines are traced from each place on an animal to see how much of it the rest of the animal hides. Gaps between scales and the waterline of a floating bird are darkened too. It does not follow a wing as it beats, and other animals and the boat cast none.
- **Reflection:** the sky and its clouds above, the dark of the water below, by angle. The boat is not seen in a fish. Fish have silver plates, each tipped a little, under a film of water. Dry feathers have a dull sheen, blue on a swallow.
- **Wetness:** a bird is wet after a dive (a cormorant dries over about a minute, others in about 10 seconds: estimated), in rain, and where it floats. Wet feathers go dark, cling together and shine.
- **Shapes:** rounder bodies and eyes, folded wings on floating birds, markings painted into the skin instead of laid on it.
- Colours, scale sizes and markings are estimated by eye, not measured.

Switches: `bay.HIDE.relief`, `.shade`, `.shine`, `.wet` (set `.value` to 0).

Measured, RTX 2070 SUPER, 1920 x 1009, same close-ups before and after: 17.2 and 17.1 ms (three floating birds), 15.3 and 15.3 (four flying). Start-up 12.8 s; the shading takes about 0.4 of it.
