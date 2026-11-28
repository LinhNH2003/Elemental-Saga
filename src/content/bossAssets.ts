export const BOSS_ANIMATION_NAMES = ['Idle', 'Walk', 'Attack', 'Cast', 'Hit', 'Stagger', 'Phase', 'Death'] as const;
// Longest exported death (1.71 s), fade (0.4 s), plus one render margin.
export const BOSS_VICTORY_PRESENTATION_MS = 2200;

/** Target body dimensions in metres; Blender exports face +Z. */
export const BOSS_MODEL_ASSETS = {
  boss_aetherion: { height: 3.7, floating: false },
  boss_sylvanus: { height: 3.8, floating: false },
  boss_ignis: { height: 3.7, floating: false },
  boss_leviatha: { height: 3.5, floating: true },
  boss_glacieris: { height: 3.8, floating: false },
  boss_voltaris: { height: 3.2, floating: false },
  boss_zephyra: { height: 3.4, floating: true },
  boss_terranos: { height: 3.5, floating: true },
  boss_solaris: { height: 3.6, floating: false },
  boss_umbrax: { height: 3.7, floating: false },
  boss_chaos_prime: { height: 4, floating: true },
} as const;
