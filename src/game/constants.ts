export const GRID_COLS = 15;
export const GRID_ROWS = 11;
export const TOTAL_TILES = GRID_COLS * GRID_ROWS; // 165 tiles

export const TILE_SPACING = 1.06;
export const TILE_SIZE = 0.96;
export const TILE_HEIGHT = 0.16;

export const PLAZA_HALF_W = ((GRID_COLS - 1) * TILE_SPACING) / 2 + TILE_SIZE * 0.5;
export const PLAZA_HALF_D = ((GRID_ROWS - 1) * TILE_SPACING) / 2 + TILE_SIZE * 0.5;

export const MATCH_DURATION = 60; // seconds
export const COUNTDOWN_DURATION = 2.6; // 3-2-1 start
export const RESULT_COUNT_DURATION = 2.4; // End-of-match tile count animation duration

// Vehicle physics
export const VEHICLE_MAX_SPEED = 7.4;
export const VEHICLE_ACCEL = 26.0;
export const VEHICLE_DRAG = 6.2;
export const VEHICLE_RADIUS = 0.56;
export const BOUNCE_IMPULSE = 10.2;
export const COLLISION_HITSTOP = 0.045; // 45ms crisp hitstop
export const COLLISION_COOLDOWN = 0.42;

// Special mechanics
export const AH_GEI_DURATION = 5.0; // Doubles paint width for 5 seconds
export const AH_GEI_SPAWN_INTERVAL = 7.5;
export const AH_GEI_MAX_ACTIVE = 2;
export const GATE_COOLDOWN = 7.5; // Lover's Bridge Gate recharge time
export const GATE_ROW_INDEX = Math.floor(GRID_ROWS / 2); // Row 5 (central boulevard)
export const GATE_COL_INDEX = Math.floor(GRID_COLS / 2); // Col 7

// Curated Tamsui Sunset Palette
export const COLORS = {
  p1Hex: 0xf25444, // Coral Red (珊瑚紅)
  p1Css: '#F25444',
  p1LightHex: 0xff8a7a,
  p1DarkHex: 0xb82e23,

  p2Hex: 0x0ea5a4, // Ocean Teal (海灣青)
  p2Css: '#0EA5A4',
  p2LightHex: 0x5eead4,
  p2DarkHex: 0x0b6b6c,

  neutralTileA: 0xe6d8c3, // Warm harbor limestone
  neutralTileB: 0xddd0b8, // Alternating checkerboard subtle tone
  stoneQuay: 0xc2b29b,
  brickRed: 0xa63c2e, // Fort San Domingo brick
  roofTerracotta: 0x7a3425,
  bridgeWhite: 0xf5f2eb,
  sunsetGold: 0xffb347,
  sunsetCoral: 0xff6f59,
  sunsetDusk: 0x3b2c59,
  waterDeep: 0x1e4d6b,
  waterSunset: 0xd96b43,
} as const;
