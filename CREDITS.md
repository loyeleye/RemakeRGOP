# Credits

All art was generated with Sogni AI on 2026-11-19 under Ladi's Sogni Unlimited Pro plan, with
subscription-only billing so no Spark was spent. Sources are in the project files under
`sogni/lanternfall/`, `sogni/lanternfall/3d/` and `sogni/lanternfall/controls/` and `sogni/lanternfall/fairy-ring/`.

| File | Model |
|---|---|
| models/dawn.glb, dusk.glb, brazier.glb, monolith.glb, boulder.glb | Concept art from z_image_turbo_bf16, then pixal3d_int8_i23d (image to 3D). Shrunk with `tools/models.sh` (512px WebP textures, meshopt). |
| models/lantern-bug.glb | Body from z_image_turbo_bf16 then pixal3d_int8_i23d, wing from z_image_turbo_bf16 cut out with birefnet, assembled with gltf-transform (build-lantern-bug-v2.mjs), 2026-12-15, Unlimited plan, 0 Spark. |
| models/powerups/*.glb, icons/powerups/*.png | Concept art from z_image_turbo_bf16, then pixal3d_int8_i23d (image to 3D), 2026-12-15, Sogni Unlimited plan, 0 Spark. Shrunk with gltf-transform (256 px WebP, meshopt, simplified); icons rendered from the models with three.js. |
| models/powerups/reach.glb, icons/powerups/reach.png (Moonbeam) | Same pipeline: z_image_turbo_bf16, then pixal3d_int8_i23d, 2026-12-17, Sogni Unlimited plan, 0 Spark. |
| models/ember-road/*.glb (Ember Road kit: gatehouse, crater rim, wheel hub and spoke, vent chimney, crucible, slag heap, rubble, rim bell), textures/floor-ember-road.webp, textures/ember-road-slag.webp, textures/ember-road-basalt.webp | Concept art from z_image_turbo_bf16, then pixal3d_int8_i23d (image to 3D); textures from krea2_turbo_fp8_scaled, made seamless by hand; 2026-12-17, Sogni Unlimited plan, 0 Spark. Fitted and shrunk with gltf-transform (512 px WebP, meshopt). The floor texture is brightened for the game. |
| models/aqueduct-courts/*.glb (Aqueduct Courts kit: houses, shop, town wall and turret, plain bridge, aqueduct span and end, mill, boathouse, street lamp, lantern tree, snow drift), textures/floor-aqueduct-courts.webp, textures/aqueduct-cobbles.webp, textures/aqueduct-snow.webp | Concept art from z_image_turbo_bf16, models from Sogni Pixal3D, textures from krea2_turbo_fp8_scaled, generated with Sogni AI on 2026-12-17 (Unlimited plan, 0 Spark). The 14 most repeated pieces (houses, shop, turret, town wall, lantern tree, barrels, boat, lamp, bench, mooring post, snow drift) were cut to 600 to 3,000 triangles with their textures re-baked on 2026-12-18 (meshoptimizer, xatlas; 0 Spark) |
| models/thornwood-maze/roamer.glb (the offspring in Thornwood Maze) | Concept art from krea2_identity_edit, model from Sogni Pixal3D, generated with Sogni AI on 2026-12-17 (Unlimited plan, 0 Spark); rig and animation clips made in code |
| models/powerups/speed.glb, icons/powerups/speed.png (Tailwind) | Same pipeline: z_image_turbo concept, then Pixal3D model, 2026-12-17, Sogni Unlimited plan, 0 Spark. |
| textures/floor-thornwood-maze.webp (the maze's grass) | Sogni z_image_turbo, made to tile and colour-graded in code, 2026-12-17, Sogni Unlimited plan, 0 Spark. |
| models/thornwood-maze/fist.glb (the fist that guards Thornwood Maze's groves) | Concept art from z_image_turbo_bf16, model from Sogni Pixal3D, generated with Sogni AI on 2026-12-17 (Unlimited plan, 0 Spark); rig and animation clips made in code |
| models/six-hearths/*.glb (the desert town kit: houses, palms, dunes, rocks, tents, ruins, lamp post, hearth, well, wall pieces) and textures/six-hearths-*.webp, textures/floor-six-hearths-sand.webp | Concepts from Sogni z_image_turbo, models from Sogni Pixal3D, textures from krea2_turbo, generated with Sogni AI on 2026-12-17 (Unlimited plan, 0 Spark) |
| models/nature/*.glb (firs, bare trees, snowy shrubs, boulders and snow mounds round Aqueduct Courts; trees and bushes round Thornwood Maze) | Concepts from Sogni z_image_turbo (the firs are krea edits), models from Sogni Pixal3D, generated with Sogni AI on 2026-12-18 (Unlimited plan, 0 Spark) |
| models/six-hearths/yards/*.glb (the yard pieces for the oasis town: adobe town wall, towers and gates, bazaar stalls, potters' kilns and jars, caravanserai arcades, garden pool and more) | Concepts from Sogni z_image_turbo (stall-blue is a krea edit of stall-red), models from Sogni Pixal3D, generated with Sogni AI on 2026-12-18 (Unlimited plan, 0 Spark) |
| models/six-hearths/terrace/*.glb (sandstone retaining wall, corner pier and steps for the raised hearth terraces) | Built in code, with sandstone textures from Sogni z_image_turbo, 2026-12-18, on the Unlimited plan (0 Spark) |
| models/aqueduct-courts/water-arcade/*.glb (the aqueduct's arcade bay and end buttress) | Built in code with the Aqueduct Courts kit's stone texture (Sogni z_image_turbo), 2026-12-18, on the Unlimited plan (0 Spark) |
| models/wildlife/*.glb (ambient animals, rigged 2026-12-18: squirrel, chickadee, tree frog, box turtle, ash moth, salamander, kangaroo rat, gecko, snake, verdin, camel, snowshoe hare, ptarmigan, lemming, reindeer, Dall sheep) | Concepts from Sogni z_image_turbo, models from Pixal3D, 2026-12-18, on the Unlimited plan (0 Spark) |
| models/offspring.glb | The run 4 offspring (the "offspring" entry of models/crew-yard.pack.json on the story branch), made by hand in code for this game by the cast thread, 2026-11-28 (procedural geometry and drawn textures, glTF-Transform), own work, 0 Spark. Used here for the Evil Eye power-up's offspring; its wisp lights and wound are hidden. |
| audio/offspring.pack.json | Eight of run 4's offspring sounds (step, wake, alert, eye-turn, gaze, catch, hop, land), copied from music/p2-fight.pack.json on the story branch: ElevenLabs sound effects made by the gameplay thread on 2026-11-27 on Ladi's paid Starter plan. ElevenLabs' terms allow them in a game only combined with other material, never as loose files, so they ship base64 inside this pack, played by the game. DRAFT: picked by measurement, not by ear. |
| audio/music-*.mp3 (one per shrine) | Mureka, made by Ladi on the Gold plan, 2026-12-15, from prompts written for the shrines; Ladi holds Mureka's commercial licences for the takes (certificates kept out of the repo). Cut into whole-bar loops and levelled with a script. Takes picked by seam measurement, not yet by ear. |
| textures/floor-*.webp (one per island, plus floor-volcano for Ember Quarry; floor-fairy-ring added later the same day) | krea2_turbo_fp8_scaled (seamless floor textures), resized with `tools/textures.py` |
| sprites/wall.png | krea2_turbo_fp8_scaled (seamless stone) |
| sprites/lamplighter-dawn.webp, lamplighter-dusk.webp (lobby figures) | z_image_turbo_bf16, background cut out (the 2026-11-19 dawn/dusk-lamplighter-cut.png), resized to 360 px |
| ui/*.webp (phone stick and buttons) | z_image_turbo_bf16, cropped to a circle with an alpha mask |
| sprites/brazier.png, sprites/wisp-dawn.png (logo and favicon) | z_image_turbo_bf16, background removed with birefnet_image_background_removal_fp16 |

The sky, cloud sea, fire, embers, light pillar, water and wisps are drawn in code with shaders.

The splash and lobby use Marcellus SC, Alegreya and Alegreya Sans from Google Fonts (SIL Open Font License).
