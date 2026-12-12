import { z } from 'zod';
import type { PositionKey } from '../rules/loader';

// Strict M5 player metadata over bootstrap-static elements. The
// fields used here are VERIFIED, types only (owner probe-shapes
// 2026-12-12, recorded in DATA_CONTRACT "Verified fields"):
// elements[] element_type (position), team (club id), now_cost
// (price), web_name (display lookup), and element_types[]
// singular_name for position labels. bootstrapStaticSchema keeps
// tolerating these fields for the M2/M3 uses; this parser is the
// strict gate for engine use — an element missing any required
// field, or whose position cannot be resolved from element_types,
// is omitted, and the engine reports not_checked for that element
// instead of guessing.
//
// Units: nowCost is kept in the bootstrap unit (tenths of £1m in
// the FPL API). The owner probe recorded types only, not units;
// the engine works in these integer units throughout (selling
// price rounding to the nearest 0.1m is one whole unit here), and
// the planner display divides by 10 with one decimal.

export interface PlayerMetadata {
  readonly id: number;
  readonly elementType: number;
  readonly position: PositionKey;
  readonly teamId: number;
  readonly nowCost: number;
  readonly webName: string;
}

const engineElementSchema = z.looseObject({
  id: z.number().int().positive(),
  element_type: z.number().int(),
  team: z.number().int(),
  now_cost: z.number().int().nonnegative(),
  web_name: z.string(),
});

const engineElementTypeSchema = z.looseObject({
  id: z.number().int(),
  singular_name: z.string(),
});

function positionFromSingularName(
  singularName: string | undefined,
): PositionKey | null {
  if (!singularName) return null;
  const name = singularName.toLowerCase();
  if (name.includes('goalkeeper')) return 'GK';
  if (name.includes('defender')) return 'DEF';
  if (name.includes('midfielder')) return 'MID';
  if (name.includes('forward')) return 'FWD';
  return null;
}

export interface PlayerMetadataIndex {
  readonly byId: ReadonlyMap<number, PlayerMetadata>;
  readonly list: readonly PlayerMetadata[];
}

export function parsePlayerMetadata(input: {
  elements?: unknown;
  element_types?: unknown;
}): PlayerMetadataIndex {
  const typesById = new Map<number, string>();
  const rawTypes: unknown[] = Array.isArray(input.element_types)
    ? input.element_types
    : [];
  for (const rawType of rawTypes) {
    const entry = engineElementTypeSchema.safeParse(rawType);
    if (entry.success) {
      typesById.set(entry.data.id, entry.data.singular_name);
    }
  }

  const byId = new Map<number, PlayerMetadata>();
  const rawElements: unknown[] = Array.isArray(input.elements)
    ? input.elements
    : [];
  for (const rawElement of rawElements) {
    const parsedElement = engineElementSchema.safeParse(rawElement);
    if (!parsedElement.success) continue;
    const element = parsedElement.data;
    const webName = element.web_name.trim();
    if (webName.length === 0) continue;
    const position = positionFromSingularName(
      typesById.get(element.element_type),
    );
    if (position === null) continue;
    if (byId.has(element.id)) continue;
    byId.set(element.id, {
      id: element.id,
      elementType: element.element_type,
      position,
      teamId: element.team,
      nowCost: element.now_cost,
      webName,
    });
  }

  const positionOrder: Record<PositionKey, number> = {
    GK: 0,
    DEF: 1,
    MID: 2,
    FWD: 3,
  };
  const list = [...byId.values()].sort((a, b) => {
    const byPosition = positionOrder[a.position] - positionOrder[b.position];
    if (byPosition !== 0) return byPosition;
    if (a.webName !== b.webName) return a.webName < b.webName ? -1 : 1;
    return a.id - b.id;
  });

  return { byId, list };
}
