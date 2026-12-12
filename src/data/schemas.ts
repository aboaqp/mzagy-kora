import { z } from 'zod';

// Schemas. Most routes stay provisional (M1 unverified-data regime: P0
// captured only status codes and content types, never bodies), but the
// fields recorded below are VERIFIED by owner-run probes 2026-12-12
// (probe-shapes, and probe-gameweek for picks/live/history — see
// docs/DATA_CONTRACT.md "Verified shapes (owner probe-gameweek)"):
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
  // M3 name/position lookup only (owner instruction for this phase):
  // element id -> web_name and element_types singular names. Fields stay
  // optional/tolerated so a bootstrap body without elements (the M2
  // round-state use) still validates; the gameweek view falls back to
  // the element id for display when a name is absent.
  elements: z
    .array(
      z.looseObject({
        id: z.number().optional(),
        web_name: z.string().optional(),
        element_type: z.number().optional(),
      }),
    )
    .optional(),
  element_types: z
    .array(
      z.looseObject({
        id: z.number().optional(),
        singular_name: z.string().optional(),
      }),
    )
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

// entry/{id}/history/ and picks entry_history — VERIFIED fields (owner
// probe-gameweek, finished GW14, 2026-12-12; see DATA_CONTRACT
// "Verified shapes (owner probe-gameweek)"). current[] items require
// event + total_points + event_transfers_cost as finite numbers; every
// other recorded key (bank, points, rank, ...) stays tolerated and
// unused in M3. past/chips stay tolerated arrays.
//
// M4: the history chart metric is current[].points (recorded in the
// same probe-gameweek key set as a number). The pre-M4 schema above
// tolerated the absence of `points` on current[] items (it was an
// unlisted loose key), so M4 tightens ONLY the history current[]
// schema with `points` required; the picks entry_history schema keeps
// the M3 required set unchanged (proving picks bodies without points
// still validate exactly as in M3).
export const entryHistoryEntrySchema = z.looseObject({
  event: z.number().finite(),
  total_points: z.number().finite(),
  event_transfers_cost: z.number().finite(),
});
export type EntryHistoryEntry = z.infer<typeof entryHistoryEntrySchema>;

export const entryHistoryCurrentEntrySchema = z.looseObject({
  event: z.number().finite(),
  total_points: z.number().finite(),
  event_transfers_cost: z.number().finite(),
  points: z.number().finite(),
});
export type EntryHistoryCurrentEntry = z.infer<
  typeof entryHistoryCurrentEntrySchema
>;

export const entryHistorySchema = z.looseObject({
  current: z.array(entryHistoryCurrentEntrySchema),
  past: z.array(z.looseObject({})).optional(),
  chips: z.array(z.looseObject({})).optional(),
});
export type EntryHistory = z.infer<typeof entryHistorySchema>;

// entry/{id}/event/{gw}/picks/ — VERIFIED structure (same probe).
// picks[] items require element/element_type/position numbers,
// is_captain/is_vice_captain booleans and multiplier number. The
// multiplier field is validated and tolerated only: M3 computation
// never uses it (the rules-file captain.multiplier is applied once).
// active_chip was null in the sample (type unprobed): it is tolerated
// as unknown (null|string|object|...) and NEVER interpreted.
// automatic_subs was empty in the sample (item shape unprobed): an
// array of unknown is tolerated and IGNORED for computation — the
// auto-substitutions are computed locally from the verified rule.
export const entryPicksSchema = z.looseObject({
  picks: z.array(
    z.looseObject({
      element: z.number().finite(),
      element_type: z.number().finite(),
      position: z.number().finite(),
      is_captain: z.boolean(),
      is_vice_captain: z.boolean(),
      multiplier: z.number().finite(),
    }),
  ),
  entry_history: entryHistoryEntrySchema,
  active_chip: z.unknown().optional(),
  automatic_subs: z.array(z.unknown()).optional(),
});
export type EntryPicks = z.infer<typeof entryPicksSchema>;

// entry/{id}/transfers/ — VERIFIED structure (owner probe-transfers,
// 2026-12-12, structure only; see DATA_CONTRACT "Verified shape
// (owner probe-transfers)"). M5 tightens the provisional M1 schema:
// element_in / element_out / event numbers are required per item;
// entry, element_in_cost, element_out_cost and time were recorded
// as number/number/number/string and are tolerated (cost units were
// NOT probed, so cost values are never interpreted). `event` is the
// transfer's gameweek, used only by the D-23 baseline.
export const entryTransfersSchema = z.array(
  z.looseObject({
    element_in: z.number().finite(),
    element_out: z.number().finite(),
    event: z.number().finite(),
    element_in_cost: z.number().finite().optional(),
    element_out_cost: z.number().finite().optional(),
    entry: z.number().finite().optional(),
    time: z.string().optional(),
  }),
);
export type EntryTransfers = z.infer<typeof entryTransfersSchema>;

// event/{gw}/live/ — VERIFIED structure (owner probe-gameweek,
// finished GW14, 2026-12-12). elements[] items require id:number and a
// stats object with total_points:number, played:boolean and
// minutes:number; yellow_cards/red_cards are tolerated numbers (present
// in the recorded stats union) used by the did-not-play definition.
// Every other stats field stays tolerated and unused in M3.
export const liveSchema = z.looseObject({
  elements: z.array(
    z.looseObject({
      id: z.number().finite(),
      stats: z.looseObject({
        total_points: z.number().finite(),
        played: z.boolean(),
        minutes: z.number().finite(),
        yellow_cards: z.number().finite().optional(),
        red_cards: z.number().finite().optional(),
      }),
    }),
  ),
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
