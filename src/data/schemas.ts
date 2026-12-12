import { z } from 'zod';

// Provisional schemas (M1 unverified-data regime): P0 captured only status
// codes and content types, never bodies, so every response shape stays
// UNVERIFIED in docs/DATA_CONTRACT.md. These schemas validate the envelope
// only and no UI may depend on fields beyond entry id until verified.
export const bootstrapStaticSchema = z.looseObject({
  events: z
    .array(z.looseObject({ id: z.number().optional() }))
    .optional(),
  elements: z
    .array(z.looseObject({ id: z.number().optional() }))
    .optional(),
  game_settings: z.looseObject({}).optional(),
});
export type BootstrapStatic = z.infer<typeof bootstrapStaticSchema>;

export const entrySchema = z.looseObject({
  id: z.number().int().positive(),
  name: z.string().optional(),
});
export type Entry = z.infer<typeof entrySchema>;

export const entryHistorySchema = z.looseObject({
  current: z
    .array(
      z.looseObject({
        event: z.number().optional(),
        total_points: z.number().optional(),
        rank: z.number().optional(),
      }),
    )
    .optional(),
});
export type EntryHistory = z.infer<typeof entryHistorySchema>;

export const entryPicksSchema = z.looseObject({
  picks: z.array(z.looseObject({})).optional(),
  entry_history: z.looseObject({}).optional(),
});
export type EntryPicks = z.infer<typeof entryPicksSchema>;

export const entryTransfersSchema = z.array(
  z.looseObject({
    element_in: z.number().optional(),
    element_out: z.number().optional(),
    event: z.number().optional(),
  }),
);
export type EntryTransfers = z.infer<typeof entryTransfersSchema>;

export const liveSchema = z.looseObject({
  elements: z
    .array(
      z.looseObject({
        id: z.number().optional(),
        stats: z.looseObject({}).optional(),
      }),
    )
    .optional(),
});
export type Live = z.infer<typeof liveSchema>;

export const fixturesSchema = z.array(
  z.looseObject({
    id: z.number().optional(),
    event: z.number().nullable().optional(),
    team_h: z.number().optional(),
    team_a: z.number().optional(),
  }),
);
export type Fixtures = z.infer<typeof fixturesSchema>;
