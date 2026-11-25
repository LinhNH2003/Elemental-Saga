# Elemental Saga — Art Direction Brief

## Technical Frame
- **Engine & Renderer:** Three.js r187 (`WebGLRenderer`, ACES Filmic tone mapping, `SRGBColorSpace`, `PCFSoftShadowMap`, `RoomEnvironment` PMREM IBL).
- **Asset Format:** Binary glTF 2.0 (`.glb`), Y-up (`export_yup=True`), meters scale, origin pivot at bottom-center `(0, 0, 0)`.
- **Orientation:** Front facing `+Z` in glTF/Three.js (`-Y` in Blender).
- **Runtime Fallback:** Procedural Three.js geometry in `src/scene/meshes.ts` remains available while GLBs stream or under headless test environments.

## Visual System
- **Style:** Stylized 3D fantasy with bold faceted silhouettes, clean bevels, and clear gameplay readability from elevated 3/4 isometric/orbit cameras.
- **Material Contrast:**
  - Matte stone / fabric (`roughness` 0.75–0.95, `metalness` 0.0–0.16)
  - Brushed gold & dark steel trims (`roughness` 0.24–0.28, `metalness` 0.86–0.90)
  - Emissive elemental crystal cores & arcane runes (`roughness` 0.05–0.15, emissive strength 2.0–3.2)
- **Elemental Palette:**
  - Fire `#ff5a2f`, Water `#2ca8ff`, Ice `#67e8f9`, Lightning `#b366ff`, Wind `#6ee7b7`, Earth `#d99b43`, Nature `#4ade80`, Light `#fde047`, Dark `#8b5cf6`.

## Rigging & Animation Naming Convention
- **Mage (`mage.glb`):** `SM_Mage`, `Staff_Crystal`, `Tome`
- **Bosses (`boss_*.glb`):** `Body*`, `Core*`, `OrbitParts*`, `AuraRing*` (allows dynamic element color tinting, hit-flash, hover bob, core spin, and orbit rotation for all 11 bosses across 5 archetypes).
- **Hub Monuments (`hub_*.glb`):** `NexusCrystal`, `NexusRing_*`, `PortalVortex`, `FloatingBook_*`, `LabRing_*`, `ForgeFlame`, `RelicCrystal`.
