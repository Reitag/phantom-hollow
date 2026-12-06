const DEBUG_SPAWNS = {
  start: { x: 540, y: 520 },
  store: { x: 5219, y: 520 },
  shrine: { x: 9838, y: 520 },
  lair: { x: 15036, y: 520 },
  boss: { x: 18040, y: 392 },
};

export const PLAYER_SPAWN_POSITION = DEBUG_SPAWNS.start;

// Enemy's spawn distance
export const SPAWN_DISTANCE = 1100;
export const DESPAWN_DISTANCE = 1200;

// Enemy's destroy and respawn time
export const DESTROY_TIME = 20_000;
export const RESPAWN_TIME = 250_000;
