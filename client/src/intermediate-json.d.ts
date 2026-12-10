import type { ThreadTurn } from './types';
export function intermediateJsonTurnPositions(
  turns: readonly ThreadTurn[],
  enabled?: boolean,
): Set<number>;
export function createReasoningReader(raw: unknown): (turn: ThreadTurn) => string | null;
