import type { EnemyArchetype } from '../core/types';

export type EnemyModelId = Exclude<EnemyArchetype, 'boss'>;

export const ENEMY_MODEL_ASSETS: Record<EnemyModelId, { file: string; height: number; name: string }> = {
  swarmer: { file: 'enemy_swarmer.glb', height: 1.65, name: 'Bộ Xương Tiên Phong' },
  ranged: { file: 'enemy_ranged.glb', height: 2.05, name: 'Pháp Sư Xương' },
  brute: { file: 'enemy_brute.glb', height: 2.65, name: 'Cuồng Thú' },
  warden: { file: 'enemy_warden.glb', height: 2.85, name: 'Vệ Binh Cổ Đại' },
  shielder: { file: 'enemy_shielder.glb', height: 2.1, name: 'Khiên Binh Xương' },
  trapper: { file: 'enemy_trapper.glb', height: 1.85, name: 'Thợ Săn Xương' },
  bomber: { file: 'enemy_bomber.glb', height: 1.8, name: 'Tiểu Quỷ Bộc Phá' },
};

export const ENEMY_ANIMATION_NAMES = ['Idle', 'Walk', 'Attack', 'Hit', 'Death'] as const;
