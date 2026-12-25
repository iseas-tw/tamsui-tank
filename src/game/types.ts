export type TeamId = 0 | 1 | 2; // 0 = neutral, 1 = P1 Coral Red, 2 = P2 Ocean Teal

export type GamePhase = 'title' | 'countdown' | 'playing' | 'paused' | 'counting' | 'result';

export type PlayMode = '2p' | '1p_ai';

export interface Vec2 {
  x: number;
  y: number;
}

export interface PlayerHudState {
  team: 1 | 2;
  tiles: number;
  percent: number;
  ahGeiRemaining: number; // 0..5 seconds
  ahGeiDuration: number;
  gateHits: number;
  ahGeiCollected: number;
}

export interface EventBanner {
  id: number;
  team: 1 | 2;
  kind: 'rainbow_gate' | 'ah_gei' | 'bump';
  label: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: PlayMode;
  timeRemaining: number; // 0..60
  countdownValue: number; // 3, 2, 1, 0
  totalTiles: number;
  neutralTiles: number;
  p1: PlayerHudState;
  p2: PlayerHudState;
  gateReady: boolean;
  gateChargeProgress: number; // 0..1
  countAnimProgress: number; // 0..1 during end-of-match counting
  displayedP1Tiles: number;
  displayedP2Tiles: number;
  displayedP1Percent: number;
  displayedP2Percent: number;
  winner: 0 | 1 | 2; // 0 = tie, 1 = P1, 2 = P2
  banner: EventBanner | null;
}
