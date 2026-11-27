# Enemy assets

Runtime models cover `swarmer`, `ranged`, `brute`, `warden`, `shielder`, `trapper`, and `bomber`. Each embeds its textures and five skeletal clips: `Idle`, `Walk`, `Attack`, `Hit`, `Death`.

The editable review scene, including all rigs/actions, camera, and lighting, is saved separately at `art/blender/enemy_assets.blend`.

New minion/warrior/rogue models and accessories are from the official [KayKit Skeletons repository](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0), pinned in `../cc0_sources/enemies/source.json`. Other models and compatible Medium/Large animations reuse the existing KayKit sources. All are CC0; original licenses remain beside the inputs. The compiler strips unused animation data and attaches weapons to hand bones.

From the repository root:

```powershell
node art/scripts/build-enemy-assets.mjs
npm run lint
npm run build
node --import tsx --test src/tests/*.test.ts src/sim/*.test.ts
```

`enemy-grounding.json` contains root-height corrections measured from evaluated foot vertices in Blender. It does not alter combat movement or skeletal limb rotations. To resample after changing the source animation: compile with `--raw`, run `preview-enemy-assets.py` then `sample-enemy-grounding.py` through Blender MCP, rebuild normally, then run the preview and `inspect-enemy-motion.py` again. The preview creates an isolated scene and preserves other Blender scenes. Inspection samples the start, middle, and end of all 35 clips and writes `art/previews/enemy_motion_checks.json`. Use Blender MCP `look` on selected rigs/frames to review the poses. Render the scene to update `art/previews/enemy_lineup.png`.

Animation signals are transient simulation counters, not save data. The renderer keeps a dead enemy until its death clip and fade finish, then releases its mixer, cloned materials, and skeleton. Cache-owned geometry and textures remain shared. Scene changes invalidate in-flight model loads. No balance, AI policy, damage timing, loot, or save schema is changed.

Browser QA: enter the Tower from the title screen and enable Auto. Confirm walk/attack/hit/death, independent clones, and floor transitions. If Chrome DevTools rejects screenshot paths because its configured workspace differs from the game folder, request an inline screenshot (omit `filePath`) instead of retrying guessed paths.

# Loot, environmental fields and dungeon scenery

`build-world-assets.py` runs through Blender MCP and creates a new workshop scene. It reads selected KayKit Dungeon and Kenney Nature sources from `art/cc0_sources/`, then exports `loot_props.glb`, `vfx_fields.glb`, and `dungeon_scenery.glb`. The editable workshop is saved separately as `art/blender/world_assets.blend`. `preview-world-assets.py` imports the exported libraries and renders their previews.

Export with both `use_selection=True` and `use_active_scene=True` so unrelated open scenes are not included. Some imported Kenney assets have hidden `tmpParent` helpers outside the active view layer: select only children present in `bpy.context.view_layer.objects`. Canonical part IDs are stored in `asset_key` extras so Blender numeric suffixes cannot break runtime lookup.

11/16 scenery props are adapted from the downloaded artist-made packs; custom props cover the game's elemental ice, basalt, coral, obelisk and bones. Loot reuses existing equipment/crystal libraries and adds ten resource silhouettes. Field models are decorative unit-radius volumes; the simulation still owns all gameplay boundaries and timing. Static repeated scenery is instanced; shared cached geometry/materials are never disposed with individual clones.

With Vite running, browser QA can import `/art/scripts/browser-world-qa.js` and call `createWorldArtQA()`. Its isolated renderer checks every theme, 23 loot appearances, nine field models/motions, quality mode, pickup and cleanup. Call the returned `finish()` to remove the QA overlay and dispose its renderer. See `docs/world-art-checkpoint.md` and `art/previews/world_runtime_checks.json` for the completed validation.
