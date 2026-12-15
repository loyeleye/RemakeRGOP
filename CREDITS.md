# Credits

All art was generated with Sogni AI on 2026-11-19 under Ladi's Sogni Unlimited Pro plan, with
subscription-only billing so no Spark was spent. Sources are in the project files under
`sogni/lanternfall/`, `sogni/lanternfall/3d/` and `sogni/lanternfall/controls/` and `sogni/lanternfall/fairy-ring/`.

| File | Model |
|---|---|
| models/dawn.glb, dusk.glb, brazier.glb, monolith.glb, boulder.glb | Concept art from z_image_turbo_bf16, then pixal3d_int8_i23d (image to 3D). Shrunk with `tools/models.sh` (512px WebP textures, meshopt). |
| models/lantern-bug.glb | Body from z_image_turbo_bf16 then pixal3d_int8_i23d, wing from z_image_turbo_bf16 cut out with birefnet, assembled with gltf-transform (build-lantern-bug-v2.mjs), 2026-12-15, Unlimited plan, 0 Spark. |
| models/powerups/*.glb, icons/powerups/*.png | Concept art from z_image_turbo_bf16, then pixal3d_int8_i23d (image to 3D), 2026-12-15, Sogni Unlimited plan, 0 Spark. Shrunk with gltf-transform (256 px WebP, meshopt, simplified); icons rendered from the models with three.js. |
| textures/floor-*.webp (one per island, plus floor-volcano for Ember Quarry; floor-fairy-ring added later the same day) | krea2_turbo_fp8_scaled (seamless floor textures), resized with `tools/textures.py` |
| sprites/wall.png | krea2_turbo_fp8_scaled (seamless stone) |
| sprites/lamplighter-dawn.webp, lamplighter-dusk.webp (lobby figures) | z_image_turbo_bf16, background cut out (the 2026-11-19 dawn/dusk-lamplighter-cut.png), resized to 360 px |
| ui/*.webp (phone stick and buttons) | z_image_turbo_bf16, cropped to a circle with an alpha mask |
| sprites/brazier.png, sprites/wisp-dawn.png (logo and favicon) | z_image_turbo_bf16, background removed with birefnet_image_background_removal_fp16 |

The sky, cloud sea, fire, embers, light pillar, water and wisps are drawn in code with shaders.

The splash and lobby use Marcellus SC, Alegreya and Alegreya Sans from Google Fonts (SIL Open Font License).
