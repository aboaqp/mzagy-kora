import { z } from 'zod';

// Schemas. Most routes stay provisional (M1 unverified-data regime: P0
// captured only status codes and content types, never bodies), but two
// fields are VERIFIED by the owner-run probe-shapes output 2026-12-12
// (recorded in docs/DATA_CONTRACT.md):
// - entry/{id}/ summary_overall_points (number, top-level) — required
//   below; every other entry field stays tolerated and unused, and the
//   official entry name is still never rendered (M1 regime).
// - bootstrap-static/ events[] id + is_current/is_next/is_previous/
//   finished/data_checked booleans — required per event below; every
//   other bootstrap field stays tolerated and unused.
export const bootstrapEventSchema = z.looseObject({
  id: z.number().int(),
  is_current: z.boolean(),
  is_next: z.boolean(),
  is_previous: z.boolean(),
  finished: z.boolean(),
  data_checked: z.boolean(),
});
export type BootstrapEvent = z.infer<typeof bootstrapEventSchema>;

export const bootstrapStaticSchema = z.looseObject({
  events: z.array(bootstrapEventSchema).optional(),
  elements: z
    .array(z.looseObject({ id: z.number().optional() }))
    .optional(),
  game_settings: z.looseObject({}).optional(),
});
export type BootstrapStatic = z.infer<typeof bootstrapStaticSchema>;

export const entrySchema = z.looseObject({
  id: z.number().int().positive(),
  summary_overall_points: z.number().finite(),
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

// leagues-classic/{leagueId}/standings/ — VERIFIED shape (D-34).
// Verification source: owner-run probe v2, league 83, pages 1-5, all 200
// application/json, 2026-12-12; structure recorded in DATA_CONTRACT.md
// ("leagues-classic standings" section). Caveats carried into the schema:
// - league admin_entry / cup_league / max_entries / rank were observed
//   null in that sample, so they are nullable and optional, never
//   required and never given invented semantics;
// - club_badge_src is null|string across entries; the schema tolerates
//   the field but M2 does not render badge images;
// - total_pages is ABSENT: pagination relies on standings.has_next plus
//   the D-34 cap of 5 pages. This schema never expects total_pages and
//   no code may read it;
// - new_entries internals were unprobed, so they stay loose/optional;
// - results length 50 was observed on league 83 pages only and is not
//   enforced (smaller leagues return shorter pages).
export const leagueStandingsEntrySchema = z.looseObject({
  club_badge_src: z.string().nullable().optional(),
  entry: z.number().int(),
  entry_name: z.string(),
  event_total: z.number().int(),
  last_rank: z.number().int(),
  player_name: z.string(),
  rank: z.number().int(),
  rank_sort: z.number().int(),
  total: z.number().int(),
});
export type LeagueStandingsEntry = z.infer<typeof leagueStandingsEntrySchema>;

export const leagueSchema = z.looseObject({
  admin_entry: z.number().int().nullable().optional(),
  closed: z.boolean(),
  code_privacy: z.string(),
  created: z.string(),
  cup_league: z
    .union([z.number().int(), z.boolean()])
    .nullable()
    .optional(),
  has_cup: z.boolean(),
  id: z.number().int(),
  league_type: z.string(),
  max_entries: z.number().int().nullable().optional(),
  name: z.string(),
  rank: z.number().int().nullable().optional(),
  scoring: z.string(),
  start_event: z.number().int(),
});
export type League = z.infer<typeof leagueSchema>;

export const leagueStandingsSchema = z.looseObject({
  league: leagueSchema,
  standings: z.looseObject({
    has_next: z.boolean(),
    page: z.number().int(),
    results: z.array(leagueStandingsEntrySchema),
  }),
  new_entries: z
    .looseObject({
      has_next: z.boolean().optional(),
      page: z.number().int().optional(),
      results: z.array(z.looseObject({})).optional(),
    })
    .optional(),
});
export type LeagueStandings = z.infer<typeof leagueStandingsSchema>;
