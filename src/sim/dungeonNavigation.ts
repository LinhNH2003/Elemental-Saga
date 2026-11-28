import type { DungeonFloorLayout } from '../core/types';
import { isDungeonPathClear, isPointInDungeon } from './dungeonMap';

type Point = { x: number; z: number };
type Waypoint = Point & { links: { index: number; cost: number }[] };

const PLAYER_CLEARANCE = 0.85;
const waypointCache = new WeakMap<DungeonFloorLayout, Waypoint[]>();

function getWaypoints(layout: DungeonFloorLayout): Waypoint[] {
  const cached = waypointCache.get(layout);
  if (cached) return cached;

  const points: Point[] = layout.rooms.map(({ x, z }) => ({ x, z }));
  for (const [index, a] of layout.rooms.entries()) {
    for (const b of layout.rooms.slice(index + 1)) {
      const minX = Math.max(a.x - a.w / 2, b.x - b.w / 2);
      const maxX = Math.min(a.x + a.w / 2, b.x + b.w / 2);
      const minZ = Math.max(a.z - a.d / 2, b.z - b.d / 2);
      const maxZ = Math.min(a.z + a.d / 2, b.z + b.d / 2);
      if (minX < maxX && minZ < maxZ) points.push({ x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 });
    }
  }
  for (const terrain of layout.terrain) {
    if (terrain.kind !== 'rubble') continue;
    const clearance = PLAYER_CLEARANCE + 0.55;
    for (const dx of [-1, 1]) {
      for (const dz of [-1, 1]) {
        points.push({
          x: terrain.x + dx * (terrain.w / 2 + clearance),
          z: terrain.z + dz * (terrain.d / 2 + clearance),
        });
      }
    }
  }
  const waypoints: Waypoint[] = points
    .filter(({ x, z }) => isPointInDungeon(x, z, PLAYER_CLEARANCE, layout))
    .map((point) => ({ ...point, links: [] }));
  for (let i = 0; i < waypoints.length; i++) {
    const a = waypoints[i];
    for (let j = i + 1; j < waypoints.length; j++) {
      const b = waypoints[j];
      if (!isDungeonPathClear(a.x, a.z, b.x, b.z, PLAYER_CLEARANCE, layout)) continue;
      const cost = Math.hypot(a.x - b.x, a.z - b.z);
      a.links.push({ index: j, cost });
      b.links.push({ index: i, cost });
    }
  }
  waypointCache.set(layout, waypoints);
  return waypoints;
}

/** Returns the next reachable corner or doorway from the current position. */
export function getDungeonWaypoint(from: Point, to: Point, layout: DungeonFloorLayout): Point | null {
  if (isDungeonPathClear(from.x, from.z, to.x, to.z, PLAYER_CLEARANCE, layout)) return to;

  const waypoints = getWaypoints(layout);
  const remaining = waypoints.map((point) => Math.hypot(point.x - to.x, point.z - to.z));
  const costs = waypoints.map((point) =>
    isDungeonPathClear(from.x, from.z, point.x, point.z, PLAYER_CLEARANCE, layout)
      ? Math.hypot(point.x - from.x, point.z - from.z)
      : Infinity,
  );
  const fromIndex = costs.map((_, index) => index);
  const visited = new Set<number>();
  let closest = -1;
  while (visited.size < waypoints.length) {
    let current = -1;
    let best = Infinity;
    for (let index = 0; index < waypoints.length; index++) {
      const estimate = costs[index] + remaining[index];
      if (!visited.has(index) && estimate < best) {
        current = index;
        best = estimate;
      }
    }
    if (current < 0) break;
    const point = waypoints[current];
    if (isDungeonPathClear(point.x, point.z, to.x, to.z, PLAYER_CLEARANCE, layout)) {
      return waypoints[fromIndex[current]];
    }
    if (closest < 0 || remaining[current] < remaining[closest]) closest = current;
    visited.add(current);
    for (const link of point.links) {
      const cost = costs[current] + link.cost;
      if (cost < costs[link.index]) {
        costs[link.index] = cost;
        fromIndex[link.index] = fromIndex[current];
      }
    }
  }
  return closest < 0 ? null : waypoints[fromIndex[closest]];
}
