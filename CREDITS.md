# Credits

All art was generated with Sogni AI on 2026-11-19 under Ladi's Sogni Unlimited Pro plan, with
subscription-only billing so no Spark was spent. Sources are in the project files under
`sogni/lanternfall/`, `sogni/lanternfall/3d/` and `sogni/lanternfall/controls/` and `sogni/lanternfall/fairy-ring/`.

| File | Model |
|---|---|
| models/dawn.glb, dusk.glb, brazier.glb, monolith.glb, boulder.glb | Concept art from z_image_turbo_bf16, then pixal3d_int8_i23d (image to 3D). Shrunk with `tools/models.sh` (512px WebP textures, meshopt). |
| textures/floor-*.webp (one per island, plus floor-volcano for Ember Quarry; floor-fairy-ring added later the same day) | krea2_turbo_fp8_scaled (seamless floor textures), resized with `tools/textures.py` |
| sprites/wall.png | krea2_turbo_fp8_scaled (seamless stone) |
| ui/*.webp (phone stick and buttons) | z_image_turbo_bf16, cropped to a circle with an alpha mask |
| sprites/brazier.png, sprites/wisp-dawn.png (logo and favicon) | z_image_turbo_bf16, background removed with birefnet_image_background_removal_fp16 |
| story/fb1-f1a … fb1-f9, fb1-f3-glow, fb1-f7-glow, fb1-hand (the first flashback, opening Part 2: Hesta at sixteen from the pool to the muster, two lamp-glow masks, the examiner's chalk hand) | Drawn by the cutscene thread on Sogni, 2026-11-30, on Ladi's plan, with krea2_identity_edit_v1_2 on the subscription, 0 Spark, from the project's own persona sheets; the composites, recolours, blurs, glow masks and cut-outs are its own script work, no model. F3 and F4 are approved; the rest are drafts being redone after Ladi's review (project files `sogni/lanternfall/production/story/flashback1/final/`, delivered in `flashback1/webp-r2/`, which lists the version behind each file), 1600 by 1600, the hand 1024 by 1024 with transparency | The first flashback's stills |
| story/part2-yard-road-v1.webp (copy, for the flashback build) | The gameplay thread's still (project files `gameplay/stills/part2/part2-yard-road-v1.webp`), copied unchanged | The flashback build |

The sky, cloud sea, fire, embers, light pillar, water and wisps are drawn in code with shaders.
